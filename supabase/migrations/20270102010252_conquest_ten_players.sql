-- Conquête privée : les nouveaux salons acceptent de 2 à 10 participants.
-- Les salons déjà ouverts gardent leur capacité jusqu'à la revanche.
ALTER TABLE public.matches
  DROP CONSTRAINT matches_max_players_check,
  ALTER COLUMN max_players SET DEFAULT 10,
  ADD CONSTRAINT matches_max_players_check CHECK (max_players BETWEEN 2 AND 10);

-- Même ordre que CONQUEST_PALETTE. Le verrou du salon sérialise les attributions.
CREATE FUNCTION public.conquest_colors()
RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT ARRAY['teal','amber','red','green','blue','pink','violet','lime','sky','sand'];
$$;

ALTER TABLE public.match_players
  DROP CONSTRAINT match_players_color_check,
  ADD CONSTRAINT match_players_color_check CHECK (color = ANY(public.conquest_colors()));

CREATE FUNCTION public.conquest_available_color(p_match uuid, p_color text, p_fallback text)
RETURNS text LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT c FROM unnest(ARRAY[p_color, p_fallback] || public.conquest_colors())
    WITH ORDINALITY AS t(c, ord)
  WHERE c = ANY(public.conquest_colors())
    AND NOT EXISTS (SELECT 1 FROM public.match_players WHERE match_id = p_match AND color = c)
  ORDER BY ord LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.conquest_available_color(uuid,text,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.conquest_insert_match(
  p_host uuid, p_duration integer, p_max_players integer DEFAULT 10)
RETURNS public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.matches;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
BEGIN
  FOR attempt IN 1..10 LOOP
    v_code := '';
    FOR i IN 1..6 LOOP
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    END LOOP;
    BEGIN
      INSERT INTO public.matches (code, host_id, duration_seconds, max_players)
      VALUES (v_code, p_host, least(greatest(coalesce(p_duration, 600), 60), 3600),
              least(greatest(coalesce(p_max_players, 10), 2), 10))
      RETURNING * INTO v_match;
      RETURN v_match;
    EXCEPTION WHEN unique_violation THEN
      IF attempt = 10 THEN RAISE; END IF;
    END;
  END LOOP;
  RETURN v_match;
END;
$$;

CREATE OR REPLACE FUNCTION public.conquest_create_match(
  p_display_name text,
  p_color text,
  p_pattern text DEFAULT 'solid',
  p_duration_seconds integer DEFAULT 600
)
RETURNS public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := public.conquest_require_uid();
  v_match public.matches;
BEGIN
  PERFORM public.conquest_cleanup();
  v_match := public.conquest_insert_match(v_uid, p_duration_seconds);
  INSERT INTO public.match_players (match_id, user_id, display_name, color, pattern, ready)
  VALUES (v_match.id, v_uid, left(btrim(p_display_name), 30),
          public.conquest_available_color(v_match.id, p_color, NULL),
          CASE WHEN p_pattern IN ('solid', 'dots', 'hatch', 'cross') THEN p_pattern ELSE 'solid' END,
          true);
  INSERT INTO public.match_events (match_id, kind, actor_id) VALUES (v_match.id, 'join', v_uid);
  RETURN v_match;
END;
$$;

CREATE OR REPLACE FUNCTION public.conquest_join_match(
  p_code text,
  p_display_name text,
  p_color text,
  p_pattern text DEFAULT 'dots',
  p_fallback_color text DEFAULT NULL
)
RETURNS public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := public.conquest_require_uid();
  v_match public.matches;
  v_count integer;
  v_color text;
  v_pattern text;
BEGIN
  SELECT * INTO v_match FROM public.matches WHERE code = upper(btrim(p_code)) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'match_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (SELECT 1 FROM public.match_players WHERE match_id = v_match.id AND user_id = v_uid) THEN
    RETURN v_match; -- reconnexion
  END IF;

  IF v_match.status <> 'lobby' THEN
    RAISE EXCEPTION 'match_already_started' USING ERRCODE = 'P0001';
  END IF;

  SELECT count(*) INTO v_count FROM public.match_players WHERE match_id = v_match.id;
  IF v_count >= v_match.max_players THEN
    RAISE EXCEPTION 'match_full' USING ERRCODE = 'P0001';
  END IF;

  v_color := public.conquest_available_color(v_match.id, p_color, p_fallback_color);
  v_pattern := CASE WHEN p_pattern IN ('solid', 'dots', 'hatch', 'cross') THEN p_pattern ELSE 'dots' END;

  INSERT INTO public.match_players (match_id, user_id, display_name, color, pattern)
  VALUES (v_match.id, v_uid, left(btrim(p_display_name), 30), v_color, v_pattern);
  INSERT INTO public.match_events (match_id, kind, actor_id) VALUES (v_match.id, 'join', v_uid);
  RETURN v_match;
END;
$$;

CREATE OR REPLACE FUNCTION public.conquest_rematch(p_match_id uuid)
RETURNS public.matches
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := public.conquest_require_uid();
  v_old public.matches;
  v_new public.matches;
  v_me public.match_players;
  v_color text;
  v_count integer;
BEGIN
  IF NOT public.conquest_is_player(p_match_id) THEN
    RAISE EXCEPTION 'not_a_player' USING ERRCODE = '42501';
  END IF;
  PERFORM public.conquest_close_if_expired(p_match_id);
  SELECT * INTO v_old FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF v_old.status <> 'finished' THEN
    RAISE EXCEPTION 'match_not_finished' USING ERRCODE = 'P0001';
  END IF;
  SELECT * INTO v_me FROM public.match_players WHERE match_id = p_match_id AND user_id = v_uid;

  IF v_old.rematch_id IS NOT NULL THEN
    SELECT * INTO v_new FROM public.matches WHERE id = v_old.rematch_id FOR UPDATE;
  END IF;

  IF v_new.id IS NULL OR v_new.status = 'finished' THEN
    v_new := public.conquest_insert_match(v_uid, v_old.duration_seconds);
    UPDATE public.matches SET rematch_id = v_new.id WHERE id = p_match_id;
  ELSIF EXISTS (SELECT 1 FROM public.match_players WHERE match_id = v_new.id AND user_id = v_uid) THEN
    RETURN v_new; -- double clic / reconnexion
  ELSIF v_new.status <> 'lobby' THEN
    RAISE EXCEPTION 'match_already_started' USING ERRCODE = 'P0001';
  ELSE
    SELECT count(*) INTO v_count FROM public.match_players WHERE match_id = v_new.id;
    IF v_count >= v_new.max_players THEN
      RAISE EXCEPTION 'match_full' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  v_color := public.conquest_available_color(v_new.id, v_me.color, NULL);
  INSERT INTO public.match_players (match_id, user_id, display_name, color, pattern, ready)
  VALUES (v_new.id, v_uid, v_me.display_name, v_color, v_me.pattern, true);
  INSERT INTO public.match_events (match_id, kind, actor_id) VALUES (v_new.id, 'join', v_uid);
  INSERT INTO public.match_events (match_id, kind, actor_id, payload)
  VALUES (v_new.id, 'ready', v_uid, jsonb_build_object('ready', true, 'rematch', true));
  RETURN v_new;
END;
$$;

CREATE OR REPLACE FUNCTION public.conquest_leave_match(p_match_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := public.conquest_require_uid();
  v_match public.matches;
  v_next uuid;
BEGIN
  SELECT * INTO v_match FROM public.matches WHERE id = p_match_id FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (SELECT 1 FROM public.match_players
                               WHERE match_id = p_match_id AND user_id = v_uid) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'not_a_player');
  END IF;
  IF public.conquest_close_if_expired(p_match_id) = 'finished' THEN
    RETURN jsonb_build_object('ok', true, 'status', 'finished');
  END IF;

  IF v_match.status = 'lobby' THEN
    DELETE FROM public.match_players WHERE match_id = p_match_id AND user_id = v_uid;
    INSERT INTO public.match_events (match_id, kind, actor_id) VALUES (p_match_id, 'leave', v_uid);
    SELECT user_id INTO v_next FROM public.match_players
     WHERE match_id = p_match_id ORDER BY joined_at LIMIT 1;
    IF v_next IS NULL THEN
      UPDATE public.matches SET status = 'finished', finished_at = now() WHERE id = p_match_id;
    ELSIF v_match.host_id = v_uid THEN
      UPDATE public.matches SET host_id = v_next WHERE id = p_match_id;
      UPDATE public.match_players SET ready = false WHERE match_id = p_match_id;
    END IF;
    RETURN jsonb_build_object('ok', true, 'status', 'left');
  END IF;

  -- À partir de trois, seul le joueur qui abandonne sort du classement.
  -- Supprimer son inscription empêche la reprise et toute nouvelle action.
  IF (SELECT count(*) FROM public.match_players WHERE match_id = p_match_id) > 2 THEN
    DELETE FROM public.match_steal_challenges WHERE match_id = p_match_id AND user_id = v_uid;
    DELETE FROM public.match_fortify_challenges WHERE match_id = p_match_id AND user_id = v_uid;
    DELETE FROM public.match_players WHERE match_id = p_match_id AND user_id = v_uid;
    DELETE FROM public.match_claims WHERE match_id = p_match_id AND owner_id = v_uid;
    IF v_match.host_id = v_uid THEN
      UPDATE public.matches SET host_id = (
        SELECT user_id FROM public.match_players WHERE match_id = p_match_id
        ORDER BY joined_at, user_id LIMIT 1
      ) WHERE id = p_match_id;
    END IF;
    INSERT INTO public.match_events (match_id, kind, actor_id, payload)
    VALUES (p_match_id, 'forfeit', v_uid, '{"continued":true}');
    RETURN jsonb_build_object('ok', true, 'status', 'forfeit');
  END IF;

  UPDATE public.matches
     SET status = 'finished', finished_at = now(), ends_at = least(ends_at, now()),
         result = public.conquest_compute_result(p_match_id, v_uid)
   WHERE id = p_match_id;
  INSERT INTO public.match_events (match_id, kind, actor_id) VALUES (p_match_id, 'forfeit', v_uid);
  PERFORM public.conquest_apply_ratings(p_match_id);
  RETURN jsonb_build_object('ok', true, 'status', 'forfeit');
END;
$$;

CREATE OR REPLACE FUNCTION public.conquest_apply_ratings(p_match_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_match public.matches;
  v_a public.match_players;
  v_b public.match_players;
  v_ra public.conquest_ratings;
  v_rb public.conquest_ratings;
  v_score_a numeric;
  v_da integer;
  v_db integer;
  v_winner uuid;
  v_ca integer;
  v_cb integer;
  v_elo jsonb;
BEGIN
  UPDATE public.matches SET rated_at = now()
   WHERE id = p_match_id AND status = 'finished' AND rated_at IS NULL
  RETURNING * INTO v_match;
  IF NOT FOUND THEN
    RETURN NULL; -- déjà noté ou pas fini
  END IF;

  IF (SELECT count(*) FROM public.match_players WHERE match_id = p_match_id) <> 2
     -- Un groupe réduit à deux après un ou plusieurs abandons reste amical.
     OR EXISTS (SELECT 1 FROM public.match_events
                 WHERE match_id = p_match_id AND kind = 'forfeit' AND payload @> '{"continued":true}')
     OR v_match.result IS NULL
     OR (v_match.result ->> 'forfeit_by' IS NOT NULL
         AND (v_match.started_at IS NULL OR v_match.finished_at < v_match.started_at)) THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_a FROM public.match_players WHERE match_id = p_match_id ORDER BY joined_at, user_id LIMIT 1;
  SELECT * INTO v_b FROM public.match_players WHERE match_id = p_match_id ORDER BY joined_at, user_id OFFSET 1 LIMIT 1;
  IF v_a.user_id = v_b.user_id
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_a.user_id AND NOT coalesce(is_anonymous, false))
     OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = v_b.user_id AND NOT coalesce(is_anonymous, false)) THEN
    RETURN NULL;
  END IF;

  INSERT INTO public.conquest_ratings (user_id) VALUES (v_a.user_id), (v_b.user_id)
  ON CONFLICT (user_id) DO NOTHING;
  -- Verrou dans un ordre stable : deux clôtures simultanées ne s'interbloquent pas.
  PERFORM 1 FROM public.conquest_ratings WHERE user_id IN (v_a.user_id, v_b.user_id)
   ORDER BY user_id FOR UPDATE;
  SELECT * INTO v_ra FROM public.conquest_ratings WHERE user_id = v_a.user_id;
  SELECT * INTO v_rb FROM public.conquest_ratings WHERE user_id = v_b.user_id;

  v_winner := (v_match.result ->> 'winner')::uuid;
  v_score_a := CASE WHEN v_winner IS NULL THEN 0.5 WHEN v_winner = v_a.user_id THEN 1 ELSE 0 END;
  v_da := public.conquest_elo_delta(v_ra.elo, v_rb.elo, v_score_a, v_ra.games);
  v_db := public.conquest_elo_delta(v_rb.elo, v_ra.elo, 1 - v_score_a, v_rb.games);
  SELECT count(*) FILTER (WHERE owner_id = v_a.user_id), count(*) FILTER (WHERE owner_id = v_b.user_id)
    INTO v_ca, v_cb FROM public.match_claims WHERE match_id = p_match_id;

  UPDATE public.conquest_ratings r
     SET elo = r.elo + CASE WHEN r.user_id = v_a.user_id THEN v_da ELSE v_db END,
         games = r.games + 1,
         wins = r.wins + (v_winner IS NOT DISTINCT FROM r.user_id)::int,
         losses = r.losses + (v_winner IS NOT NULL AND v_winner <> r.user_id)::int,
         draws = r.draws + (v_winner IS NULL)::int,
         steals = r.steals + CASE WHEN r.user_id = v_a.user_id THEN v_a.steals ELSE v_b.steals END,
         countries_captured = r.countries_captured
                              + CASE WHEN r.user_id = v_a.user_id THEN v_ca ELSE v_cb END,
         display_name = CASE WHEN r.user_id = v_a.user_id THEN v_a.display_name ELSE v_b.display_name END,
         updated_at = now()
   WHERE r.user_id IN (v_a.user_id, v_b.user_id);

  v_elo := jsonb_build_object(
    v_a.user_id::text, jsonb_build_object('before', v_ra.elo, 'after', v_ra.elo + v_da, 'delta', v_da),
    v_b.user_id::text, jsonb_build_object('before', v_rb.elo, 'after', v_rb.elo + v_db, 'delta', v_db));
  UPDATE public.matches SET result = result || jsonb_build_object('elo', v_elo) WHERE id = p_match_id;
  RETURN v_elo;
END;
$$;

# Conquête privée de 2 à 10 joueurs

La migration `20270102010252_conquest_ten_players.sql` ouvre dix places par nouveau salon et par revanche. Les salons déjà créés gardent leur capacité. L’hôte peut lancer dès que deux joueurs au moins participent et que tout le monde est prêt.

- Chaque couleur est unique dans le salon. Garder la même liste dans `conquest_colors()` et `CONQUEST_PALETTE`.
- À partir de trois joueurs, un abandon retire le joueur du classement, libère ses pays et laisse la partie continuer. Une déconnexion seule permet toujours de reprendre la partie. Le dernier joueur en lice gagne.
- Seuls les duels entre deux comptes inscrits peuvent modifier l’Elo. Une partie de groupe reste amicale après des abandons.
- En développement, `?conquestPreview=lobby&full=1&ready=1` ouvre un salon complet simulé. Utiliser aussi `live` et `finished` pour contrôler les classements.
- Le script `scripts/test-conquest-sql.sh` crée une base de test jetable sur PostgreSQL. Il vérifie les duels, les dix places, le refus du onzième joueur et la revanche.

## Historique du lancement en duel

### État initial
- Code client livré **désactivé** : le bouton « Conquête 1v1 » n'apparaît que si
  Supabase est configuré **et** `VITE_ENABLE_CONQUEST=true`.
- Migrations fournies, **non appliquées** sur le projet Supabase `tehmjpgghrqjmdfakiic`.

## Fichiers
- `supabase/migrations/20261010190000_conquest_multiplayer.sql` : tables `matches`,
  `match_players`, `match_claims`, `match_events` (+ référentiel `conquest_countries`,
  `conquest_country_aliases`), RLS, RPC `conquest_create_match`, `conquest_join_match`,
  `conquest_set_ready`, `conquest_start_match`, `claim_country`, `conquest_get_state`.
- `supabase/migrations/20261010190100_conquest_seed_countries.sql` : 236 pays et alias
  (généré par `npm run generate:conquest-seed`).
- Client : `src/multiplayer/*`.

## Activer (à confirmer explicitement par Antoine)
1. Supabase Dashboard → Authentication → Sign In / Providers → activer **Anonymous sign-ins**
   (les invités jouent avec une session anonyme ; sinon seuls les comptes connectés peuvent jouer).
2. Appliquer les migrations (de préférence d'abord sur une branche Supabase ou un projet de test) :
   `npm run supabase:link && npx supabase db push`
   (ou coller les deux fichiers SQL dans l'éditeur SQL, dans l'ordre).
3. Vérifier : `select count(*) from conquest_country_aliases;` (≈ 400) et les advisors sécurité.
4. Realtime : aucun réglage de publication requis (Presence + Broadcast uniquement).
   Vérifier les quotas Realtime du plan.
5. Vercel : ajouter `VITE_ENABLE_CONQUEST=true` en Preview d'abord, tester à deux, puis Production.

## Règles serveur (phase 1)
- Timer serveur : `started_at = now() + 3 s` (compte à rebours), `ends_at = started_at + 10 min`.
  Clôture à la première requête après `ends_at`.
- `claim_country` : normalisation serveur (unaccent), verrou `SELECT … FOR UPDATE` + clé primaire
  `(match_id, country_id)` → premier commit gagnant ; 10 pts par capture ; bouclier de 30 s
  enregistré (`shield_until`) pour la phase 2.
- RLS : lecture réservée aux joueurs du match, aucune écriture directe.

## Phase 2 (non livré)
Vols (défi plus dur), bouclier visible, cooldown 60 s, bonus continent, pénalité d'erreur.

## Phase 2 (vols, boucliers, bonus)
Migrations : `20261010220000_conquest_phase2_steal.sql` + `20261010220100_conquest_seed_capitals.sql`
(générée par `npm run generate:conquest-seed`). **Non appliquées** : elles partiront avec le prochain
merge de la PR de migration vers `main` (workflow `supabase-deploy`, approbation Antoine dans l'environnement Production).
Ne pas activer le flag sur un déploiement dont la base n'a pas ces migrations : le vol renverrait
« Connexion au serveur impossible » (la capture simple reste fonctionnelle).

- Vol : `conquest_steal_challenge(match, pays)` tire un défi (capitale ou drapeau parmi 4, 20 s) ;
  `steal_country(match, réponse)` verrouille la ligne du pays (`FOR UPDATE`), premier commit gagnant.
- Bouclier 30 s (20 s si le joueur devient leader strict), anneau sur le globe.
- Cooldown 60 s pour re-voler le même pays ; erreur de vol = 3 s de pénalité (captures et vols bloqués).
- Points : capture 10, vol 15 (+5 si le voleur n'est pas leader — aide au comeback).
- Bonus continent : +50 tant qu'on détient au moins la moitié des pays d'un continent (compté dans le total).
- Classement : total, puis pays détenus, puis vols.
- Daltonisme : les joueurs à motif (points, hachures) ont un contour encre sur le globe.
- Fil cliquable : centre le globe sur le pays (désactivé pendant un défi de vol).

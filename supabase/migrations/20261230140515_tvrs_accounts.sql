-- Autorisations indépendantes des profils de jeu et des métadonnées modifiables.
create schema tvrs;
revoke all on schema tvrs from public, anon, authenticated;
create table tvrs.access (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  maison boolean not null default false,
  credits int not null default 0 check (credits between 0 and 100000),
  revision bigint not null default 1
);
create unique index tvrs_owner on tvrs.access(role) where role='owner';
create table tvrs.passes (
  digest bytea primary key, sid uuid not null references auth.sessions on delete cascade,
  scope text not null check (scope in ('maison','aura')), expires timestamptz not null
);
create index passes_session on tvrs.passes(sid);
create index passes_expiration on tvrs.passes(expires);
create table tvrs.events (
  at_time timestamptz not null default now(), actor uuid not null, subject uuid not null,
  action text not null, detail jsonb
);
alter table tvrs.access enable row level security;
alter table tvrs.passes enable row level security;
alter table tvrs.events enable row level security;

create function tvrs.current_account() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',u.id,'email',u.email,'role',coalesce(a.role,'member'),
    'maison',coalesce(a.maison,false),'credits',coalesce(a.credits,0),
    'admin',coalesce(a.role in ('owner','admin'),false) and exists (
      select from auth.mfa_amr_claims m where m.session_id=s.id and m.authentication_method='oauth'
    ) and exists (select from auth.identities i where i.user_id=u.id and i.provider='google'))
  from auth.sessions s join auth.users u on u.id=s.user_id left join tvrs.access a on a.id=u.id
  where s.id=(auth.jwt()->>'session_id')::uuid and u.id=auth.uid() and not u.is_anonymous
    and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())
    and (s.not_after is null or s.not_after>now())
$$;

create function public.tvrs_me() returns jsonb language sql stable security definer set search_path='' as $$
  select tvrs.current_account()
$$;

-- Les autres domaines ne reçoivent jamais le jeton Supabase de Maps.
create function public.tvrs_pass(app text) returns text language plpgsql security definer set search_path='' as $$
declare
  account jsonb := tvrs.current_account();
  ticket text := encode(extensions.gen_random_bytes(32),'hex');
begin
  if account is null or app not in ('maison','aura')
    or (app='maison' and not (account->>'maison')::boolean)
    or (app='aura' and (account->>'credits')::int<1) then return null; end if;
  delete from tvrs.passes where expires<=now();
  insert into tvrs.passes values (sha256(convert_to(ticket,'UTF8')), (auth.jwt()->>'session_id')::uuid,
    app, now()+case when app='maison' then interval '12 hours' else interval '2 minutes' end);
  return ticket;
end $$;

create function public.tvrs_check(ticket text, app text) returns boolean language plpgsql security definer set search_path='' as $$
declare
  uid uuid;
  key_hash bytea;
begin
  if ticket is null or ticket !~ '^[0-9a-f]{64}$' then return false; end if;
  key_hash:=sha256(convert_to(ticket,'UTF8'));
  select u.id into uid from tvrs.passes p join auth.sessions s on s.id=p.sid
    join auth.users u on u.id=s.user_id where p.digest=key_hash and p.scope=app and p.expires>now()
    and (s.not_after is null or s.not_after>now()) and (u.banned_until is null or u.banned_until<now());
  if uid is null then return false; end if;
  if app='maison' then return exists(select from tvrs.access where id=uid and maison); end if;
  if app<>'aura' then return false; end if;
  delete from tvrs.passes where digest=key_hash;
  if not found then return false; end if;
  update tvrs.access set credits=credits-1, revision=revision+1 where id=uid and credits>0;
  if not found then return false; end if;
  insert into tvrs.events(actor,subject,action) values(uid,uid,'aura');
  return true;
end $$;

create function public.tvrs_admin(op text, args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me jsonb:=tvrs.current_account();
  target uuid:=(args->>'id')::uuid;
  prior tvrs.access;
  result jsonb;
begin
  if (me->>'admin')::boolean is not true then raise insufficient_privilege; end if;
  if op='list' then
    select coalesce(jsonb_agg(row_data),'[]') into result from (
      select u.id,u.email,u.last_sign_in_at as last_login,u.email_confirmed_at is not null as confirmed,
        coalesce(a.role,'member') as role,coalesce(a.maison,false) as maison,coalesce(a.credits,0) as credits,
        coalesce(a.revision,0) as revision, p.username,
        (select count(*) from auth.sessions s where s.user_id=u.id and (s.not_after is null or s.not_after>now())) as sessions
      from auth.users u left join tvrs.access a on a.id=u.id left join public.profiles p on p.id=u.id
      where not u.is_anonymous and u.deleted_at is null order by u.last_sign_in_at desc nulls last
    ) row_data;
    return result;
  end if;
  if not exists(select from auth.users where id=target and not is_anonymous and deleted_at is null for update)
    then raise exception 'unknown account'; end if;
  select * into prior from tvrs.access where id=target for update;
  if coalesce(prior.revision,0) is distinct from (args->>'revision')::bigint then raise exception 'stale'; end if;
  if me->>'role'<>'owner' and (coalesce(prior.role,'member')<>'member' or op<>'save' or args->>'role'<>'member')
    then raise insufficient_privilege; end if;
  if op='save' then
    if (prior.role='owner' and (args->>'role'<>'owner' or not (args->>'maison')::boolean))
      or (coalesce(prior.role,'member')<>'owner' and args->>'role' not in ('member','admin'))
      then raise insufficient_privilege; end if;
    insert into tvrs.access(id,role,maison,credits) values(target,args->>'role',(args->>'maison')::boolean,(args->>'credits')::int)
      on conflict(id) do update set role=excluded.role,maison=excluded.maison,credits=excluded.credits,revision=tvrs.access.revision+1;
    delete from tvrs.passes where sid in (select id from auth.sessions where user_id=target);
  elsif op in ('revoke','prepare_delete') and prior.role is distinct from 'owner' and target<>auth.uid() then
    delete from auth.sessions where user_id=target;
    if op='prepare_delete' then delete from tvrs.access where id=target; end if;
  else raise insufficient_privilege; end if;
  insert into tvrs.events(actor,subject,action,detail) values(auth.uid(),target,op,
    jsonb_build_object('role',args->>'role','maison',args->>'maison','credits',args->>'credits'));
  return 'true';
end $$;

-- Les profils invités ne possèdent pas de FK vers auth.users.
create function tvrs.cleanup_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not old.is_anonymous then delete from public.profiles where id=old.id; end if;
  return old;
end $$;
create trigger tvrs_delete_profile after delete on auth.users for each row execute function tvrs.cleanup_profile();

revoke all on all functions in schema tvrs from public, anon, authenticated;
revoke all on function public.tvrs_admin(text,jsonb), public.tvrs_me(), public.tvrs_pass(text), public.tvrs_check(text,text) from public, anon, authenticated;
grant execute on function public.tvrs_admin(text,jsonb), public.tvrs_me(), public.tvrs_pass(text) to authenticated;
grant execute on function public.tvrs_check(text,text) to anon, authenticated;

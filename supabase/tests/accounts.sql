begin;
do $$
declare
  owner_id uuid:=gen_random_uuid(); member_id uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
  m_sid uuid:=gen_random_uuid(); pass text; second_pass text; house text;
begin
  insert into auth.users(id,email,email_confirmed_at,is_anonymous) values(owner_id,owner_id||'@example.invalid',now(),false),(member_id,member_id||'@example.invalid',now(),false);
  insert into auth.sessions(id,user_id) values(sid,owner_id),(m_sid,member_id);
  insert into auth.identities(user_id,provider_id,provider,identity_data) values(owner_id,owner_id::text,'google','{}');
  insert into auth.mfa_amr_claims(session_id,authentication_method,id,created_at,updated_at) values(sid,'oauth',gen_random_uuid(),now(),now());
  insert into tvrs.access(id,role,maison) values(owner_id,'owner',true);
  perform set_config('request.jwt.claims',json_build_object('sub',member_id,'session_id',m_sid)::text,true);
  assert public.tvrs_pass('maison') is null;
  begin perform public.tvrs_admin('list'); raise exception 'admin leak'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims',json_build_object('sub',owner_id,'session_id',sid)::text,true);
  assert public.tvrs_me()->>'admin'='true';
  perform public.tvrs_admin('list');
  perform public.tvrs_admin('save',jsonb_build_object('id',member_id,'role','member','maison',true,'credits',1,'revision',0));
  perform set_config('request.jwt.claims',json_build_object('sub',member_id,'session_id',m_sid)::text,true);
  pass:=public.tvrs_pass('aura'); second_pass:=public.tvrs_pass('aura'); house:=public.tvrs_pass('maison');
  assert public.tvrs_check(house,'maison');
  assert not public.tvrs_check(house,'aura');
  assert public.tvrs_check(pass,'aura');
  assert not public.tvrs_check(pass,'aura');
  assert not public.tvrs_check(second_pass,'aura');
  assert public.tvrs_pass('aura') is null;
  perform set_config('request.jwt.claims',json_build_object('sub',owner_id,'session_id',sid)::text,true);
  perform public.tvrs_admin('revoke',jsonb_build_object('id',member_id,'revision',2));
  assert not public.tvrs_check(house,'maison');
  begin perform public.tvrs_admin('prepare_delete',jsonb_build_object('id',owner_id,'revision',1)); raise exception 'owner deletion'; exception when insufficient_privilege then null; end;
end $$;
select 'ok' as tests;
rollback;

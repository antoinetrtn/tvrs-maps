-- Minimal Supabase stand-in for plain Postgres (local + CI SQL tests).
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
END $$;
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (id uuid PRIMARY KEY, is_anonymous boolean DEFAULT false);
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
GRANT USAGE ON SCHEMA auth, extensions, public TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE ON TABLES TO anon, authenticated;
-- Schéma Auth utilisé uniquement dans le Postgres de test.
create extension if not exists pgcrypto with schema extensions;
alter table auth.users add column email text, add column email_confirmed_at timestamptz,
 add column last_sign_in_at timestamptz, add column banned_until timestamptz, add column deleted_at timestamptz;
create table auth.sessions(id uuid primary key,user_id uuid references auth.users on delete cascade,not_after timestamptz);
create table auth.identities(user_id uuid,provider_id text,provider text,identity_data jsonb);
create table auth.mfa_amr_claims(session_id uuid, authentication_method text,id uuid,created_at timestamptz,updated_at timestamptz);
create function auth.jwt() returns jsonb language sql stable
 as $$ select nullif(current_setting('request.jwt.claims',true),'')::jsonb $$;
create or replace function auth.uid() returns uuid language sql stable
 as $$ select coalesce((auth.jwt()->>'sub')::uuid,nullif(current_setting('test.uid',true),'')::uuid) $$;

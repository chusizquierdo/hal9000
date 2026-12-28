import { readFileSync } from 'node:fs'
export const migration = readFileSync('supabase/migrations/20261228193000_cinema_debates.sql','utf8')
export const admin = '00000000-0000-0000-0000-000000000001'
export const ana = '00000000-0000-0000-0000-000000000002'
export const sol = '00000000-0000-0000-0000-000000000003'
export const setup = `
  create role anon;
  create role authenticated;
  create schema auth;
  create schema hal_private;
  grant usage on schema auth, hal_private to anon, authenticated;
  create table profiles(id uuid primary key, role text, username text, avatar_url text);
  insert into profiles values ('${admin}','admin','Admin'), ('${ana}','user','Ana'), ('${sol}','user','Sol');
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('app.viewer',true),'')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$
    select current_setting('app.jwt',true)::jsonb $$;
  create function hal_private.is_admin() returns boolean language sql stable security definer as $$
    select exists(select from public.profiles where role='admin' and id=auth.uid()) $$;
`

-- Deploy catalog Edge Function and updated clients before applying.
set local lock_timeout = '3s';
create schema if not exists hal_private;
revoke all on schema hal_private from public, anon, authenticated;
grant usage on schema hal_private to anon, authenticated;

create function hal_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.profiles where id=auth.uid() and role='admin')
$$;
create function hal_private.directory() returns table(
  id uuid, username text, avatar_url text, quiz_score integer, pixel_score integer,
  timeline_score integer, wordle_score integer, sopa_easy_time integer,
  sopa_normal_time integer, sopa_hard_time integer, match_easy_score integer,
  match_normal_score integer, match_hard_score integer, review_count bigint
) language sql stable security definer set search_path = '' as $$
  select p.id,p.username,p.avatar_url,p.quiz_score,p.pixel_score,p.timeline_score,
    p.wordle_score,p.sopa_easy_time,p.sopa_normal_time,p.sopa_hard_time,
    p.match_easy_score,p.match_normal_score,p.match_hard_score,coalesce(r.total,0)
  from public.profiles p left join
    (select user_id,count(*) total from public.reviews group by user_id) r on r.user_id=p.id
$$;
revoke all on function hal_private.directory(),hal_private.is_admin() from public;
grant execute on function hal_private.directory(),hal_private.is_admin() to anon, authenticated;
create view public.hal_public_profiles with (security_invoker=true) as
  select * from hal_private.directory();
revoke all on public.hal_public_profiles from public,anon,authenticated;
grant select on public.hal_public_profiles to anon,authenticated;
alter table public.profiles enable row level security;
create policy hal_private_profile on public.profiles as restrictive for select
  using (id=(select auth.uid()) or (select hal_private.is_admin()));

alter table public.media_items enable row level security;
revoke insert, update on public.media_items from public, anon, authenticated;
create policy hal_catalog_insert on public.media_items as restrictive for insert
  to anon,authenticated with check (false);
create policy hal_catalog_update on public.media_items as restrictive for update
  to anon,authenticated using (false) with check (false);

update storage.buckets set file_size_limit=least(file_size_limit,2097152),
  allowed_mime_types=array['image/png','image/jpeg','image/webp'] where id='avatars';
create policy hal_avatar_read on storage.objects as restrictive for select to anon,authenticated
  using (bucket_id<>'avatars' or owner_id=(select auth.uid())::text);
create policy hal_avatar_add on storage.objects as restrictive for insert to anon,authenticated
  with check (bucket_id<>'avatars' or (owner_id=(select auth.uid())::text and
    name ~ ('^'||(select auth.uid())::text||'/avatar[.](jpg|png|webp)$')));
create policy hal_avatar_edit on storage.objects as restrictive for update to anon,authenticated
  using (bucket_id<>'avatars' or owner_id=(select auth.uid())::text)
  with check (bucket_id<>'avatars' or (owner_id=(select auth.uid())::text and
    name ~ ('^'||(select auth.uid())::text||'/avatar[.](jpg|png|webp)$')));
create policy hal_avatar_delete on storage.objects as restrictive for delete to anon,authenticated
  using (bucket_id<>'avatars' or owner_id=(select auth.uid())::text);

alter function public.handle_new_user() set search_path = '';
alter function public.handle_delete_user() set search_path = '';
revoke execute on function public.handle_new_user(),public.handle_delete_user() from public,anon,authenticated;

-- Bound changed values only, so historical scores do not block profile edits.
create function hal_private.check_scores() returns trigger
language plpgsql set search_path = '' as $$
declare
  field text;
  value bigint;
  previous bigint;
begin
  foreach field in array array['quiz_score','pixel_score','timeline_score','wordle_score',
    'match_easy_score','match_normal_score','match_hard_score',
    'sopa_easy_time','sopa_normal_time','sopa_hard_time'] loop
    value := (to_jsonb(new)->>field)::bigint;
    previous := case when tg_op='UPDATE' then (to_jsonb(old)->>field)::bigint end;
    if value is null or value is not distinct from previous then continue; end if;
    if value < 0 or (field='quiz_score' and value>20)
      or (field='pixel_score' and value>coalesce(previous,0)+2400)
      or (field='timeline_score' and value>1000)
      or (field='wordle_score' and value>10000)
      or (field like 'match_%' and (value>800 or value%25<>0)) then
      raise exception 'Puntuación fuera de rango' using errcode='23514';
    end if;
  end loop;
  return new;
end $$;
revoke all on function hal_private.check_scores() from public,anon,authenticated;
create trigger hal_check_scores before insert or update on public.profiles
  for each row execute function hal_private.check_scores();

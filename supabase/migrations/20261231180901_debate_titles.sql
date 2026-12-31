-- Existing debates keep their nominations and multiple votes.
set local lock_timeout = '5s';
-- Only the creator can supply the subject on insertion. It is not updatable.
alter table public.debates add column subject jsonb;
alter table public.debates add constraint valid_debate_subject check (
  subject is null or (
    candidate_type in ('movie','tv') and subject->>'type' = candidate_type
    and cardinality(candidate_filter) = 0 and header_images = '[]'::jsonb
    and jsonb_typeof(subject->'tmdb_id') = 'number' and subject->>'tmdb_id' ~ '^[1-9][0-9]{0,9}$'
    and jsonb_typeof(subject->'name') = 'string' and length(btrim(subject->>'name')) between 1 and 500
    and (subject->>'image_path' is null or subject->>'image_path' ~ '^/[a-zA-Z0-9_-]{1,120}\.(jpg|png|webp)$')
    and (subject->>'backdrop_path' is null or subject->>'backdrop_path' ~ '^/[a-zA-Z0-9_-]{1,120}\.(jpg|png|webp)$')
    and jsonb_typeof(subject->'options') = 'array'
    and (jsonb_array_length(subject->'options') = 0 or jsonb_array_length(subject->'options') between 2 and 10)
    and (closed_at is null or jsonb_array_length(subject->'options') > 0 or comments_locked)
    and octet_length(subject::text) <= 12288
  ) is true
);
grant insert (subject) on public.debates to authenticated;

-- The options are inserted atomically using the existing uniqueness, ownership
-- and length constraints. An empty array represents a conversation without a poll.
create function hal_private.add_subject_options() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select from jsonb_array_elements(new.subject->'options') as o(value)
             where jsonb_typeof(o.value) <> 'string') then raise check_violation; end if;
  insert into public.debate_candidates (debate_id,candidate_type,name)
    select new.id, new.candidate_type, value from jsonb_array_elements_text(new.subject->'options');
  return new;
end $$;
create trigger add_subject_options after insert on public.debates
  for each row when (new.subject is not null) execute function hal_private.add_subject_options();

create function hal_private.check_subject_option() returns trigger
language plpgsql set search_path = '' as $$
declare subject_data jsonb;
begin
  select subject into subject_data from public.debates where id = new.debate_id;
  if subject_data is not null and
     (not (subject_data->'options' ? new.name) or not hal_private.is_admin()) then
    raise insufficient_privilege;
  end if;
  return new;
end $$;
create trigger check_subject_option before insert on public.debate_candidates
  for each row execute function hal_private.check_subject_option();

-- Replacing a choice rolls back if the new choice is invalid or the poll closes.
alter table public.debate_votes add column single_choice boolean not null default false;
create unique index debate_single_choice on public.debate_votes (debate_id,participant_key) where single_choice;
create function hal_private.replace_subject_vote() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select from public.debates where id = new.debate_id and subject is not null) then
    new.single_choice := true;
    delete from public.debate_votes where debate_id = new.debate_id and user_id = auth.uid()
      and candidate_id <> new.candidate_id;
  end if;
  return new;
end $$;
create trigger replace_subject_vote before insert on public.debate_votes
  for each row execute function hal_private.replace_subject_vote();

revoke all on function hal_private.add_subject_options(), hal_private.check_subject_option(),
  hal_private.replace_subject_vote() from public, anon, authenticated;
notify pgrst, 'reload schema';

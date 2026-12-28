-- Requires hal_private.is_admin() from harden_shared_data.
set local lock_timeout = '3s';

create function hal_private.debate_name(value text) returns text
language sql immutable strict set search_path = '' as $$
  select lower(btrim(regexp_replace(
    regexp_replace(normalize(value, NFD), U&'[\0300-\036f]', '', 'g'),
    U&'[[:space:]\00a0\2007\202f\feff]+', ' ', 'g')))
$$;

create table public.debates (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 160 and title ~ '\S'),
  description text not null default '' check (length(description) <= 1200),
  topic text not null check (length(btrim(topic)) between 1 and 60 and topic ~ '\S'),
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  closed_at timestamptz,
  comments_locked boolean not null default false,
  check (not comments_locked or closed_at is not null)
);

create table public.debate_candidates (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates(id),
  name text not null check (length(name) between 1 and 160),
  normalized_name text generated always as (hal_private.debate_name(name)) stored
    check (normalized_name <> ''),
  tmdb_id integer check (tmdb_id > 0),
  image_path text check (image_path is null or tmdb_id is not null and image_path ~ '^/[a-zA-Z0-9_-]{1,120}\.(jpg|png|webp)$'),
  proposed_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default clock_timestamp(),
  unique (debate_id, id),
  unique (debate_id, normalized_name),
  unique (debate_id, tmdb_id)
);

create table public.debate_votes (
  debate_id uuid not null,
  candidate_id uuid not null,
  user_id uuid default auth.uid() references public.profiles(id) on delete set null,
  -- Keep the denominator stable even when a profile is deleted.
  participant_key bytea not null,
  created_at timestamptz not null default clock_timestamp(),
  foreign key (debate_id, candidate_id) references public.debate_candidates(debate_id, id),
  primary key (debate_id, candidate_id, participant_key),
  unique (user_id, candidate_id)
);

create table public.debate_comments (
  id uuid primary key default gen_random_uuid(),
  debate_id uuid not null references public.debates(id),
  candidate_id uuid,
  author_id uuid default auth.uid() references public.profiles(id) on delete set null,
  body text check (length(body) between 1 and 2000 and body ~ '\S'),
  parent_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  edited_at timestamptz,
  unique (debate_id, id),
  foreign key (debate_id, candidate_id) references public.debate_candidates(debate_id, id),
  foreign key (debate_id, parent_id) references public.debate_comments(debate_id, id)
);

create table public.debate_comment_likes (
  comment_id uuid not null references public.debate_comments(id),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  primary key (comment_id, user_id)
);

create index on public.debates (created_by);
create index on public.debates (created_at desc, id);
create index on public.debate_candidates (proposed_by);
create index on public.debate_comments (author_id);
create index on public.debate_comments (debate_id, candidate_id);
create index on public.debate_comments (debate_id, parent_id);
create index on public.debate_comment_likes (user_id);

-- A shared row lock lasts until commit. Concurrent participants can proceed,
-- but closure must wait for them (and vice versa, including vote withdrawals).
create function hal_private.check_debate_open() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  discussion boolean := tg_table_name = 'debate_comments';
  blocked boolean;
begin
  if tg_op = 'DELETE' then target := old.debate_id;
  else target := new.debate_id;
  end if;
  select case when discussion then comments_locked else closed_at is not null end
    into blocked from public.debates where id = target for share;
  if blocked is distinct from false then
    raise exception 'Debate cerrado' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_table_name = 'debate_votes' then
    new.participant_key := sha256(convert_to(target::text || new.user_id::text, 'UTF8'));
  elsif discussion then
    if new.body is null then raise check_violation; end if;
    if new.parent_id is not null then
      perform 1 from public.debate_comments
        where debate_id = target and id = new.parent_id and body is not null
          and candidate_id is not distinct from new.candidate_id for share;
      if not found then raise foreign_key_violation; end if;
    end if;
  end if;
  return new;
end $$;

create trigger candidate_open before insert on public.debate_candidates
  for each row execute function hal_private.check_debate_open();
create trigger vote_open before insert or delete on public.debate_votes
  for each row execute function hal_private.check_debate_open();
create trigger discussion_open before insert on public.debate_comments
  for each row execute function hal_private.check_debate_open();

create function hal_private.close_debate() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.closed_at is not null then raise insufficient_privilege; end if;
  new.closed_at := clock_timestamp();
  return new;
end $$;
create trigger close_debate before update of closed_at, comments_locked on public.debates
  for each row execute function hal_private.close_debate();

-- Only the body can be edited. NULL is an irreversible tombstone.
create function hal_private.edit_debate_comment() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.body is null or (new.body is not null and old.author_id is distinct from auth.uid())
    then raise insufficient_privilege;
  end if;
  new.edited_at := clock_timestamp();
  return new;
end $$;
create trigger edit_comment before update of body on public.debate_comments
  for each row execute function hal_private.edit_debate_comment();

do $$
declare t text;
begin
  foreach t in array array['debates','debate_candidates','debate_votes','debate_comments','debate_comment_likes']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('create policy registered on public.%I as restrictive for all to authenticated
      using (true) with check ((select auth.uid()) is not null and
        not coalesce(((select auth.jwt())->>''is_anonymous'')::boolean,false))', t);
  end loop;
end $$;

grant select on public.debates, public.debate_candidates, public.debate_comments to anon, authenticated;
create policy read_debates on public.debates for select using (true);
create policy read_candidates on public.debate_candidates for select using (true);
create policy read_comments on public.debate_comments for select using (true);

grant insert (title, topic, description), update (comments_locked) on public.debates to authenticated;
create policy create_debate on public.debates for insert to authenticated
  with check ((select hal_private.is_admin()) and created_by = (select auth.uid()));
create policy close_debate on public.debates for update to authenticated
  using ((select hal_private.is_admin())) with check ((select hal_private.is_admin()));

grant insert (debate_id, name, tmdb_id, image_path) on public.debate_candidates to authenticated;
create policy propose on public.debate_candidates for insert to authenticated
  with check (proposed_by = (select auth.uid()));

grant select, insert (debate_id, candidate_id), delete on public.debate_votes to authenticated;
create policy my_votes on public.debate_votes for all to authenticated
  using (user_id = (select auth.uid()) and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false))
  with check (user_id = (select auth.uid()));

grant insert (debate_id, candidate_id, parent_id, body), update (body) on public.debate_comments to authenticated;
create policy comment on public.debate_comments for insert to authenticated
  with check (author_id = (select auth.uid()));
create policy edit on public.debate_comments for update to authenticated
  using (author_id = (select auth.uid()) or (select hal_private.is_admin()))
  with check (author_id = (select auth.uid()) or (body is null and (select hal_private.is_admin())));

grant select, insert (comment_id), delete on public.debate_comment_likes to authenticated;
create policy my_likes on public.debate_comment_likes for all to authenticated
  using (user_id = (select auth.uid()) and not coalesce(((select auth.jwt())->>'is_anonymous')::boolean,false))
  with check (user_id = (select auth.uid()) and exists (
    select from public.debate_comments c where c.id = comment_id and c.body is not null));

-- One consistent snapshot; no public voter lists or mutable counters.
create function hal_private.debate_results(target uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with votes as (
    select candidate_id, count(*) as votes, bool_or(user_id = auth.uid()) as voted
    from public.debate_votes where debate_id = target group by candidate_id
  )
  select jsonb_build_object(
    'participants', (select count(distinct participant_key) from public.debate_votes where debate_id = target),
    'candidates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', c.name, 'tmdb_id', c.tmdb_id, 'image_path', c.image_path,
        'votes', coalesce(v.votes,0), 'voted', coalesce(v.voted,false))
        order by coalesce(v.votes,0) desc, c.created_at, c.id)
      from public.debate_candidates c left join votes v on c.id = v.candidate_id
      where c.debate_id = target
    ), '[]'),
    'comments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'candidate_id', c.candidate_id, 'parent_id', c.parent_id,
        'author_id', c.author_id, 'username', p.username, 'avatar_url', p.avatar_url,
        'body', c.body, 'created_at', c.created_at, 'edited_at', c.edited_at,
        'likes', l.total, 'liked', coalesce(l.liked,false))
        order by c.created_at, c.id)
      from public.debate_comments c left join public.profiles p on p.id = c.author_id
      cross join lateral (
        select count(*) as total, bool_or(user_id = auth.uid()) as liked
        from public.debate_comment_likes where comment_id = c.id
      ) l where c.debate_id = target
    ), '[]')
  )
$$;

create function public.debate_results(target uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select hal_private.debate_results(target)
$$;
revoke all on function hal_private.check_debate_open(), hal_private.close_debate(),
  hal_private.edit_debate_comment(), hal_private.debate_name(text),
  hal_private.debate_results(uuid), public.debate_results(uuid) from public, anon, authenticated;
grant execute on function hal_private.debate_name(text) to authenticated;
grant execute on function hal_private.debate_results(uuid), public.debate_results(uuid) to anon, authenticated;

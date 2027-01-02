-- Each challenge has its own maximum. Existing scores on profiles are independent.
create table public.cinema_game_scores (
  user_id uuid not null references public.profiles(id) on delete cascade,
  game text not null,
  score integer not null check (score > 0 and score <= case game
    when 'infiltrado' then 400
    when 'taquilla' then 2125
    when 'reparto' then 5000
    when 'seis-grados' then 3000
    when 'direccion' then 500
    when 'sinopsis' then 5000
    else 0 end),
  primary key(user_id, game)
);
create index cinema_game_scores_top on public.cinema_game_scores(game, score desc, user_id);
alter table public.cinema_game_scores enable row level security;
revoke all on public.cinema_game_scores from public, anon, authenticated;
grant select on public.cinema_game_scores to anon, authenticated;
grant insert, update on public.cinema_game_scores to authenticated;
create policy cinema_game_scores_read on public.cinema_game_scores for select to anon, authenticated using (true);
create policy cinema_game_scores_insert on public.cinema_game_scores for insert to authenticated
  with check (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false');
create policy cinema_game_scores_update on public.cinema_game_scores for update to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false')
  with check (user_id = (select auth.uid()) and (select auth.jwt()->>'is_anonymous') = 'false');

-- Atomic personal best, even if two devices finish a game at the same time.
create function hal_private.keep_cinema_best() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  if (new.user_id, new.game) is distinct from (old.user_id, old.game) then
    raise exception 'Cannot move a score';
  end if;
  new.score := greatest(old.score, new.score);
  return new;
end;
$$;
revoke all on function hal_private.keep_cinema_best() from public, anon, authenticated;
create trigger cinema_personal_best before update on public.cinema_game_scores
  for each row execute function hal_private.keep_cinema_best();

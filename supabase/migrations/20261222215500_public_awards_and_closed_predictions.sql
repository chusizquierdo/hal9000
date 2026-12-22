-- Las políticas de la primera migración ya limitan la escritura a la papeleta
-- propia de una cuenta registrada. La publicación sigue reservada a administradores.
drop policy award_editions_admin_only on public.award_prediction_editions;
drop policy award_ballots_admin_only on public.award_prediction_ballots;

-- Las filas de la tabla siguen siendo privadas. Esta función expone únicamente
-- los pronósticos cerrados y calcula los puestos una vez publicados los premios.
create or replace function hal_private.award_prediction_results(edition_id text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with scores as (
    select b.user_id, coalesce(nullif(p.username, ''), 'Participante') as username,
      b.picks, e.published_at is not null as published,
      case when e.published_at is not null then
        (select count(*) from jsonb_each(e.winners) w where b.picks->w.key = w.value)
      end as points
    from public.award_prediction_editions e
    join public.award_prediction_ballots b on b.edition_slug = e.slug
    left join public.profiles p on p.id = b.user_id
    where e.slug = edition_id and e.closes_at <= statement_timestamp()
      and (e.published_at is not null or (
        (select auth.uid()) is not null
        and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
      ))
  ), ranked as (
    select *, dense_rank() over (order by points desc) as place from scores
  )
  select coalesce(jsonb_agg(
    case when published then jsonb_build_object(
      'place', place, 'username', username, 'points', points, 'picks', picks
    ) else jsonb_build_object(
      'username', username, 'picks', picks, 'mine', user_id = (select auth.uid())
    ) end order by points desc, username, user_id), '[]'::jsonb) from ranked;
$$;

revoke all on function hal_private.award_prediction_results(text),
  public.award_prediction_results(text) from public;
grant execute on function hal_private.award_prediction_results(text),
  public.award_prediction_results(text) to anon, authenticated;

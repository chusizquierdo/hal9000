-- Porras: public nominees and official results, private predictions, aggregate leaderboard.
-- Apply only to the intended Supabase environment. No existing table is changed.
create table public.award_prediction_editions (
  slug text primary key,
  title text not null,
  closes_at timestamptz not null,
  source_url text not null,
  categories jsonb not null check (jsonb_typeof(categories) = 'array'),
  winners jsonb,
  published_at timestamptz,
  check ((winners is null) = (published_at is null))
);
create table public.award_prediction_ballots (
  edition_slug text not null references public.award_prediction_editions(slug) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  picks jsonb not null check (jsonb_typeof(picks) = 'object'),
  primary key (edition_slug, user_id)
);
create index award_prediction_ballots_user_idx on public.award_prediction_ballots (user_id);
alter table public.award_prediction_editions enable row level security;
alter table public.award_prediction_ballots enable row level security;
revoke all on public.award_prediction_editions, public.award_prediction_ballots from public, anon, authenticated;
grant select on public.award_prediction_editions to anon, authenticated;
grant update (winners, published_at) on public.award_prediction_editions to authenticated;
grant select, insert, update on public.award_prediction_ballots to authenticated;

create policy award_prediction_editions_read on public.award_prediction_editions
  for select to anon, authenticated using (true);
create policy award_prediction_editions_results on public.award_prediction_editions
  for update to authenticated using ((select hal_private.is_admin()) and clock_timestamp() >= closes_at)
  with check ((select hal_private.is_admin()) and clock_timestamp() >= closes_at);
create policy award_prediction_ballots_read on public.award_prediction_ballots
  for select to authenticated using (user_id = (select auth.uid()));
create policy award_prediction_ballots_insert on public.award_prediction_ballots
  for insert to authenticated with check (
    user_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
  );
create policy award_prediction_ballots_update on public.award_prediction_ballots
  for update to authenticated using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid()) and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
  );

create function hal_private.award_prediction_valid(input jsonb, categories jsonb, complete boolean)
returns boolean language sql immutable set search_path = '' as $$
  select case when input is null or jsonb_typeof(input) <> 'object' then false
    else
      (select count(*) from jsonb_each(input)) between
        case when complete then jsonb_array_length(categories) else 1 end
        and jsonb_array_length(categories)
      and not exists (
        select from jsonb_each(input) item
        where jsonb_typeof(item.value) <> 'string'
          or not exists (
            select from jsonb_array_elements(categories) category
            cross join lateral jsonb_array_elements(category->'nominees') nominee
            where category->>'key' = item.key and nominee->'key' = item.value
          )
      )
  end
$$;

create function hal_private.award_prediction_validate_ballot() returns trigger
language plpgsql set search_path = '' as $$
declare edition public.award_prediction_editions%rowtype;
begin
  if tg_op = 'UPDATE' and (new.edition_slug is distinct from old.edition_slug or new.user_id is distinct from old.user_id) then
    raise exception 'La identidad de la porra no se puede cambiar' using errcode = '23514';
  end if;
  select * into edition from public.award_prediction_editions where slug = new.edition_slug;
  if not found or clock_timestamp() >= edition.closes_at then
    raise exception 'Ya no se aceptan pronósticos' using errcode = '23514';
  end if;
  if not hal_private.award_prediction_valid(new.picks, edition.categories, false) then
    raise exception 'El pronóstico contiene nominaciones no válidas' using errcode = '23514';
  end if;
  return new;
end $$;

create function hal_private.award_prediction_validate_results() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.winners is not distinct from new.winners and old.published_at is not distinct from new.published_at then
    return new;
  end if;
  if clock_timestamp() < old.closes_at or
     not hal_private.award_prediction_valid(new.winners, old.categories, true) then
    raise exception 'Solo se admiten resultados completos después del cierre' using errcode = '23514';
  end if;
  new.published_at := coalesce(old.published_at, clock_timestamp());
  return new;
end $$;

revoke all on function hal_private.award_prediction_valid(jsonb, jsonb, boolean),
  hal_private.award_prediction_validate_ballot(), hal_private.award_prediction_validate_results() from public, anon, authenticated;
grant execute on function hal_private.award_prediction_valid(jsonb, jsonb, boolean) to authenticated;
create trigger award_prediction_validate_ballot before insert or update on public.award_prediction_ballots
  for each row execute function hal_private.award_prediction_validate_ballot();
create trigger award_prediction_validate_results before update on public.award_prediction_editions
  for each row execute function hal_private.award_prediction_validate_results();

-- Do not expose individual choices even when the edition is closed.
-- Like the existing public profile directory, expose only public username and ranking.
create function hal_private.award_prediction_ranking(edition_id text)
returns table (place bigint, username text, points bigint)
language sql stable security definer set search_path = '' as $$
  with scores as (
    select b.user_id, coalesce(nullif(p.username, ''), 'Participante')::text as username,
      (select count(*) from jsonb_each(e.winners) winner where b.picks->winner.key = winner.value) as points
    from public.award_prediction_editions e
    join public.award_prediction_ballots b on b.edition_slug = e.slug
    left join public.profiles p on p.id = b.user_id
    where e.slug = edition_id and e.published_at is not null and e.closes_at <= statement_timestamp()
  )
  select dense_rank() over (order by s.points desc), s.username, s.points
  from scores s order by s.points desc, s.username, s.user_id limit 100;
$$;
revoke all on function hal_private.award_prediction_ranking(text) from public, anon, authenticated;
grant execute on function hal_private.award_prediction_ranking(text) to anon, authenticated;

create function public.award_prediction_ranking(edition_id text)
returns table (place bigint, username text, points bigint)
language sql stable security invoker set search_path = '' as $$
  select * from hal_private.award_prediction_ranking(edition_id);
$$;
revoke all on function public.award_prediction_ranking(text) from public, anon, authenticated;
grant execute on function public.award_prediction_ranking(text) to anon, authenticated;

-- Official 41st Goya nominees; the selected cutoff is 18:00 in the Canary Islands.
insert into public.award_prediction_editions (slug, title, closes_at, source_url, categories)
values ('goya-2027', 'Goya 2027', '2027-02-06T18:00:00Z', 'https://www.premiosgoya.com/41-edicion/nominaciones/por-categoria/',
  $nominees$[
  {
    "key": "pelicula",
    "label": "Mejor película",
    "nominees": [
      {
        "key": "1",
        "name": "5 minutos más"
      },
      {
        "key": "2",
        "name": "El director"
      },
      {
        "key": "3",
        "name": "El ser querido"
      },
      {
        "key": "4",
        "name": "La bola negra"
      },
      {
        "key": "5",
        "name": "Tres adioses"
      }
    ]
  },
  {
    "key": "direccion",
    "label": "Mejor dirección",
    "nominees": [
      {
        "key": "1",
        "name": "Javier Ruiz Caldera",
        "work": "5 minutos más"
      },
      {
        "key": "2",
        "name": "Pedro Almodóvar",
        "work": "Amarga Navidad"
      },
      {
        "key": "3",
        "name": "Rodrigo Sorogoyen",
        "work": "El ser querido"
      },
      {
        "key": "4",
        "name": "Javier Ambrossi y Javier Calvo",
        "work": "La bola negra"
      },
      {
        "key": "5",
        "name": "Isabel Coixet",
        "work": "Tres adioses"
      }
    ]
  },
  {
    "key": "actriz",
    "label": "Mejor actriz protagonista",
    "nominees": [
      {
        "key": "1",
        "name": "Bárbara Lennie",
        "work": "Amarga Navidad"
      },
      {
        "key": "2",
        "name": "Carmen Maura",
        "work": "Calle Málaga"
      },
      {
        "key": "3",
        "name": "Victoria Luengo",
        "work": "El ser querido"
      },
      {
        "key": "4",
        "name": "Marina Salas",
        "work": "Esta soledad"
      },
      {
        "key": "5",
        "name": "Aina Clotet",
        "work": "Viva"
      }
    ]
  },
  {
    "key": "actor",
    "label": "Mejor actor protagonista",
    "nominees": [
      {
        "key": "1",
        "name": "Álvaro Cervantes",
        "work": "Balandrau, viento salvaje"
      },
      {
        "key": "2",
        "name": "David Verdaguer",
        "work": "El director"
      },
      {
        "key": "3",
        "name": "Eduard Fernández",
        "work": "El mal padre"
      },
      {
        "key": "4",
        "name": "Javier Bardem",
        "work": "El ser querido"
      },
      {
        "key": "5",
        "name": "Alberto San Juan",
        "work": "La luz"
      }
    ]
  },
  {
    "key": "actriz-reparto",
    "label": "Mejor actriz de reparto",
    "nominees": [
      {
        "key": "1",
        "name": "Aitana Sánchez-Gijón",
        "work": "Amarga Navidad"
      },
      {
        "key": "2",
        "name": "Lola Dueñas",
        "work": "La bola negra"
      },
      {
        "key": "3",
        "name": "Penélope Cruz",
        "work": "La bola negra"
      },
      {
        "key": "4",
        "name": "Adelfa Calvo",
        "work": "Ruega por nosotras"
      },
      {
        "key": "5",
        "name": "Sonia Almarcha",
        "work": "Yo no moriré de amor"
      }
    ]
  },
  {
    "key": "actor-reparto",
    "label": "Mejor actor de reparto",
    "nominees": [
      {
        "key": "1",
        "name": "Javier Cámara",
        "work": "5 minutos más"
      },
      {
        "key": "2",
        "name": "Juan Diego Botto",
        "work": "Altas capacidades"
      },
      {
        "key": "3",
        "name": "Raúl Arévalo",
        "work": "El ser querido"
      },
      {
        "key": "4",
        "name": "Carlos González",
        "work": "La bola negra"
      },
      {
        "key": "5",
        "name": "Miguel Bernardeau",
        "work": "La bola negra"
      }
    ]
  },
  {
    "key": "direccion-novel",
    "label": "Mejor dirección novel",
    "nominees": [
      {
        "key": "1",
        "name": "Laura García Alonso",
        "work": "Corredora"
      },
      {
        "key": "2",
        "name": "Javier Giner",
        "work": "Esta soledad"
      },
      {
        "key": "3",
        "name": "Ian de la Rosa",
        "work": "Iván & Hadoum"
      },
      {
        "key": "4",
        "name": "Aina Clotet",
        "work": "Viva"
      },
      {
        "key": "5",
        "name": "Marta Matute",
        "work": "Yo no moriré de amor"
      }
    ]
  }
]$nominees$::jsonb);

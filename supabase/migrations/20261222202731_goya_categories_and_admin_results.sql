-- Mantener las claves y los pronósticos ya guardados. No modificar ediciones cerradas.
do $migration$
declare
  extra jsonb := $categories$[
  {
    "key": "guion-original",
    "label": "Mejor guion original",
    "nominees": [
      {
        "key": "1",
        "name": "Berto Romero",
        "work": "5 minutos más"
      },
      {
        "key": "2",
        "name": "Borja Cobeaga, Víctor García León",
        "work": "Altas capacidades"
      },
      {
        "key": "3",
        "name": "Isabel Peña, Rodrigo Sorogoyen",
        "work": "El ser querido"
      },
      {
        "key": "4",
        "name": "Fernando Franco",
        "work": "La luz"
      },
      {
        "key": "5",
        "name": "Marta Matute",
        "work": "Yo no moriré de amor"
      }
    ]
  },
  {
    "key": "guion-adaptado",
    "label": "Mejor guion adaptado",
    "nominees": [
      {
        "key": "1",
        "name": "Fer Pérez, Paco León",
        "work": "Aida y vuelta"
      },
      {
        "key": "2",
        "name": "Pedro Almodóvar",
        "work": "Amarga Navidad"
      },
      {
        "key": "3",
        "name": "Alejandro Hernández, Michel Gaztambide",
        "work": "El director"
      },
      {
        "key": "4",
        "name": "Alberto Conejero, Javier Ambrossi, Javier Calvo",
        "work": "La bola negra"
      },
      {
        "key": "5",
        "name": "Enrico Audenino, Isabel Coixet",
        "work": "Tres adioses"
      }
    ]
  },
  {
    "key": "musica",
    "label": "Mejor música original",
    "nominees": [
      {
        "key": "1",
        "name": "Alberto Iglesias",
        "work": "Amarga Navidad"
      },
      {
        "key": "2",
        "name": "Arnau Bataller",
        "work": "Balandrau, viento salvaje"
      },
      {
        "key": "3",
        "name": "Francisco Cuadrado",
        "work": "El pezón de Elena"
      },
      {
        "key": "4",
        "name": "Raül Refree",
        "work": "La bola negra"
      },
      {
        "key": "5",
        "name": "Zacarías M. de la Riva",
        "work": "Tadeo Jones y la lámpara maravillosa"
      }
    ]
  },
  {
    "key": "cancion",
    "label": "Mejor canción original",
    "nominees": [
      {
        "key": "1",
        "name": "Canto de los que quedan - Compositores: Alicia Morote",
        "work": "Arriba Tutto"
      },
      {
        "key": "2",
        "name": "El lugar de tus recuerdos - Compositores: Adriana Moragues, Francisco Cuadrado",
        "work": "El pezón de Elena"
      },
      {
        "key": "3",
        "name": "La nieve - Compositores: Guitarricadelafuente, Lucas Durán, Raül Refree",
        "work": "La bola negra"
      },
      {
        "key": "4",
        "name": "El primer beso - Compositores: Sílvia Pérez Cruz",
        "work": "La vida es Verdi"
      },
      {
        "key": "5",
        "name": "Let It Happen - Compositores: Ana Franco, Sergio de la Puente",
        "work": "Todo lo que nunca fuimos"
      }
    ]
  },
  {
    "key": "actor-revelacion",
    "label": "Mejor actor revelación",
    "nominees": [
      {
        "key": "1",
        "name": "Silver Chicón",
        "work": "Iván & Hadoum"
      },
      {
        "key": "2",
        "name": "Guitarricadelafuente",
        "work": "La bola negra"
      },
      {
        "key": "3",
        "name": "Milo Quifes",
        "work": "La bola negra"
      },
      {
        "key": "4",
        "name": "Marc Soler",
        "work": "Viva"
      },
      {
        "key": "5",
        "name": "Guillermo Benet",
        "work": "Yo no moriré de amor"
      }
    ]
  },
  {
    "key": "actriz-revelacion",
    "label": "Mejor actriz revelación",
    "nominees": [
      {
        "key": "1",
        "name": "Alba Sáez",
        "work": "Corredora"
      },
      {
        "key": "2",
        "name": "Meritxell Calvo",
        "work": "El mal padre"
      },
      {
        "key": "3",
        "name": "Yenesi",
        "work": "La bola negra"
      },
      {
        "key": "4",
        "name": "Manuela Calle",
        "work": "Ruega por nosotras"
      },
      {
        "key": "5",
        "name": "Júlia Mascort",
        "work": "Yo no moriré de amor"
      }
    ]
  },
  {
    "key": "produccion",
    "label": "Mejor dirección de producción",
    "nominees": [
      {
        "key": "1",
        "name": "César Pardiñas",
        "work": "Amarga Navidad"
      },
      {
        "key": "2",
        "name": "Laia Gómez",
        "work": "Cronos"
      },
      {
        "key": "3",
        "name": "Belén Sánchez Peinado",
        "work": "El ser querido"
      },
      {
        "key": "4",
        "name": "Mariano Piñeiro",
        "work": "La bola negra"
      },
      {
        "key": "5",
        "name": "Guadalupe Balaguer Trelles",
        "work": "Sacamantecas"
      }
    ]
  },
  {
    "key": "fotografia",
    "label": "Mejor dirección de fotografía",
    "nominees": [
      {
        "key": "1",
        "name": "Pau Esteve Birba",
        "work": "Amarga Navidad"
      },
      {
        "key": "2",
        "name": "Javier Salmones",
        "work": "Caminando con el diablo"
      },
      {
        "key": "3",
        "name": "Álex de Pablo",
        "work": "El ser querido"
      },
      {
        "key": "4",
        "name": "Gris Jordana",
        "work": "La bola negra"
      },
      {
        "key": "5",
        "name": "Kenneth Oribe",
        "work": "Sacamantecas"
      }
    ]
  },
  {
    "key": "montaje",
    "label": "Mejor montaje",
    "nominees": [
      {
        "key": "1",
        "name": "Alberto de Toro",
        "work": "5 minutos más"
      },
      {
        "key": "2",
        "name": "Ana Álvarez-Ossorio",
        "work": "Aida y vuelta"
      },
      {
        "key": "3",
        "name": "Alberto del Campo",
        "work": "El ser querido"
      },
      {
        "key": "4",
        "name": "Alberto Gutiérrez",
        "work": "La bola negra"
      },
      {
        "key": "5",
        "name": "Miguel Doblado",
        "work": "La luz"
      }
    ]
  },
  {
    "key": "arte",
    "label": "Mejor dirección de arte",
    "nominees": [
      {
        "key": "1",
        "name": "Antxón Gómez",
        "work": "Amarga Navidad"
      },
      {
        "key": "2",
        "name": "Antón Laguna",
        "work": "Arriba Tutto"
      },
      {
        "key": "3",
        "name": "José Tirado",
        "work": "El ser querido"
      },
      {
        "key": "4",
        "name": "Roger Bellés",
        "work": "La bola negra"
      },
      {
        "key": "5",
        "name": "Lita Echeverría",
        "work": "Sacamantecas"
      }
    ]
  },
  {
    "key": "vestuario",
    "label": "Mejor diseño de vestuario",
    "nominees": [
      {
        "key": "1",
        "name": "Tatiana Hernández",
        "work": "Arriba Tutto"
      },
      {
        "key": "2",
        "name": "Saioa Lara",
        "work": "El ser querido"
      },
      {
        "key": "3",
        "name": "Ana López Cobos",
        "work": "La bola negra"
      },
      {
        "key": "4",
        "name": "Cristina Rodríguez",
        "work": "Pioneras. Solo querían jugar"
      },
      {
        "key": "5",
        "name": "Elixabet Nuñez",
        "work": "Sacamantecas"
      }
    ]
  },
  {
    "key": "maquillaje",
    "label": "Mejor maquillaje y peluquería",
    "nominees": [
      {
        "key": "1",
        "name": "Eli Adánez, Paco Rodríguez Frías",
        "work": "Arriba Tutto"
      },
      {
        "key": "2",
        "name": "Irene Pedrosa, Jesús Gil, Antonio Naranjo",
        "work": "El ser querido"
      },
      {
        "key": "3",
        "name": "Mariló Osuna, Pablo Morillas, Pedro de Diego",
        "work": "La bola negra"
      },
      {
        "key": "4",
        "name": "Sarai Rodríguez, Noé Montes, Óscar del Monte",
        "work": "Ruega por nosotras"
      },
      {
        "key": "5",
        "name": "Yolanda Piña, Félix Terrero",
        "work": "Sacamantecas"
      }
    ]
  },
  {
    "key": "sonido",
    "label": "Mejor sonido",
    "nominees": [
      {
        "key": "1",
        "name": "Isaac Bonfill, Oriol Tarragó, Yasmina Praderas",
        "work": "5 minutos más"
      },
      {
        "key": "2",
        "name": "Sergio Bürmann, Laia Picón, Valeria Arcieri",
        "work": "Amarga Navidad"
      },
      {
        "key": "3",
        "name": "Mar González, Francesco Lucarelli, Nacho Royo-Villanova",
        "work": "Cada día nace un listo"
      },
      {
        "key": "4",
        "name": "Aitor Berenguer, Fabiola Ordoyo, Yasmina Praderas",
        "work": "El ser querido"
      },
      {
        "key": "5",
        "name": "Rodrigo Madrigal, Alejandro López, Anna Harrington, Mayte Cabrera Cazorla",
        "work": "La bola negra"
      }
    ]
  },
  {
    "key": "efectos",
    "label": "Mejores efectos especiales",
    "nominees": [
      {
        "key": "1",
        "name": "Pep Claret, Laura Pedro",
        "work": "5 minutos más"
      },
      {
        "key": "2",
        "name": "Pau Costa, Javier Jal, Bernat Aragonés, Sergio Ochoa",
        "work": "Balandrau, viento salvaje"
      },
      {
        "key": "3",
        "name": "Ana Rubio",
        "work": "El ser querido"
      },
      {
        "key": "4",
        "name": "Pau Costa, Laura Pedro",
        "work": "La bola negra"
      },
      {
        "key": "5",
        "name": "Jon Serrano, Mariano García Marty, Juan Ventura, Amparo Martínez Barco",
        "work": "Sacamantecas"
      }
    ]
  },
  {
    "key": "animacion",
    "label": "Mejor película de animación",
    "nominees": [
      {
        "key": "1",
        "name": "Evolution"
      },
      {
        "key": "2",
        "name": "Jasmine & Jambo"
      },
      {
        "key": "3",
        "name": "La violinista"
      },
      {
        "key": "4",
        "name": "Tadeo Jones y la lámpara maravillosa"
      },
      {
        "key": "5",
        "name": "Winnipeg, el barco de la esperanza"
      }
    ]
  },
  {
    "key": "documental",
    "label": "Mejor película documental",
    "nominees": [
      {
        "key": "1",
        "name": "Anguita. El hombre de los tres siglos"
      },
      {
        "key": "2",
        "name": "Carlos Saura. Ese niño de la fotografía"
      },
      {
        "key": "3",
        "name": "Historias del buen valle"
      },
      {
        "key": "4",
        "name": "Jaleos"
      },
      {
        "key": "5",
        "name": "La pietà"
      }
    ]
  },
  {
    "key": "iberoamericana",
    "label": "Mejor película iberoamericana",
    "nominees": [
      {
        "key": "1",
        "name": "Bajo el mismo sol"
      },
      {
        "key": "2",
        "name": "Hangar rojo"
      },
      {
        "key": "3",
        "name": "La virgen de la Tosquera"
      },
      {
        "key": "4",
        "name": "Moscas"
      },
      {
        "key": "5",
        "name": "Narciso"
      }
    ]
  },
  {
    "key": "europea",
    "label": "Mejor película europea",
    "nominees": [
      {
        "key": "1",
        "name": "Coward"
      },
      {
        "key": "2",
        "name": "Fatherland"
      },
      {
        "key": "3",
        "name": "Fjord"
      },
      {
        "key": "4",
        "name": "Hamnet"
      },
      {
        "key": "5",
        "name": "Rose"
      }
    ]
  },
  {
    "key": "corto-ficcion",
    "label": "Mejor cortometraje de ficción",
    "nominees": [
      {
        "key": "1",
        "name": "Cara de cona"
      },
      {
        "key": "2",
        "name": "In Memoriam"
      },
      {
        "key": "3",
        "name": "Ser un hombre"
      },
      {
        "key": "4",
        "name": "Talk Me"
      },
      {
        "key": "5",
        "name": "Una vocal"
      }
    ]
  },
  {
    "key": "corto-documental",
    "label": "Mejor cortometraje documental",
    "nominees": [
      {
        "key": "1",
        "name": "Abril, hoy no es invierno"
      },
      {
        "key": "2",
        "name": "Crónica del cansancio"
      },
      {
        "key": "3",
        "name": "Deprisa, deprisa"
      },
      {
        "key": "4",
        "name": "Geratzen den hori (Lo que queda)"
      },
      {
        "key": "5",
        "name": "No als poalets"
      }
    ]
  },
  {
    "key": "corto-animacion",
    "label": "Mejor cortometraje de animación",
    "nominees": [
      {
        "key": "1",
        "name": "El cuerpo de Cristo"
      },
      {
        "key": "2",
        "name": "El Fantasma de la Quinta"
      },
      {
        "key": "3",
        "name": "Pinchu es así"
      },
      {
        "key": "4",
        "name": "Pobre Marciano"
      },
      {
        "key": "5",
        "name": "Porque hoy es sábado"
      }
    ]
  }
]$categories$;
begin
  update public.award_prediction_editions
    set categories = categories || extra
    where slug = 'goya-2027' and published_at is null and closes_at > clock_timestamp()
      and (select array_agg(c->>'key' order by c->>'key') from jsonb_array_elements(categories) c)
        = array['actor','actor-reparto','actriz','actriz-reparto','direccion','direccion-novel','pelicula'];
  if not found then
    raise exception 'La edición Goya 2027 no coincide con la versión abierta de siete categorías';
  end if;
end
$migration$;

-- La porra está en fase de administración. Las políticas anteriores de propiedad
-- siguen aplicándose, incluso a los administradores, en el acceso directo a votos.
create policy award_editions_admin_only on public.award_prediction_editions
  as restrictive for all to public
  using ((select hal_private.is_admin())) with check ((select hal_private.is_admin()));
create policy award_ballots_admin_only on public.award_prediction_ballots
  as restrictive for all to public
  using ((select hal_private.is_admin())) with check ((select hal_private.is_admin()));

revoke execute on function public.award_prediction_ranking(text),
  hal_private.award_prediction_ranking(text) from public, anon, authenticated;

-- Solo esta consulta puede reunir votos ajenos, una vez publicados los resultados.
-- No devuelve identificadores de cuenta ni correos.
create function hal_private.award_prediction_results(edition_id text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with scores as (
    select b.user_id, coalesce(nullif(p.username, ''), 'Participante') as username, b.picks,
      (select count(*) from jsonb_each(e.winners) w where b.picks->w.key = w.value) as points
    from public.award_prediction_editions e
    join public.award_prediction_ballots b on b.edition_slug = e.slug
    left join public.profiles p on p.id = b.user_id
    where e.slug = edition_id and e.published_at is not null and e.closes_at <= statement_timestamp()
      and (select auth.uid()) is not null and (select hal_private.is_admin())
      and not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false)
  ), ranked as (
    select *, dense_rank() over (order by points desc) as place from scores
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'place', place, 'username', username, 'points', points, 'picks', picks
  ) order by points desc, username, user_id), '[]'::jsonb) from ranked;
$$;
create function public.award_prediction_results(edition_id text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select hal_private.award_prediction_results(edition_id);
$$;
revoke all on function hal_private.award_prediction_results(text),
  public.award_prediction_results(text) from public, anon, authenticated;
grant execute on function hal_private.award_prediction_results(text),
  public.award_prediction_results(text) to authenticated;

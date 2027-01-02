-- Existing "taquilla" rows stay in the mixed leaderboard.
alter table public.cinema_game_scores
  drop constraint cinema_game_scores_check,
  add constraint cinema_game_scores_check check (
    score > 0 and score <= case
      when game in ('taquilla','duelo-taquilla','duelo-presupuesto','duelo-duracion',
        'duelo-valoracion','duelo-popularidad','duelo-estreno','duelo-rentabilidad','duelo-reparto') then 2125
      when game = 'infiltrado' then 400
      when game in ('reparto','sinopsis') then 5000
      when game = 'seis-grados' then 3000
      when game = 'direccion' then 500
      else 0 end
  );

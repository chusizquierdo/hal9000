import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'
import { prerequisites } from './debateDatabase.mjs'
import { localDatabase } from './localDatabase.mjs'

async function openScores(directory) {
  const db = await PGlite.create(directory)
  try {
    const {rows:[{ready}]} = await db.query("select to_regclass('public.cinema_game_scores') is not null as ready")
    if (!ready) {
      const initial = await readFile('supabase/migrations/20270101200359_cinema_game_scores.sql','utf8')
      const modes = await readFile('supabase/migrations/20270101230656_duel_modes.sql','utf8')
      await db.transaction(tx=>tx.exec(prerequisites+initial+modes))
    }
    return db
  } catch (error) {
    await db.close()
    throw error
  }
}

function runScores(db,profile,{action,game,score}) {
  return db.transaction(async tx=>{
    // Only the verified session determines whose personal best can be changed.
    if (profile) {
      if (action==='save') await tx.query('insert into public.profiles(id) values ($1) on conflict do nothing',[profile.id])
      await tx.query("select set_config('app.viewer',$1,true),set_config('app.jwt','{\"is_anonymous\":false}',true)",[profile.id])
    }
    await tx.exec(profile ? 'set local role authenticated' : 'set local role anon')
    if (action==='load') {
      if (game) return (await tx.query('select user_id,score from public.cinema_game_scores where game=$1 order by score desc,user_id',[game])).rows
      return (await tx.query('select game,score from public.cinema_game_scores where user_id=auth.uid()')).rows
    }
    if (action!=='save' || !Number.isInteger(score)) throw new Error('Partida no válida')
    const {rows} = await tx.query(`insert into public.cinema_game_scores(user_id,game,score) values (auth.uid(),$1,$2)
      on conflict (user_id,game) do update set score=excluded.score returning score`,[game,score])
    return rows[0]
  })
}

export function scoresDev(env,directory) {
  return localDatabase(env,'scores',openScores,runScores,directory)
}

import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { prerequisites } from '../../server/debateDatabase.mjs'
import { connections, hiddenSynopsis, outsider, shortestPath } from '../../src/games/cinemaRules.js'
import { duel, duelPlan, duelScoreId, figure, modeIds } from '../../src/games/duel.js'
import { createDeck } from '../../src/games/cinemaDeck.js'

const actor=id=>({id,name:'Persona '+id})
const film=(id,...ids)=>({id,cast:ids.map(actor)})

test('el tablero toma el camino mínimo y evita repetir películas o intérpretes',()=>{
  const movies=[film(1,1,2),film(2,2,3),film(3,3,4),film(4,1,5),film(5,5,4,6)]
  const path=shortestPath(movies,actor(1),actor(4))
  assert.deepEqual(path.map(step=>step.movie.id),[4,5])
  assert.deepEqual(path.map(step=>step.person.id),[5,4])
  assert.equal(shortestPath(movies,actor(1),actor(7)),null)
  assert.deepEqual(connections(movies,actor(1),path),[film(3,3)])
  assert.deepEqual(connections([film(1,1,2),film(2,1,2,3)],actor(1),[{movie:film(1),person:actor(2)}]),[film(2,3)])
})

test('infiltrado descarta dos tríos con respuestas distintas y el pleno',()=>{
  const a=film(1,1,2),b=film(2,1,2),c=film(3,1),d=film(4,2)
  assert.equal(outsider([a,b,c,d],'actor'),null)
  assert.equal(outsider([a,b,c,film(4,1)],'actor'),null)
  assert.equal(outsider([a,b,c,film(4,8)],'actor').answer.id,4)
  assert.equal(outsider([a,b,c,d],'saga'),null)
})

test('sinopsis anonimiza títulos y personajes con acentos y descarta textos insuficientes',()=>{
  const data = {title:'El faro',original_title:'The Lighthouse',cast:[{character:'Leon / Óscar'}],
    overview:'León y Oscar entran en el FARO. Pedro encuentra una carta que menciona el lighthouse y la historia de una familia que escapó de un pueblo costero.'}
  const text=hiddenSynopsis(data)
  assert.ok(text && !/león|oscar|faro|lighthouse|pedro/i.test(text))
  assert.match(text,/familia/)
  assert.equal(hiddenSynopsis({...data,overview:'Un día en el faro.'}),null)
})

test('un duelo rechaza cifras ausentes y notas que empatan al redondear',async()=>{
  assert.equal(figure({vote_average:7.01},'valoracion'),figure({vote_average:7.03},'valoracion'))
  const results=Array.from({length:20},(_,i)=>({id:i+1,poster_path:'/cartel',title:'Título '+i,
    release_date:'2000-01-03',vote_average:i%2?7.03:7.01,runtime:0,budget:0,revenue:0,vote_count:0}))
  const deck=createDeck('taquilla',async path=>path.startsWith('discover')?{results}:results[Number(path.split('/')[1].split('?')[0])-1])
  const signal=new AbortController().signal
  for(let i=0;i<8;i++) await assert.rejects(deck(i,signal),/combinación válida/)
})

test('cada modalidad tiene diez rondas, el mixto incluye las ocho categorías sin repeticiones seguidas',()=>{
  assert.equal(modeIds.length,9)
  assert.equal(new Set(modeIds.map(duelScoreId)).size,9)
  for(const mode of modeIds.slice(1)) assert.deepEqual(duelPlan(mode),Array(10).fill(mode))
  for(let i=0;i<50;i++){
    const plan=duelPlan('mixto')
    assert.equal(plan.length,10)
    assert.deepEqual(new Set(plan),new Set(modeIds.slice(1)))
    assert.ok(plan.every((category,j)=>category!==plan[j-1]))
  }
})

test('estreno usa la fecha completa, incluso antes de 1970, y descarta fechas inválidas',()=>{
  const a={title:'A',release_date:'1940-11-29'},b={title:'B',release_date:'1940-11-28'}
  assert.equal(duel([a,b],'estreno').answer,b)
  assert.equal(duel([b,a],'estreno').answer,b)
  assert.equal(duel([a,{...b,release_date:'1940-02-31'}],'estreno'),null)
  assert.equal(duel([a,{...b,release_date:a.release_date}],'estreno'),null)
  assert.match(figure(b,'estreno'),/28.*1940/)
})

test('rentabilidad compara el múltiplo del presupuesto, valida los dos importes y evita empates visibles',()=>{
  const a={title:'A',budget:2000,revenue:4000},b={title:'B',budget:100,revenue:300}
  assert.equal(duel([a,b],'taquilla').answer,a)
  assert.equal(duel([a,b],'rentabilidad').answer,b)
  assert.equal(figure(b,'rentabilidad'),'3,00 ×')
  for(const bad of [{budget:0},{revenue:0},{revenue:undefined},{budget:1000,revenue:2001}]){
    assert.equal(duel([a,{...b,...bad}],'rentabilidad'),null)
  }
})

test('reparto solo cuenta una vez a cada intérprete acreditado y pide los créditos',async()=>{
  const results=[1,2].map(id=>({id,title:'Título '+id,release_date:'2000-01-03',poster_path:'/cartel'}))
  const load=createDeck('taquilla',async path=>{
    if(path.startsWith('discover')) return {results}
    assert.match(path,/append_to_response=credits/)
    const first=path.startsWith('movie/1?')
    const cast=(first?[1,1,1]:[1,2]).map(actor)
    return {...results[first?0:1],credits:{cast}}
  },'reparto')
  const {answer}=await load(0,new AbortController().signal)
  assert.equal(answer.id,2)
  assert.equal(figure(answer,'reparto'),'2 intérpretes')
})

test('la migración mantiene los máximos por jugador y juego y aísla los permisos de escritura',async t=>{
  const db=await PGlite.create()
  t.after(()=>db.close())
  const me='00000000-0000-0000-0000-000000000001',other='00000000-0000-0000-0000-000000000002'
  const sql=await readFile('supabase/migrations/20270102010824_cinema_game_scores.sql','utf8')
  await db.exec(prerequisites+sql)
  const login=(id,anonymous=false)=>db.exec(`reset role; set app.viewer='${id}'; set app.jwt='{"is_anonymous":${anonymous}}'; set role ${id?'authenticated':'anon'}`)
  const save=(id,game,score)=>db.query('insert into public.cinema_game_scores values ($1,$2,$3) on conflict (user_id,game) do update set score=excluded.score returning score',[id,game,score])
  await db.exec(`insert into public.profiles(id) values ('${me}'),('${other}')`)
  await login('')
  await assert.rejects(save(me,'taquilla',100))
  await login(me,true)
  await assert.rejects(save(me,'taquilla',100))
  await login(me)
  await assert.rejects(save(other,'reparto',100))
  await assert.rejects(save(me,'infiltrado',401))
  await assert.rejects(save(me,'desconocido',1))
  await assert.rejects(save(me,'direccion',0))
  await save(me,'taquilla',225)
  const update=await readFile('supabase/migrations/20270102010838_duel_modes.sql','utf8')
  await db.exec('reset role;'+update)
  await login(me)
  await assert.rejects(save(me,'duelo-invalido',1))
  for (const mode of modeIds.slice(1)) {
    const field=duelScoreId(mode)
    await assert.rejects(save(me,field,2126))
    assert.equal((await save(me,field,100)).rows[0].score,100)
  }
  assert.equal((await save(me,'taquilla',100)).rows[0].score,225)
  assert.equal((await save(me,'taquilla',2125)).rows[0].score,2125)
  await assert.rejects(db.exec("update public.cinema_game_scores set game='reparto'"))
  await assert.rejects(db.exec('delete from public.cinema_game_scores'))
  await save(me,'reparto',1000)
  await login(other)
  assert.equal((await db.query('update public.cinema_game_scores set score=3000 returning *')).rows.length,0)
  await save(other,'reparto',500)
  await login('')
  assert.deepEqual((await db.query('select score from public.cinema_game_scores where score>100 order by score')).rows.map(r=>r.score),[500,1000,2125])
  await db.exec(`reset role; delete from public.profiles where id='${me}'`)
  assert.equal((await db.query('select * from public.cinema_game_scores')).rows.length,1)
})

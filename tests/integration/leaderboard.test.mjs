import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { scoresDev } from '../../server/scoresDev.mjs'
import { resultRankingUrl } from '../../src/games/rankingLinks.js'
import { modeIds,duelScoreId } from '../../src/games/duel.js'
import { challengeIds } from '../../src/games/challenges.js'
import { scoreFields } from '../../src/games/gameCatalog.js'

test('cada resultado lleva a su clasificación con la modalidad o nivel de la partida',()=>{
  for(const mode of modeIds) assert.equal(resultRankingUrl(duelScoreId(mode)),'/leaderboard?juego=taquilla&modo='+mode)
  for(const game of challengeIds.filter(id=>id!=='taquilla')) assert.equal(resultRankingUrl(game),'/leaderboard?juego='+game)
  for(const field of scoreFields){
    const [game,level] = field.split('_')
    const suffix = ['sopa','match'].includes(game)?'&nivel='+level:''
    assert.equal(resultRankingUrl(field),'/leaderboard?juego='+game+suffix)
  }
})

test('dos jugadores comparten clasificación local, mantienen sus récords y no escriben en Supabase',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'hal-scores-'))
  const ana='00000000-0000-0000-0000-000000000001'
  const luis='00000000-0000-0000-0000-000000000002'
  const calls=[]
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    calls.push([url.hostname,url.pathname,options.method || 'GET'])
    const token=options.headers.authorization
    const id=token==='Bearer Ana'?ana:luis
    if(url.pathname==='/auth/v1/user') return Response.json({id,is_anonymous:token==='Bearer guest'})
    return Response.json([{id,role:'user',username:'Perfil'}])
  })
  let handler
  const start=()=>{
    const plugin=scoresDev({VITE_SUPABASE_URL:'https://test.invalid',VITE_SUPABASE_ANON_KEY:'test'},dir)
    plugin.configureServer({middlewares:{use(path,fn) {
      assert.equal(path,'/api/local-scores')
      handler=fn
    }}})
    return plugin
  }
  let plugin=start()
  t.after(async()=>{
    await plugin.closeBundle()
    await rm(dir,{recursive:true,force:true})
  })

  async function request(user,game,score) {
    const req=Readable.from([JSON.stringify({action:score===undefined?'load':'save',game,score,user_id:luis})])
    req.method='POST'
    req.socket={remoteAddress:'127.0.0.1'}
    req.headers={host:'localhost:5173',origin:'http://localhost:5173',authorization:user?'Bearer '+user:undefined,'content-type':'application/json'}
    const res={setHeader(){},end(body){this.data=JSON.parse(body)}}
    await handler(req,res)
    return res
  }
  assert.equal((await request(null,'reparto',200)).statusCode,401)
  assert.equal((await request('guest','reparto',200)).statusCode,401)
  assert.equal((await request('Ana','reparto',6000)).statusCode,400)
  assert.equal((await request('Ana','reparto',2500)).data.score,2500)
  assert.equal((await request('Luis','reparto',3100)).data.score,3100)
  assert.equal((await request('Ana','reparto',1500)).data.score,2500)
  assert.equal((await request('Ana','duelo-reparto',500)).data.score,500)
  assert.deepEqual((await request('Luis')).data,[{game:'reparto',score:3100}])
  await plugin.closeBundle()
  plugin=start()
  assert.deepEqual((await request(null,'reparto')).data,[{user_id:luis,score:3100},{user_id:ana,score:2500}])
  assert.deepEqual((await request(null,'duelo-reparto')).data,[{user_id:ana,score:500}])
  assert.deepEqual((await request(null,'taquilla')).data,[])
  assert.ok(calls.every(([host,path,method])=>host==='test.invalid' && ['/auth/v1/user','/rest/v1/profiles'].includes(path) && method==='GET'))
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { openDebates, runDebate } from '../../server/debateDatabase.mjs'
import { debateDev } from '../../server/debateDev.mjs'
import { admin, ana } from './debate-schema.mjs'

test('Debates · PostgreSQL local conserva las cinco tablas tras reiniciar y aísla los permisos',async t => {
  const dir = await mkdtemp(join(tmpdir(),'hal-debates-'))
  let db = await openDebates(dir)
  t.after(async () => {
    await db.close()
    await rm(dir,{recursive:true,force:true})
  })
  const manager = {id:admin,role:'admin',username:'Admin',avatar_url:null}
  const member = {id:ana,role:'user',username:'Ana',avatar_url:null}
  const movie = {name:'Interstellar',image_path:'/film.jpg',tags:[878],tmdb_id:157336}
  const filters = {candidate_type:'movie',candidate_filter:[878,18]}
  const draft = {title:'¿Qué película?',topic:'Cine',description:'',header_images:[null,movie,null],...filters}
  const create = profile => runDebate(db,profile,{action:'create',data:{...draft,role:'admin',created_by:admin}})
  const denied = {code:'42501'}
  await assert.rejects(create(null),denied)
  await assert.rejects(create(member),denied)
  const {id} = await create(manager)
  const call = (profile,action='load',data) => runDebate(db,profile,{action,id,data})
  await call(member,'propose',{...movie,...filters})
  const [candidate] = (await call(null)).candidates
  await call(member,'vote',candidate)
  await call(member,'comment',{body:'Mi favorita',candidate_id:candidate.id})
  const [comment] = (await call(manager)).comments
  await call(manager,'like',comment)
  await call(manager,'close',{comments_locked:true})
  await assert.rejects(call(member,'deleteDebate'),denied)
  await db.close()
  db = await openDebates(dir)
  const {current,candidates,comments,participants} = await call(member)
  assert.deepEqual(current.header_images,draft.header_images)
  assert.deepEqual(current.candidate_filter,filters.candidate_filter)
  assert.equal(current.created_by,admin)
  assert.equal(current.comments_locked,true)
  assert.equal(participants,1)
  assert.equal(candidates[0].voted,true)
  assert.equal(comments[0].username,'Ana')
  assert.equal(comments[0].likes,1)
  assert.equal(comments[0].liked,false)
  assert.equal((await call(null)).candidates[0].voted,false)
  assert.equal((await call(manager)).comments[0].liked,true)
  await assert.rejects(call(member,'reopen',{closedAt:current.closed_at}),denied)
  await assert.rejects(call(manager,'reopen',{closedAt:'2020-01-01'}),denied)
  await call(manager,'reopen',{closedAt:current.closed_at})
  await call(manager,'updateDebate',{title:'Nuevo título',topic:'Cine',description:'',header_images:[]})
  await call(member,'edit',{id:comment.id,body:'Nueva opinión'})
  await call(manager,'like',{id:comment.id,liked:true})
  await call(member,'vote',candidates[0])
  const after = await call(null)
  assert.equal(after.current.title,'Nuevo título')
  assert.deepEqual(after.current.candidate_filter,filters.candidate_filter)
  assert.equal(after.comments[0].body,'Nueva opinión')
  assert.equal(after.comments[0].likes,0)
  assert.equal(after.participants,0)
  await call(manager,'deleteDebate')
  assert.deepEqual(await call(null),{debates:[]})
})

test('Debates · la API local solo usa la identidad verificada y nunca escribe en Supabase',async t => {
  const dir = await mkdtemp(join(tmpdir(),'hal-api-'))
  const plugin = debateDev({VITE_SUPABASE_URL:'https://test.invalid',VITE_SUPABASE_ANON_KEY:'test'},dir)
  let handler
  plugin.configureServer({middlewares:{use(path,fn) {
    assert.equal(path,'/api/local-debates')
    handler = fn
  }}})
  t.after(async () => {
    await plugin.closeBundle()
    await rm(dir,{recursive:true,force:true})
  })
  const calls = []
  t.mock.method(globalThis,'fetch',async (url,options) => {
    calls.push([url.hostname,url.pathname,options.method || 'GET'])
    const token = options.headers.authorization
    const id = token === 'Bearer manager' ? admin : ana
    if (url.pathname === '/auth/v1/user') {
      if (token === 'Bearer expired') return new Response(null,{status:401})
      return Response.json({id,is_anonymous:token === 'Bearer guest'})
    }
    return Response.json([{id,role:id === admin ? 'admin':'user',username:'Perfil',avatar_url:null}])
  })
  const draft = {title:'¿Otra?',topic:'Cine',description:'',candidate_type:'movie',candidate_filter:[],header_images:[]}
  async function request(authorization,origin='http://localhost:5173',action='create') {
    const req = Readable.from([JSON.stringify({action,data:draft,profile:{id:admin,role:'admin'}})])
    req.method='POST'
    req.socket={remoteAddress:'127.0.0.1'}
    req.headers={host:'localhost:5173',origin,authorization,'content-type':'application/json'}
    const res = {setHeader(){},end(body){this.data=JSON.parse(body)}}
    await handler(req,res)
    return res
  }
  assert.equal((await request('Bearer manager','http://localhost:9000')).statusCode,403)
  assert.equal((await request()).statusCode,401)
  assert.equal(calls.length,0)
  assert.equal((await request('Bearer expired')).statusCode,401)
  assert.equal((await request('Bearer guest')).statusCode,401)
  assert.equal((await request('Bearer member')).statusCode,403)
  assert.equal((await request('Bearer manager')).statusCode,200)
  const {debates} = (await request(undefined,undefined,'load')).data
  assert.equal(debates.length,1)
  assert.equal(debates[0].created_by,admin)
  assert.ok(calls.every(([host,path,method]) => host === 'test.invalid' && method === 'GET'
    && ['/auth/v1/user','/rest/v1/profiles'].includes(path)))
})

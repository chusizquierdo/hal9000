import { existingCandidate, similarNames } from '../../src/services/debateNames.js'
import { catalogEntry, filmStrip, filters, matchesFilter } from '../../src/services/debateCatalog.js'
import { topicTags } from '../../src/services/debateTopics.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { migration, admin, ana, sol, setup } from './debate-schema.mjs'
import { PGlite } from '@electric-sql/pglite'

test('Debates · diferencias de escritura y posibles homónimos', () => {
  const people = [{name:'Penélope Cruz',tmdb_id:7},{name:'Pedro Almodóvar'}]
  assert.equal(existingCandidate(people,{name:' Penelope   CRUZ '}),people[0])
  assert.equal(existingCandidate(people,{name:'Otro nombre',tmdb_id:7}),people[0])
  assert.equal(existingCandidate(people,{name:'Pedro Almodobar'}),undefined)
  assert.deepEqual(similarNames(people,'Pedro Almodobar'),[people[1]])
  assert.deepEqual(similarNames(people,'Cruz'),[people[0]])
})

test('Debates · títulos manuales, series y versiones de distintas fechas', () => {
  const original = {name:'Dune (1984)',tmdb_id:841}
  const remake = {name:'Dune (2021)',tmdb_id:438631}
  const manual = {name:' dune '}
  assert.equal(existingCandidate([original],remake,'movie'),undefined)
  assert.equal(existingCandidate([original],manual,'movie'),original)
  assert.equal(existingCandidate([manual],remake,'movie'),manual)
  assert.equal(existingCandidate([original],{name:'Dune (2021)'},'movie'),undefined)
  assert.ok(existingCandidate([{name:'Dark (2017)'}],{name:'Dark'},'tv'))
})

test('Debates · fotos fijas, huecos automáticos y filtros de TMDB', () => {
  const a = catalogEntry('movie',{id:1,title:'Uno',genre_ids:[18,878],poster_path:'/a.jpg'})
  const b = catalogEntry('movie',{id:2,title:'Dos',genre_ids:[28],poster_path:'/b.jpg'})
  const c = catalogEntry('movie',{id:3,title:'Tres',genre_ids:[53],poster_path:'/c.jpg'})
  assert.deepEqual(filmStrip([null,b,null],[b,a,c]),[a,b,c])
  assert.deepEqual(filmStrip([null,b,null],[c,b,a]),[c,b,a])
  assert.deepEqual(filmStrip([c,b,a],[]),[c,b,a])
  assert.equal(matchesFilter(a,[878]),true)
  assert.equal(matchesFilter(b,[878]),false)
  for (const entry of [a,b,c]) {
    assert.equal(matchesFilter(entry,[]),true)
    assert.equal(matchesFilter(entry,[28,878]),entry !== c)
  }
  for (const gender of [0,1,2,3]) {
    const person = catalogEntry('person',{id:1,name:'Test',gender})
    assert.equal(matchesFilter(person,[]),true)
    assert.equal(matchesFilter(person,[1]),gender===1)
    assert.equal(matchesFilter(person,[2]),gender===2)
    assert.equal(matchesFilter(person,[1,2]),gender===1 || gender===2)
  }
})

test('Debates · temas de cine y series sin confundir palabras clave y géneros', () => {
  for (const type of ['movie','tv']) {
    const choices = filters[type]
    assert.equal(new Set(choices.map(c=>c.id)).size,choices.length)
    assert.equal(new Set(choices.map(c=>c.label)).size,choices.length)
    const heroes = choices.find(c=>c.label==='Superhéroes').id
    assert.ok(heroes < 0)
    assert.ok(topicTags(type,[9715]).includes(heroes))
    assert.ok(topicTags(type,[155030]).includes(heroes))
    assert.ok(!topicTags(type,[9717]).includes(heroes))
    assert.ok(topicTags(type,[9717]).includes(choices.find(c=>c.label==='Basadas en cómics').id))
  }
})

test('Debates · guardar imágenes y filtros en un debate sin propuestas', async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(setup + 'begin;' + migration + 'commit;')
  const rows = async (sql,...args) => (await db.query(sql,args)).rows
  await db.exec(`set app.viewer='${admin}'; set app.jwt='{}'; set role authenticated`)
  const [debate] = await rows("insert into debates(title,topic) values ('Favorita','Cine') returning id")
  const setCatalog = (type,id) => rows('update debates set candidate_type=$2,candidate_filter=$3 where id=$1',debate.id,type,id)
  for (const [type,options] of Object.entries(filters)) {
    await setCatalog(type,options.map(option=>option.id))
    for (const {id,label} of options) {
      assert.ok(label)
      await setCatalog(type,[id])
    }
  }
  await assert.rejects(()=>setCatalog('person',[1,28]),{code:'23514'})
  await assert.rejects(()=>setCatalog('tv',[-999999]),{code:'23514'})
  await setCatalog('person',[1,2])
  await setCatalog('movie',[28,878])
  const update = images => rows('update debates set header_images=$1::jsonb where id=$2 returning header_images',JSON.stringify(images),debate.id)
  const photo = {name:'Dune',tmdb_id:438631,image_path:'/dune.jpg',tags:[878,12]}
  assert.deepEqual((await update([photo,null,null]))[0].header_images,[photo,null,null])
  await update([photo,{...photo,tags:[28]},null])
  await assert.rejects(()=>update([photo,null,null,null]),{code:'23514'})
  await assert.rejects(()=>update([null,{...photo,tags:[12]},null]),{code:'23514'})
  await assert.rejects(()=>update([{...photo,image_path:'https://test.invalid/poster.jpg'},null,null]),{code:'23514'})
  const add = (filter,tmdb) => rows("insert into debate_candidates(debate_id,candidate_type,candidate_filter,name,tmdb_id) values ($1,'movie',$2,'Dune',$3)",debate.id,filter,tmdb)
  await assert.rejects(()=>add([28,878],null),{code:'23514'})
  await assert.rejects(()=>add([],438631),{code:'23503'})
  await add([28,878],438631)
  await update([])
  await assert.rejects(()=>setCatalog('movie',[]),{code:'23503'})
})

test('Debates · permisos, identidad, integridad, hilos e histórico', async t => {
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec(setup + 'begin;' + migration + 'commit;')
  const rows = async (sql,...args) => (await db.query(sql,args)).rows
  const login = async (id='', anonymous=false) => {
    await db.exec(`reset role; set app.viewer='${id}'; set app.jwt='{"is_anonymous":${anonymous}}'; set role ${id?'authenticated':'anon'}`)
  }
  const create = async () => (await rows("insert into debates(title,topic) values ('¿Quién?','Dirección') returning id"))[0].id
  const denied = action => assert.rejects(action,{code:'42501'})
  await login()
  await denied(create)
  await login(ana)
  await denied(create)
  await login(admin)
  const d = await create(), e = await create()
  assert.equal((await rows('select candidate_type from debates where id=$1',d))[0].candidate_type,'person')
  const changeType = type => rows('update debates set candidate_type=$2 where id=$1 returning candidate_type',d,type)
  const destroy = () => rows('delete from debates where id=$1 returning id',d)
  const rename = () => rows("update debates set title='Nueva pregunta',topic='Cine',description='Prueba' where id=$1 returning title,closed_at",d)
  assert.deepEqual(await changeType('movie'),[{candidate_type:'movie'}])
  await assert.rejects(()=>rows("insert into debate_candidates(debate_id,name,candidate_type) values ($1,'Antigua','person')",d),{code:'23503'})
  await changeType('person')
  await denied(()=>rows("update debates set created_by=$1 where id=$2",sol,d))
  const typed = type => rows("insert into debates(title,topic,candidate_type) values ('¿Cuál?','Drama',$1) returning candidate_type",type)
  await assert.rejects(()=>typed('multi'),{code:'23514'})
  const add = async (name,id=null,debate=d) => (await rows('insert into debate_candidates(debate_id,name,tmdb_id) values ($1,$2,$3) returning id',debate,name,id))[0].id
  const vote = id => rows('insert into debate_votes(debate_id,candidate_id) values ($1,$2)',d,id)
  const remove = id => rows('delete from debate_votes where candidate_id=$1 returning candidate_id',id)
  const post = async (body,candidate=null,parent=null,debate=d) => (await rows('insert into debate_comments(debate_id,body,candidate_id,parent_id) values ($1,$2,$3,$4) returning id',debate,body,candidate,parent))[0].id
  const edit = (id,body) => rows('update debate_comments set body=$2 where id=$1 returning body',id,body)
  const like = id => rows('insert into debate_comment_likes(comment_id) values ($1)',id)
  const close = (id,lock) => rows('update debates set comments_locked=$2 where id=$1 returning closed_at',id,lock)
  const reopen = (id,stamp) => rows('update debates set closed_at=null where id=$1 and closed_at=$2 returning closed_at,comments_locked',id,stamp)
  const results = async () => (await rows('select debate_results($1) as data',d))[0].data
  await login()
  assert.equal((await rows('select * from debates')).length,2)
  await login(admin)
  for (const type of ['movie','tv']) assert.equal((await typed(type))[0].candidate_type,type)
  await login()
  await denied(()=>add('Test'))
  await denied(()=>post('Test'))
  await login(ana,true)
  await denied(()=>add('Test'))
  await login(ana)
  assert.deepEqual(await close(d,true),[])
  assert.deepEqual(await rename(),[])
  assert.deepEqual(await destroy(),[])
  const a = await add('Pedro Almodóvar',1)
  await assert.rejects(()=>add('  PÉDRO   almodovar '),{code:'23505'})
  await assert.rejects(()=>add('Otro',1),{code:'23505'})
  await assert.rejects(()=>add('Pedro\u00a0Almodóvar'),{code:'23505'})
  const b = await add('Pedro Almodovar Jr.')
  const c = await add('Pedro Almodóvar',1,e)
  await assert.rejects(()=>vote(c),{code:'23503'})
  await denied(()=>rows('insert into debate_votes(debate_id,candidate_id,user_id) values ($1,$2,$3)',d,b,sol))
  await vote(b)
  await vote(a)
  await assert.rejects(()=>vote(a),{code:'23505'})
  assert.equal((await results()).participants,1)
  const expectedOrder = await rows('select id from debate_candidates where debate_id=$1 order by created_at,id',d)
  assert.deepEqual((await results()).candidates.map(x=>x.id),expectedOrder.map(x=>x.id))
  await remove(a)
  assert.equal((await results()).candidates[0].id,b)
  await vote(a)
  const root = await post('Mi favorito',b)
  await edit(root,'Mi favorita')
  const general = await post('General')
  await assert.rejects(()=>post('Cruce',null,root,e),{code:'23503'})
  await assert.rejects(()=>post('Cruce',a,root),{code:'23503'})
  await assert.rejects(()=>post('Cruce',c),{code:'23503'})
  await login(sol)
  assert.deepEqual(await remove(b),[])
  assert.deepEqual(await edit(root,'Cambio'),[])
  assert.deepEqual(await edit(root,null),[])
  await vote(b)
  await like(root)
  await assert.rejects(()=>like(root),{code:'23505'})
  await rows('delete from debate_comment_likes where comment_id=$1',root)
  assert.equal((await results()).comments.find(c=>c.id === root).likes,0)
  await like(root)
  const reply=await post('También',b,root)
  await login()
  await denied(()=>vote(a))
  await denied(()=>like(root))
  await denied(()=>rows('select * from debate_votes'))
  const snapshot = await results()
  assert.equal(snapshot.participants,2)
  assert.deepEqual(snapshot.candidates.map(x=>[x.votes,x.voted]),[[2,false],[1,false]])
  assert.equal(snapshot.comments.find(c=>c.id === root).username,'Ana')
  assert.equal(snapshot.comments.find(c=>c.id === root).likes,1)
  assert.ok(snapshot.comments.find(c=>c.id === root).edited_at)
  await login(ana)
  await edit(root,null)
  await denied(()=>edit(root,'Resucitar'))
  assert.equal((await results()).comments.find(c=>c.id === root).body,null)
  assert.equal((await results()).comments.find(c=>c.id === reply).parent_id,root)
  await login(admin)
  await denied(()=>edit(reply,'Suplantar'))
  await edit(reply,null)
  const stamp = async id => (await rows('select closed_at::text as stamp from debates where id=$1',id))[0].stamp
  await assert.rejects(()=>changeType('movie'),{code:'23503'})
  assert.deepEqual(await rename(),[{title:'Nueva pregunta',closed_at:null}])
  await close(d,true)
  assert.ok((await rename())[0].closed_at)
  const firstClose = await stamp(d)
  assert.ok(firstClose)
  await denied(()=>close(d,false))
  await close(e,false)
  await login(sol)
  await denied(()=>post('No'))
  await denied(()=>post('Respuesta',null,general))
  await post('Sí',null,null,e)
  await denied(()=>vote(a))
  await denied(()=>remove(b))
  await denied(()=>add('Otro'))
  assert.deepEqual(await reopen(d,firstClose),[])
  const before = await results()
  await login(admin)
  for (const id of [d,e]) {
    assert.deepEqual(await reopen(id,await stamp(id)),[{closed_at:null,comments_locked:false}])
  }
  await login(sol)
  assert.deepEqual(await results(),before)
  await post('Tras la reapertura')
  const extra = await add('Nuevo')
  await vote(extra)
  await remove(extra)
  await login(admin)
  await close(d,false)
  assert.deepEqual(await reopen(d,firstClose),[])
  await denied(()=>vote(a))
  await db.exec(`reset role; delete from profiles where id='${ana}'`)
  assert.deepEqual((await results()).candidates.map(x=>x.votes),[2,1,0])
  assert.equal((await results()).participants,2)
  await login(admin,true)
  assert.deepEqual(await destroy(),[])
  await login(admin)
  assert.deepEqual(await destroy(),[{id:d}])
  await db.exec('reset role')
  for (const table of ['debate_candidates','debate_comments','debate_votes']) {
    assert.deepEqual(await rows('select debate_id from '+table+' where debate_id=$1',d),[])
  }
  assert.deepEqual(await rows('select * from debate_comment_likes where comment_id=$1',root),[])
  assert.equal((await rows('select id from debate_candidates where debate_id=$1',e))[0].id,c)
  assert.equal((await rows('select body from debate_comments where debate_id=$1',e))[0].body,'Sí')
})

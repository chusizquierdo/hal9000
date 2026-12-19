import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {handleCatalog} from '../../supabase/functions/catalog/handler.mjs'
import {ensureCatalogItem} from '../../src/services/catalogMediaFields.js'
import {avatarExtension,purgeDrafts} from '../../src/services/privacy.js'
import {normalizeArticle,feeds,fetchArticles} from '../../src/services/news.js'
import {limited} from '../../server/limit.js'

test('migration protects profile activity, catalog and avatar ownership',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  const a='00000000-0000-0000-0000-000000000001', b='00000000-0000-0000-0000-000000000002'
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create function auth.uid() returns uuid language sql as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
    create function public.handle_new_user() returns trigger language plpgsql as $$begin return new; end$$;
    create function public.handle_delete_user() returns trigger language plpgsql as $$begin return old; end$$;
    create table profiles(id uuid, username text, avatar_url text, role text, dismissed_reviews text[],
      quiz_score integer,pixel_score integer,timeline_score integer,wordle_score integer,
      sopa_easy_time integer,sopa_normal_time integer,sopa_hard_time integer,
      match_easy_score integer,match_normal_score integer,match_hard_score integer);
    insert into profiles(id,username,role) values ('${a}','A','user'),('${b}','B','admin');
    create table reviews(user_id uuid); insert into reviews values ('${a}');
    create table media_items(id integer); insert into media_items values (1);
    create table storage.buckets(id text,file_size_limit bigint,allowed_mime_types text[]);
    insert into storage.buckets(id) values ('avatars');
    create table storage.objects(bucket_id text,owner_id text,name text);
    insert into storage.objects values ('avatars','${b}','${b}/avatar.png');
    grant usage on schema storage,auth to anon,authenticated;
    grant select on profiles to anon,authenticated;
    grant select,insert,update on storage.objects,media_items to authenticated;
    alter table storage.objects enable row level security;
    create policy original on profiles for select using(true);
    create policy original on media_items for all using(true);
    create policy original on storage.objects for all using(true);
    begin;
    ${readFileSync('supabase/migrations/20261219193000_harden_shared_data.sql','utf8')}
    commit;
  `)
  const rows=async sql=>(await db.query(sql)).rows
  assert.equal((await rows('select * from storage.buckets'))[0].file_size_limit,2097152)
  await db.exec('update profiles set quiz_score=20, match_easy_score=775, pixel_score=2400')
  await assert.rejects(db.exec('update profiles set quiz_score=21'),{code:'23514'})
  await assert.rejects(db.exec('update profiles set pixel_score=4801'),{code:'23514'})
  await db.exec('set role anon')
  assert.deepEqual(await rows('select * from profiles'),[])
  const directory=await rows('select * from hal_public_profiles order by username')
  assert.equal(directory.length,2)
  assert.equal(directory[0].review_count,1)
  assert.ok(!('role' in directory[0]) && !('dismissed_reviews' in directory[0]))
  await db.exec(`reset role; set role authenticated; set request.jwt.claim.sub='${a}'`)
  assert.deepEqual(await rows('select username from profiles'),[{username:'A'}])
  await assert.rejects(db.exec('update media_items set id=2'),{code:'42501'})
  await assert.rejects(db.exec('insert into media_items values (3)'),{code:'42501'})
  assert.deepEqual(await rows("update storage.objects set name='x' returning name"),[])
  await assert.rejects(db.exec(`insert into storage.objects values ('avatars','${a}','${b}/avatar.png')`),{code:'42501'})
  await db.exec(`insert into storage.objects values ('avatars','${a}','${a}/avatar.png')`)
  assert.equal((await rows('update storage.objects set name=name returning name')).length,1)
  await assert.rejects(db.exec(`update storage.objects set owner_id='${b}'`),{code:'42501'})
  await db.exec(`set request.jwt.claim.sub='${b}'`)
  assert.equal((await rows('select * from profiles')).length,2)
})

test('verified catalog uses TMDB fields only, never forwards user token to TMDB',async()=>{
  const env={get:name=>name==='SUPABASE_URL'?'https://db.invalid':name==='TMDB_API_KEY'?undefined:'server'}
  const body={id:'42',type:'movie',title:'ignored'}
  const request=(token,params=body)=>new Request('https://local.invalid',{method:'POST',headers:{authorization:token},body:JSON.stringify(params)})
  assert.equal((await handleCatalog(request(''),env)).status,401)
  assert.equal((await handleCatalog(request('Bearer user',{...body,type:'no'}),env)).status,400)
  const calls=[]
  const result=await handleCatalog(request('Bearer user'),env,async(url,options)=>{
    calls.push({url,options})
    return Response.json([{id:'user'},[],{id:42,title:'Verified'},[{id:1}]][calls.length-1])
  })
  assert.equal(result.status,201)
  assert.equal(calls[2].url,'https://hal9000movies.vercel.app/api/tmdb?language=es-ES&path=movie/42')
  assert.equal(calls[2].options.headers,undefined)
  assert.equal(JSON.parse(calls[3].options.body).title,'Verified')
  assert.deepEqual(await result.json(),{id:1})
})

test('client delegates a restricted insert with only id and type',async()=>{
  const client={from:()=>client,select:()=>client,eq:()=>client,maybeSingle:()=>({data:null}),
    insert:()=>client,single:()=>({error:{code:'42501'}}),functions:{invoke:(name,options)=>[name,options]}}
  assert.deepEqual(await ensureCatalogItem(client,{api_id:'42',media_type:'tv',title:'test'}),
    ['catalog',{body:{id:'42',type:'tv'}}])
})

test('draft expiry and logout are scoped, avatar content is checked',async()=>{
  const storage={getItem(k){return this[k]},setItem(k,v){this[k]=v},removeItem(k){delete this[k]}}
  const prefix='hal9000.draft.'
  storage[prefix+'a.1']='{}'
  storage[prefix+'b.1']='{}'
  storage[prefix+'b.2']='{"savedAt":0}'
  purgeDrafts(storage,'a')
  assert.deepEqual(Object.keys(storage).filter(k=>k.startsWith(prefix)),[prefix+'b.1'])
  await assert.rejects(avatarExtension(new Blob(['no'],{type:'image/png'})))
  assert.equal(await avatarExtension(new Blob([new Uint8Array([255,216,255])],{type:'image/jpeg'})),'jpg')
})

test('news rejects unsafe links and tolerates failure of a source',async t=>{
  for (const link of ['javascript:void(0)','https://espinof.com.invalid/','https://user@espinof.com/'])
    assert.equal(normalizeArticle({title:'test',link},feeds[0]),null)
  const item={title:'<b>Title</b>',link:'https://espinof.com/a'}
  t.mock.method(globalThis,'fetch',async url=>url.includes('espinof') ?
    Response.json({status:'ok',items:[item,item]}) : new Response(null,{status:503}))
  const result=await fetchArticles(new AbortController().signal)
  assert.equal(result.articles.length,1)
  assert.equal(result.articles[0].title,'Title')
  assert.equal(result.unavailable.length,feeds.length-1)
})

test('requests limited independently by address and minute',()=>{
  let now=0
  const handler=limited(()=>200,1,false,()=>now)
  const response={setHeader(){},end(){return this.statusCode}}
  const run=remoteAddress=>handler({socket:{remoteAddress}},response)
  assert.equal(run('a'),200)
  assert.equal(run('a'),429)
  assert.equal(run('b'),200)
  now+=60000
  assert.equal(run('a'),200)
})

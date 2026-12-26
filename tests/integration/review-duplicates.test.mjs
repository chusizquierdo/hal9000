import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PGlite} from '@electric-sql/pglite'
import {insertReviewOnce} from '../../src/services/reviewWrites.js'

const migration=readFileSync('supabase/migrations/20261226162012_prevent_duplicate_reviews.sql','utf8')
async function fixture(t) {
  const db=new PGlite()
  t.after(()=>db.close())
  await db.exec(`
    create role anon; create role authenticated;
    create table reviews(id uuid primary key default gen_random_uuid(),user_id uuid not null,media_id text not null,
      rating numeric,comment text,created_at timestamptz,is_spoiler boolean);
    create table review_likes(id uuid primary key default gen_random_uuid(),review_id uuid references reviews(id) on delete cascade,user_id uuid,created_at timestamptz);
    insert into reviews(user_id,media_id,rating,comment,created_at,is_spoiler) values
      ('00000000-0000-0000-0000-000000000001','1',9,'same','2026-01-01',false),
      ('00000000-0000-0000-0000-000000000001','1',9,'same','2026-01-02',false),
      ('00000000-0000-0000-0000-000000000002','1',8,'other user','2026-01-01',false),
      ('00000000-0000-0000-0000-000000000001','2',7,'other title','2026-01-01',false);
    insert into review_likes(review_id,user_id) select id,'00000000-0000-0000-0000-000000000002'
      from reviews where comment='same' and created_at='2026-01-01';
  `)
  return db
}
test('migration keeps the first copy and likes, archives only duplicate, enforces one review per user/title',async t=>{
  const db=await fixture(t)
  const old=(await db.query("select id from reviews where comment='same' and created_at='2026-01-01'")).rows[0].id
  await db.exec('begin;'+migration+'commit;')
  const rows=(await db.query('select * from reviews')).rows
  assert.equal(rows.length,3)
  assert.equal(rows.find(r=>r.comment==='same').id,old)
  assert.equal((await db.query('select * from review_likes')).rows[0].review_id,old)
  assert.equal((await db.query('select * from hal_private.review_duplicate_backup_20261226')).rows.length,1)
  await assert.rejects(db.exec("insert into reviews(user_id,media_id,rating,comment) values ('00000000-0000-0000-0000-000000000001','1',9,'duplicate')"),{code:'23505'})
  await db.exec("insert into reviews(user_id,media_id,rating,comment) values ('00000000-0000-0000-0000-000000000002','2',9,'different title')")
  await db.exec(`update reviews set rating=8,comment='updated' where id='${old}'`)
  assert.equal((await db.query(`select comment from reviews where id='${old}'`)).rows[0].comment,'updated')
})
test('migration refuses divergent duplicate reviews and leaves originals untouched',async t=>{
  const db=await fixture(t)
  await db.exec("update reviews set comment='different' where created_at='2026-01-02'")
  await assert.rejects(db.exec('begin;'+migration+'commit;'),/Different review texts/)
  await db.exec('rollback')
  assert.equal((await db.query('select count(*)::int as n from reviews')).rows[0].n,4)
})
test('migration aborts rather than delete likes from a redundant row',async t=>{
  const db=await fixture(t)
  await db.exec("insert into review_likes(review_id) select id from reviews where created_at='2026-01-02'")
  await assert.rejects(db.exec('begin;'+migration+'commit;'),/Duplicate reviews with likes/)
  await db.exec('rollback')
  assert.equal((await db.query('select count(*)::int as n from review_likes')).rows[0].n,2)
})
test('simultaneous duplicate insert result is treated as success only for identical content',async()=>{
  const payload={user_id:'u',media_id:'m',comment:'same',rating:9};
  const calls=[]
  let existing={comment:'same',rating:'9'}
  const client={from(table){calls.push(table);return client},insert(data){calls.push(data);return {error:{code:'23505'}}},select(){return client},eq(k,v){calls.push([k,v]);return client},maybeSingle(){return {data:existing}}}
  assert.equal((await insertReviewOnce(client,payload)).error,null)
  assert.ok(calls.some(c=>Array.isArray(c)&&c[0]==='user_id'&&c[1]==='u'))
  assert.ok(calls.some(c=>Array.isArray(c)&&c[0]==='media_id'&&c[1]==='m'))
  existing={comment:'different',rating:9}
  assert.match((await insertReviewOnce(client,payload)).error.message,/Ya tienes una reseña/)
  assert.equal(calls.filter(c=>c===payload).length,2)
})

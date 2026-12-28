// Run only against an empty, disposable local PostgreSQL cluster.
// Pass the private Unix socket directory and the path to the pg module.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { migration, admin, ana, sol, setup } from './debate-schema.mjs'

const host = process.argv[2]
assert.ok(host?.startsWith('/'))
const { Client } = createRequire(import.meta.url)(process.argv[3] || 'pg')
const client = () => new Client({host, database:'postgres', statement_timeout:5000})
const a = client(), b = client()
const user = (c,id) => c.query(`reset role; set app.viewer='${id}'; set app.jwt='{}'; set role authenticated`)
async function race(first, second, code) {
  await a.query('begin')
  await a.query(first)
  const blocked = assert.rejects(b.query(second), {code})
  // Verify that the second backend is truly waiting before committing.
  for (let i=0; ; i++) {
    const {rows} = await a.query('select cardinality(pg_blocking_pids($1)) n',[b.processID])
    if (rows[0].n) break
    assert.ok(i<100,'Expected lock contention')
    await new Promise(resolve=>setTimeout(resolve,10))
  }
  await a.query('commit')
  await blocked
}
try {
  await a.connect()
  await b.connect()
  await a.query('begin;' + setup + migration + 'commit;')
  await user(a,admin)
  const {rows:[{id}]} = await a.query("insert into debates(title,topic) values ('Debate','Cine') returning id")
  await user(a,ana)
  await user(b,sol)
  const add = name => `insert into debate_candidates(debate_id,name) values ('${id}','${name}')`
  await race(add('Björk'), add(' BJORK '),'23505')
  const insert = `insert into debate_votes(debate_id,candidate_id) select debate_id,id from debate_candidates`
  await user(a,sol)
  await race(insert,insert,'23505')
  await user(a,admin)
  const second = (await a.query("insert into debates(title,topic) values ('Otra','Cine') returning id")).rows[0].id
  await a.query("insert into debate_candidates(debate_id,name) values ($1,'Test')",[second])
  await race(`update debates set comments_locked=false where id='${second}'`,
    insert + ` where debate_id='${second}'`, '42501')
  const close = `update debates set comments_locked=true where id='${id}'`
  await race(close,'delete from debate_votes','42501')
  assert.equal((await b.query('select * from debate_votes')).rowCount,1)
  await user(b,ana)
  await assert.rejects(b.query(insert + " where name='Björk'"),{code:'42501'})
  console.log('Concurrent proposal, vote, close and withdrawal passed')
} finally {
  await Promise.all([a.end(),b.end()])
}

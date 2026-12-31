import { prerequisites } from '../../server/debateDatabase.mjs'
import { readFileSync } from 'node:fs'
export const migration = readFileSync('supabase/migrations/20261228193000_cinema_debates.sql','utf8')
export const admin = '00000000-0000-0000-0000-000000000001'
export const ana = '00000000-0000-0000-0000-000000000002'
export const sol = '00000000-0000-0000-0000-000000000003'
export const setup = prerequisites + `
  insert into profiles values ('${admin}','admin','Admin'), ('${ana}','user','Ana'), ('${sol}','user','Sol');
`

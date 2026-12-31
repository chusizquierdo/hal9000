import { PGlite } from '@electric-sql/pglite'
import { readFile } from 'node:fs/promises'

// Only the prerequisites normally supplied by Supabase and HAL9000.
// The debate tables, triggers, RPC and grants come from the actual migration.
export const prerequisites = `
  create role anon;
  create role authenticated;
  create schema auth;
  create schema hal_private;
  grant usage on schema auth, hal_private to anon, authenticated;
  create table public.profiles(id uuid primary key, role text, username text, avatar_url text);
  alter table public.profiles enable row level security;
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('app.viewer',true),'')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$
    select nullif(current_setting('app.jwt',true),'')::jsonb $$;
  create function hal_private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
    select exists(select from public.profiles where role='admin' and id=auth.uid()) $$;
`

export async function openDebates(directory) {
  const db = await PGlite.create(directory)
  try {
    const {rows} = await db.query("select to_regclass('public.debates') is not null as ready")
    if (!rows[0].ready) {
      const migration = await readFile('supabase/migrations/20261231134438_cinema_debates.sql','utf8')
      await db.transaction(tx => tx.exec(prerequisites + migration))
    }
    const {rows:[{supported}]} = await db.query(`select exists (
      select from information_schema.columns where table_schema='public' and table_name='debates' and column_name='subject'
    ) as supported`)
    if (!supported) {
      const extension = await readFile('supabase/migrations/20261231180901_debate_titles.sql','utf8')
      await db.transaction(tx=>tx.exec(extension))
    }
    return db
  } catch (error) {
    await db.close()
    throw error
  }
}

// Identity is supplied exclusively by the server, never by the request body.
export function runDebate(db, profile, {action, id, data = {}}) {
  return db.transaction(async tx => {
    if (profile) {
      if (action !== 'load') {
        await tx.query(`insert into public.profiles (id,role,username,avatar_url) values ($1,$2,$3,$4)
          on conflict (id) do update set role=excluded.role,username=excluded.username,avatar_url=excluded.avatar_url`,
        [profile.id,profile.role,profile.username,profile.avatar_url])
      }
      await tx.query("select set_config('app.viewer',$1,true),set_config('app.jwt','{}',true)",[profile.id])
    }
    await tx.exec(profile ? 'set local role authenticated' : 'set local role anon')
    if (action === 'load') {
      // JSON preserves the microseconds that identify a specific closure.
      const {rows} = await tx.query('select to_jsonb(d) as debate from public.debates d order by created_at desc,id')
      const debates = rows.map(row => row.debate)
      const current = debates.find(d => d.id === id) || debates[0]
      if (!current) return {debates}
      const results = await tx.query('select public.debate_results($1) as data',[current.id])
      return {debates,current,...results.rows[0].data}
    }
    const {title,topic,description,candidate_type,candidate_filter,header_images} = data
    async function change(sql, params) {
      const {affectedRows,rows} = await tx.query(sql,params)
      if (affectedRows !== 1) throw Object.assign(new Error('Sin cambios'),{code:'42501'})
      return rows[0] ?? null
    }
    switch (action) {
      case 'create':
        return change(`insert into debates (title,topic,description,candidate_type,candidate_filter,header_images,subject)
          values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [title,topic,description,candidate_type,candidate_filter,JSON.stringify(header_images),data.subject == null ? null : JSON.stringify(data.subject)])
      case 'updateDebate':
        return change(`update debates set title=$1,topic=$2,description=$3,header_images=$4,
          candidate_type=coalesce($5,candidate_type),candidate_filter=coalesce($6,candidate_filter)
          where id=$7 returning id`,
        [title,topic,description,JSON.stringify(header_images),candidate_type ?? null,candidate_filter ?? null,id])
      case 'deleteDebate':
        return change('delete from debates where id=$1 returning id',[id])
      case 'close':
        return change('update debates set comments_locked=$1 where id=$2 and closed_at is null returning id',[data.comments_locked,id])
      case 'reopen':
        return change('update debates set closed_at=null where id=$1 and closed_at=$2 returning id',[id,data.closedAt])
      case 'propose':
        return change(`insert into debate_candidates (debate_id,candidate_type,candidate_filter,name,tmdb_id,image_path)
          values ($1,$2,$3,$4,$5,$6)`,[id,candidate_type,candidate_filter,data.name,data.tmdb_id ?? null,data.image_path ?? null])
      case 'vote':
        return data.voted
          ? change('delete from debate_votes where debate_id=$1 and candidate_id=$2',[id,data.id])
          : change('insert into debate_votes (debate_id,candidate_id) values ($1,$2)',[id,data.id])
      case 'comment':
        return change('insert into debate_comments (debate_id,body,candidate_id,parent_id) values ($1,$2,$3,$4)',
          [id,data.body,data.candidate_id ?? null,data.parent_id ?? null])
      case 'edit':
        return change('update debate_comments set body=$1 where id=$2 and debate_id=$3 returning id',[data.body,data.id,id])
      case 'like':
        return data.liked
          ? change('delete from debate_comment_likes where comment_id=$1',[data.id])
          : change('insert into debate_comment_likes (comment_id) values ($1)',[data.id])
      default:
        throw new Error('Acción desconocida')
    }
  })
}

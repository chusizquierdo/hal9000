import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const migration = new URL('../../supabase/migrations/20261222193021_award_predictions.sql', import.meta.url);
const update = new URL('../../supabase/migrations/20261222202731_goya_categories_and_admin_results.sql', import.meta.url);
const opening = new URL('../../supabase/migrations/20261222215500_public_awards_and_closed_predictions.sql', import.meta.url);
const seed = new URL('../../src/data/goya2027.json', import.meta.url);
const viewer = '00000000-0000-0000-0000-000000000001';
const other = '00000000-0000-0000-0000-000000000002';
const admin = '00000000-0000-0000-0000-000000000003';
const slug = 'goya-2027';

test('Goya ballots: preview seed, account privacy, closing, official results and ranking', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create schema hal_private;
      grant usage on schema auth, hal_private to anon, authenticated;
      create table auth.users (id uuid primary key);
      create table public.profiles (id uuid primary key references auth.users, username text, role text);
      create function auth.uid() returns uuid language sql stable set search_path = '' as
        $$ select nullif(current_setting('app.user', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable set search_path = '' as
        $$ select coalesce(nullif(current_setting('app.jwt', true), ''), '{}')::jsonb $$;
      create function hal_private.is_admin() returns boolean language sql stable security definer set search_path = '' as
        $$ select exists (select from public.profiles where id=auth.uid() and role='admin') $$;
      insert into auth.users values ('${viewer}'), ('${other}'), ('${admin}');
      insert into public.profiles values ('${viewer}', 'Goya Uno', 'user'), ('${other}', 'Goya Dos', 'user'), ('${admin}', 'Admin', 'admin');
    `);
    await db.exec(await readFile(migration, 'utf8'));
    const demo = JSON.parse(await readFile(seed, 'utf8'));
    const seeded = (await db.query('select categories from public.award_prediction_editions where slug=$1', [slug])).rows[0];
    assert.deepEqual(seeded.categories, demo.categories.slice(0, 7));
    assert.equal(demo.categories.length, 28);
    assert(demo.categories.every(category => category.nominees.length === 5));

    const switchUser = async (id, anonymous = false) => {
      await db.exec('reset role');
      await db.query("select set_config('app.user', $1, false), set_config('app.jwt', $2, false)",
        [id || '', JSON.stringify({is_anonymous: anonymous})]);
      await db.exec(id ? 'set role authenticated' : 'set role anon');
    };
    const results = async () => (await db.query('select public.award_prediction_results($1) as ranking', [slug])).rows[0].ranking;
    const save = (user, picks) => db.query(`
      insert into public.award_prediction_ballots values ($1,$2,$3)
      on conflict (edition_slug,user_id) do update set picks = excluded.picks
    `, [slug,user,picks]);
    const winners = Object.fromEntries(demo.categories.map(category => [category.key, '1']));
    const publish = (picks) => db.query(`
      update public.award_prediction_editions set winners=$1, published_at=clock_timestamp()
      where slug=$2 returning slug
    `, [picks,slug]);

    await db.exec("update public.award_prediction_editions set closes_at=now()+interval '1 hour'");
    await switchUser();
    assert.equal((await db.query('select title from public.award_prediction_editions')).rows[0].title, 'Goya 2027');

    await assert.rejects(() => db.query('select * from public.award_prediction_ballots'), { code: '42501' });

    await switchUser(viewer, true);
    await assert.rejects(() => save(viewer, { pelicula: '1' }), { code: '42501' });
    await switchUser(viewer);
    await save(viewer, { pelicula: '2' });
    await save(viewer, { pelicula: '1', direccion: '2' });
    await assert.rejects(() => save(viewer, { pelicula: '99' }), { code: '23514' });
    assert.deepEqual((await db.query('select picks from public.award_prediction_ballots')).rows[0].picks, { pelicula: '1', direccion: '2' });
    assert.equal((await publish(winners)).rows.length, 0);

    await switchUser(other);
    assert.equal((await db.query('select * from public.award_prediction_ballots')).rows.length, 0);
    await save(other, { pelicula: '2' });
    await db.exec('reset role');
    await db.exec(await readFile(update, 'utf8'));
    assert.deepEqual((await db.query('select categories from public.award_prediction_editions')).rows[0].categories, demo.categories);
    assert.equal(new Set(demo.categories.map(c => c.key)).size, 28);
    assert.equal((await db.query('select count(*) from public.award_prediction_ballots')).rows[0].count, 2);
    await switchUser();
    await assert.rejects(results, {code:'42501'});
    assert.equal((await db.query('select * from public.award_prediction_editions')).rows.length, 0);
    await switchUser(viewer);
    await assert.rejects(() => save(viewer, { pelicula: '4' }), {code:'23514'});
    assert.deepEqual(await results(), []);
    assert.deepEqual((await db.query('select * from public.award_prediction_ballots')).rows, []);
    await switchUser(admin);
    assert.deepEqual(await results(), []);
    await save(admin, { pelicula:'1', 'corto-animacion':'2' });
    await assert.rejects(() => save(admin, { sonido: '8' }), {code:'23514'});
    assert.equal((await db.query('select * from public.award_prediction_ballots')).rows.length, 1);
    assert.equal((await publish(winners)).rows.length, 0);

    await db.exec('reset role');
    await db.exec(await readFile(opening, 'utf8'));
    await switchUser();
    assert.equal((await db.query('select * from public.award_prediction_editions')).rows.length, 1);
    await assert.rejects(() => db.query('select * from public.award_prediction_ballots'), { code:'42501' });
    assert.deepEqual(await results(), []);
    await switchUser(viewer, true);
    await assert.rejects(() => save(viewer, { pelicula:'3' }), {code:'42501'});
    await switchUser(viewer);
    await save(viewer, { pelicula:'3' });
    await save(viewer, { pelicula:'1', direccion:'2' });
    await assert.rejects(() => save(other, { pelicula:'1' }), {code:'42501'});
    assert.equal((await db.query('select * from public.award_prediction_ballots')).rows.length, 1);
    assert.deepEqual(await results(), []);
    await switchUser(admin);
    assert.deepEqual(await results(), []);
    await db.exec("reset role; update public.award_prediction_editions set closes_at=now()-interval '1 hour'");
    await switchUser();
    assert.deepEqual(await results(), []);
    await switchUser(viewer, true);
    assert.deepEqual(await results(), []);
    await switchUser(viewer);
    const closed = await results();
    assert.equal(closed.length, 3);
    assert.deepEqual(closed.find(r => r.mine), { username:'Goya Uno', picks:{pelicula:'1', direccion:'2'}, mine:true });
    assert.deepEqual(closed.find(r => r.username === 'Goya Dos'), { username:'Goya Dos', picks:{pelicula:'2'}, mine:false });
    assert.equal((await db.query('select * from public.award_prediction_ballots')).rows.length, 1);
    await assert.rejects(() => save(viewer, { pelicula:'3' }), {code:'23514'});
    assert.equal((await publish(winners)).rows.length, 0);
    await switchUser(admin);
    assert.equal((await results()).length, 3);
    await assert.rejects(() => save(admin, { pelicula:'3' }), { code:'23514' });
    await assert.rejects(() => publish({ pelicula:'1' }), { code:'23514' });
    assert.equal((await publish(winners)).rows.length, 1);
    const ranking = await results();
    assert.deepEqual(ranking.map(row => [row.place,row.username,row.points]),
      [[1,'Admin',1],[1,'Goya Uno',1],[2,'Goya Dos',0]]);
    assert.deepEqual(ranking[1], {place:1, username:'Goya Uno', points:1, picks:{ pelicula:'1', direccion:'2' }});
    assert.equal((await publish({ ...winners, 'corto-animacion':'2' })).rows.length, 1);
    assert.deepEqual((await results()).map(r => r.points), [2,1,0]);
    const published = await results();
    await switchUser(other);
    assert.deepEqual(await results(), published);
    assert.equal((await publish(winners)).rows.length, 0);
    await assert.rejects(() => db.query('select * from public.award_prediction_ranking($1)', [slug]), {code:'42501'});
    await switchUser();
    assert.deepEqual(await results(), published);
    assert.deepEqual(await db.query("select public.award_prediction_results('unknown') as result").then(r => r.rows[0].result), []);
  } finally {
    await db.close();
  }
});

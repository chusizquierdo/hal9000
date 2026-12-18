import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalogMediaFields, saveWithCatalogMetadata } from '../../src/services/catalogMediaFields.js';

test('extrae año y géneros sin sobrescribir metadatos cuando TMDB no los tiene', () => {
  assert.deepEqual(catalogMediaFields({ first_air_date: '1990-04-08', genres: [{id:10765},{id:10765}] }), {
    feed_release_year:1990,feed_genre_ids:[10765]
  });
  assert.deepEqual(catalogMediaFields({ release_date:'', genres:[] },{ release_date:'1979-05-25', genre_ids:[27,878] }), {
    feed_release_year:1979,feed_genre_ids:[27,878]
  });
  assert.deepEqual(catalogMediaFields({ release_date:'', genres:[] }), {});
});

test('la versión nueva puede guardar una ficha aunque la base todavía no tenga los campos', async () => {
  const calls = [];
  const original = {title:'Alien',api_id:'348',media_type:'movie'};
  const metadata = {release_date:'1979-05-25',genres:[{id:878}]};
  const result = await saveWithCatalogMetadata(async payload => {
    calls.push(payload);
    return calls.length === 1
      ? {error:{code:'PGRST204',message:'Missing feed_release_year column'}}
      : {data:{id:'local-id'}};
  }, original, metadata);
  assert.deepEqual(calls, [{...original,feed_release_year:1979,feed_genre_ids:[878]},original]);
  assert.equal(result.data.id,'local-id');
});

test('no reintenta errores de permisos o de otras columnas', async () => {
  for (const error of [{code:'42501',message:'Forbidden'},{code:'42703',message:'Unexpected column'}]) {
    let calls=0;
    const result = await saveWithCatalogMetadata(async () => {calls++;return {error};},{title:'Alien'},{release_date:'1979-05-25'});
    assert.equal(calls,1);
    assert.deepEqual(result.error,error);
  }
});

test('descarta detalles de una ficha anterior si no coinciden los IDs', async () => {
  const film = {title:'Alien',api_id:'348',media_type:'movie'};
  await saveWithCatalogMetadata(async payload => {
    assert.deepEqual(payload,{...film,feed_release_year:1979,feed_genre_ids:[878]});
    return {data:{id:'local-id'}};
  },film,{id:679,release_date:'1986-07-18',genres:[{id:28}]},{id:348,release_date:'1979-05-25',genre_ids:[878]});
});

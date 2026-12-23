import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ageAt, collectCredits, creditStats, featuredCredits, sortCredits, matchOscarCredits, profileLinks } from '../../src/services/actorProfile.js';
import { createTmdbHandler } from '../../api/tmdb.js';
const movie = {id: 1, media_type:'movie', title:'El padrino', original_title:'The Godfather',release_date:'1972-01-01',vote_count:1000,vote_average:9,poster_path:'/poster.jpg',character:'Vito'};
const tv = {id:1,media_type:'tv',name:'Serie',first_air_date:'1990-01-01',vote_count:10,vote_average:10};
const future = {...movie,id:2,release_date:'2099-01-01',vote_count:0};
test('edad exacta antes y después del cumpleaños', () => {
  assert.equal(ageAt('1940-12-24','2026-12-23'),85); assert.equal(ageAt('1940-12-24','2026-12-24'),86); assert.equal(ageAt('1940-12-24','2020-12-23'),79); assert.equal(ageAt(null),null);
});
test('créditos únicos por tipo, trayectoria, próximos estrenos y orden por nota',()=>{
  const titles = collectCredits({cast:[movie, tv, future],crew:[{...movie,character:undefined,job:'Producer'}]});
  assert.equal(titles.length,3); assert.deepEqual(titles[0].roles,['Vito','Producer']);
  assert.deepEqual(creditStats(titles,'2026-12-23'),{movies:1,series:1,first:1972,last:1990,upcoming:[titles[2]]});
  assert.equal(featuredCredits(titles).length,1); assert.equal(sortCredits(titles,'rating')[0].title,'El padrino');
});
test('el archivo coteja película y no otorga premios de homónimos',()=>{
  const win = {Ceremony:45,Year:'1972',CanonicalCategory:'ACTOR IN A LEADING ROLE',Film:'The Godfather',Name:'Actor',Winner:'True'};
  assert.deepEqual(matchOscarCredits([win,{...win,Film:'Unrelated'},win],[movie]),[{...win,displayFilm:'El padrino'}]);
  assert.deepEqual(matchOscarCredits([win],[tv]),[]);
});
test('enlaces externos sencillos y seguros',()=>{
  assert.deepEqual(profileLinks({imdb_id:'nm0000001',instagram_id:'actor.official',twitter_id:'../other?x=1',facebook_id:'https://example.com'}),[['IMDb','https://www.imdb.com/name/nm0000001/'],['Instagram','https://www.instagram.com/actor.official']]);
});
test('proxy permite solo el nuevo append en fichas de personas',async t=>{
  const calls=[];
  t.mock.method(globalThis,'fetch',async url=>{calls.push(url);return Response.json({name:'Actor'})});
  const handler=createTmdbHandler(()=> 'fake');
  for(const [path,append,status] of [['person/1','images,external_ids',200],['movie/1','credits',200],['person/1','images,external_ids,changes',400],['movie/1','images,external_ids',400],['person/1/combined_credits','images,external_ids',400]]) {
    const response={setHeader(){},end(){}};
    await handler({method:'GET',url:`/api/tmdb?path=${encodeURIComponent(path)}&append_to_response=${encodeURIComponent(append)}`},response);
    assert.equal(response.statusCode,status);
  }
  assert.equal(calls.length,2);
});

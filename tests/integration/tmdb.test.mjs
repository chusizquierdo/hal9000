import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createTmdbHandler} from '../../api/tmdb.js'
import {tmdbUrl,nativeCatalogRequest} from '../../src/services/tmdb.js'

async function request(t, upstream) {
  const calls=[]
  t.mock.method(globalThis,'fetch',async url=>{
    calls.push(url)
    return upstream()
  })
  const response={
    headers:{},
    setHeader(name,value){this.headers[name]=value},
    end(body){this.data=JSON.parse(body)}
  }
  await createTmdbHandler(()=>'mock')({
    method:'GET',url:tmdbUrl('search/multi?language=es-ES&query=Cine+%26+TV&page=2')
  },response)
  assert.equal(calls.length,1)
  assert.equal(calls[0].pathname,'/3/search/multi')
  assert.equal(calls[0].searchParams.get('query'),'Cine & TV')
  assert.equal(calls[0].searchParams.get('language'),'es-ES')
  assert.equal(calls[0].searchParams.get('page'),'2')
  return response
}

test('el proxy conserva los parámetros y el resultado de búsqueda',async t=>{
  const data={results:[{id:550}]}
  const response=await request(t,()=>Response.json(data))
  assert.equal(response.statusCode,200)
  assert.deepEqual(response.data,data)
})
for(const [status,expected] of [[404,404],[429,429],[500,502]]){
  test('el proxy traduce HTTP '+status+' en '+expected,async t=>{
    const response=await request(t,()=>new Response(null,{status}))
    assert.equal(response.statusCode,expected)
    assert.equal(response.data.error,'TMDB request failed')
  })
}
test('interrupción del proveedor',async t=>{
  const response=await request(t,()=>{throw Error('offline')})
  assert.equal(response.statusCode,502)
  assert.equal(response.data.error,'TMDB unavailable')
})

test('El catálogo permite solo los dos orígenes móviles para CORS', async () => {
  for (const origin of ['capacitor://localhost', 'https://localhost', 'https://localhost.example.org']) {
    const headers = {}
    await createTmdbHandler(() => '')(
      { method: 'GET', url: '/api/tmdb?path=movie/1', headers: { origin } },
      { setHeader(key, value) { headers[key] = value }, end() {} }
    )
    assert.equal(headers.Vary, 'Origin')
    assert.equal(headers['Access-Control-Allow-Origin'], origin.endsWith('.org') ? undefined : origin)
  }
})

test('el transporte móvil conserva el estado HTTP y el JSON del catálogo', async () => {
  for (const status of [200, 503]) {
    const http = {get:async ({url})=>({status,data:{url}})}
    const response = await nativeCatalogRequest(http, 'https://test.invalid/api/tmdb?path=movie/1')
    assert.equal(response.status,status)
    assert.equal((await response.json()).url,'https://test.invalid/api/tmdb?path=movie/1')
  }
})

test('una consulta móvil cancelada no entrega resultados tardíos', async () => {
  const controller = new AbortController()
  const pending = nativeCatalogRequest({get:()=>new Promise(()=>{})}, 'https://test.invalid', controller.signal)
  controller.abort()
  await assert.rejects(pending, {name:'AbortError'})
})

test('la vista previa sin clave limita las fichas de películas y series fuera de debates', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({url, options})
    return Response.json({title:'Alien', release_date:'1979-05-25'})
  })
  async function check(url, preview, method = 'GET') {
    const res = {setHeader() {}, end(body) { this.body = JSON.parse(body) }}
    await createTmdbHandler(() => '', () => preview)({method,url},res)
    return res
  }
  const eligible = '/api/tmdb?path=movie%2F348&feed=1&api_key=ignored&language=fr'
  assert.equal((await check(eligible, false)).statusCode, 503)
  assert.equal((await check(eligible, true, 'POST')).statusCode, 405)
  assert.equal((await check('/api/tmdb?path=movie%2F348%2Fcredits&feed=1', true)).statusCode, 503)
  assert.equal((await check('/api/tmdb?path=movie%2F348', true)).statusCode, 503)
  const result = await check(eligible, true)
  assert.equal(result.statusCode, 200)
  assert.equal(result.body.title, 'Alien')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url.href, 'https://hal9000movies.vercel.app/api/tmdb?language=es-ES&path=movie%2F348')
  assert.equal(calls[0].options.redirect, 'error')
  assert.equal(calls[0].options.headers, undefined)
})

test('la preview sin clave busca candidaturas y abre fichas sin reenviar parámetros ajenos', async t => {
  const calls = []
  t.mock.method(globalThis,'fetch',async (url,options) => {
    calls.push({url,options})
    return Response.json({results:[]})
  })
  async function check(path,preview=true) {
    const response = {setHeader(){},end(){}}
    await createTmdbHandler(()=>'',()=>preview)({
      method:'GET',url:tmdbUrl(path),headers:{authorization:'ignored'}
    },response)
    return response.statusCode
  }
  const query = 'search/person?query=Pen%C3%A9lope+Cruz&api_key=ignored&include_adult=true'
  assert.equal(await check(query,false),503)
  assert.equal(await check('search/multi?query=Alien'),503)
  assert.equal(await check('search/tv?query=A'),503)
  assert.equal(await check('movie/348/images?debate=1'),503)
  assert.equal(await check('movie/348?debate=1',false),503)
  assert.equal(await check('search/person?query=A'),503)
  assert.equal(await check(query),200)
  assert.equal(await check('person/955?append_to_response=images,external_ids'),200)
  assert.equal(await check('person/955/combined_credits'),200)
  assert.equal(await check('search/movie?query=Alien&include_adult=true'),200)
  assert.equal(await check('search/tv?query=Breaking+Bad'),200)
  assert.equal(await check('movie/348?debate=1'),200)
  assert.equal(await check('tv/1396/credits?debate=1'),200)
  assert.equal(await check('search/movie?query=Alien&page=2'),200)
  assert.equal(calls[7].url.searchParams.get('page'),'2')
  assert.equal(await check('tv/76479/keywords?debate=1'),200)
  assert.equal(await check('movie/155/keywords?debate=1'),200)
  assert.equal(await check('movie/155/keywords'),503)
  assert.equal(calls.length,10)
  assert.equal(calls[3].url.search,'?language=es-ES&path=search%2Fmovie&query=Alien')
  assert.equal(calls[4].url.search,'?language=es-ES&path=search%2Ftv&query=Breaking+Bad')
  assert.equal(calls[5].url.search,'?language=es-ES&path=movie%2F348')
  assert.equal(calls[6].url.search,'?language=es-ES&path=tv%2F1396%2Fcredits')
  assert.equal(calls[0].url.href,'https://hal9000movies.vercel.app/api/tmdb?language=es-ES&path=search%2Fperson&query=Pen%C3%A9lope+Cruz')
  assert.equal(calls[1].url.searchParams.get('append_to_response'),'images,external_ids')
  assert.equal(calls[2].url.searchParams.get('path'),'person/955/combined_credits')
  assert.ok(calls.every(({options})=>!options.headers && options.redirect==='error'))
})

test('catálogo de la Preview sin clave permite las lecturas de la interfaz y filtra parámetros',async t=>{
  const calls=[]
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    calls.push({url,options})
    return Response.json({results:[]})
  })
  async function check(path,preview=true){
    const res={setHeader(){},end(){}}
    await createTmdbHandler(()=>'',()=>preview)({
      method:'GET',url:tmdbUrl(path)+'&catalog=1',headers:{authorization:'ignored',cookie:'ignored'}
    },res)
    return res.statusCode
  }
  assert.equal(await check('search/multi?query=Dune',false),503)
  assert.equal(await check('search/multi?query=A'),503)
  assert.equal(await check('movie/155/keywords'),503)
  assert.equal(await check('account'),400)
  assert.equal(await check('search/multi?query=Dune&language=fr&include_adult=true&api_key=ignored'),200)
  assert.equal(calls[0].url.search,'?language=es-ES&path=search%2Fmulti&query=Dune')
  assert.equal(await check('discover/movie?sort_by=popularity.desc&with_genres=878&vote_average.gte=7.5&page=3&with_people=abc&region=ES&include_adult=true'),200)
  assert.deepEqual(Object.fromEntries(calls[1].url.searchParams),{
    path:'discover/movie',language:'es-ES',sort_by:'popularity.desc',with_genres:'878','vote_average.gte':'7.5',page:'3',region:'ES'
  })
  for(const path of ['movie/155','tv/550/credits','movie/550/watch/providers','watch/providers/regions','movie/550/videos','movie/550/recommendations']){
    assert.equal(await check(path),200)
  }
  assert.ok(calls.every(({url,options})=>url.origin==='https://hal9000movies.vercel.app' &&
    url.pathname==='/api/tmdb' && !options.headers && options.redirect==='error'))
})

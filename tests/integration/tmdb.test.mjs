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

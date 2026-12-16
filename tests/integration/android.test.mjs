import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { loadEnv } from 'vite'
import { androidHandler } from '../../api/android.js'

const env = loadEnv('test',process.cwd(),'')
async function request(status, part=0, settings=env) {
  const headers = {}
  const res = { statusCode:200, setHeader(k,v){headers[k]=v}, end(body){this.body=body}, headers }
  const handler = androidHandler(settings, async token => {
    assert.equal(token,'test')
    return status
  })
  await handler({method:'GET',url:'/api/android?part='+part,headers:status?{authorization:'Bearer test'}:{}},res)
  return res
}
for (const status of [null,401,403]) {
  test('no entrega datos sin permiso '+status,async()=>{
    const res = await request(status)
    assert.equal(res.statusCode,status || 401)
    assert.equal(res.body,undefined)
    assert.match(res.headers['Cache-Control'],/no-store/)
  })
}
test('sin clave de despliegue falla de forma cerrada',async()=>{
  assert.equal((await request(200,0,{})).statusCode,503)
})
test('un administrador obtiene el APK firmado completo', {
  skip:!Object.keys(env).some(k=>k.startsWith('ANDROID_APK_KEY_'))
}, async()=>{
  const first = await request(200)
  assert.equal(first.statusCode,200)
  const hash = createHash('sha256').update(first.body)
  for(let i=1;i<Number(first.headers['X-APK-Parts']);i++) hash.update((await request(200,i)).body)
  assert.equal(hash.digest('hex'),'28ba46da4add042b7d672a7ae7981800ad6059b3d5125de5a21ac7c2654c8714')
})

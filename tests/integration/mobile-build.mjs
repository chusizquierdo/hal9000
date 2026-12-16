// Ejecutar tras npm run build y npm run mobile:sync.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const files = dir => readdirSync(dir, {recursive:true}).filter(file => statSync(join(dir,file)).isFile())
const domain = 'https://hal9000movies.vercel.app'
for (const dir of ['dist', 'dist-mobile']) {
  const hasOrigin = files(dir).some(file => file.endsWith('.js') && readFileSync(join(dir,file)).includes(domain))
  assert.equal(hasOrigin, dir === 'dist-mobile', dir)
}
const assets = files('dist-mobile')
assert.ok(assets.includes('index.html'))
for (const dir of ['ios/App/App/public', 'android/app/src/main/assets/public']) {
  for (const file of assets) {
    assert.ok(readFileSync(join(dir,file)).equals(readFileSync(join('dist-mobile',file))), join(dir,file))
  }
  console.log(dir, assets.length, 'archivos verificados')
}

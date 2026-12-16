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

// La cabecera IHDR se puede comprobar sin herramientas gráficas nativas.
function checkIcon(file, size) {
  const png = readFileSync(file)
  assert.equal(png.toString('ascii', 1, 4), 'PNG', file)
  assert.equal(png.readUInt32BE(16), size, file)
  assert.equal(png.readUInt32BE(20), size, file)
}
const assetsIOS = 'ios/App/App/Assets.xcassets'
checkIcon(join(assetsIOS,'AppIcon.appiconset/AppIcon-512@2x.png'), 1024)
const splash = join(assetsIOS, 'Splash.imageset')
for (const item of JSON.parse(readFileSync(join(splash,'Contents.json'),'utf8')).images) {
  checkIcon(join(splash,item.filename), 2732)
}
for (const [density, size] of Object.entries({mdpi:48,hdpi:72,xhdpi:96,xxhdpi:144,xxxhdpi:192})) {
  const base = 'android/app/src/main/res/mipmap-' + density
  checkIcon(join(base,'ic_launcher.png'), size)
  checkIcon(join(base,'ic_launcher_round.png'), size)
  checkIcon(join(base,'ic_launcher_foreground.png'), size * 9 / 4)
}
console.log('Dimensiones verificadas en iOS y Android')

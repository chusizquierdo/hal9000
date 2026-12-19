import {loadEnv} from 'vite'
import {randomBytes, createCipheriv} from 'node:crypto'
import {readFileSync,writeFileSync,appendFileSync} from 'node:fs'

const apk = readFileSync(process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk')
const existing = loadEnv('production',process.cwd(),'ANDROID_APK_KEY_').ANDROID_APK_KEY_841FA23803C7BDBC520290F1
const key = existing ? Buffer.from(existing,'base64') : randomBytes(32)
const nonce = randomBytes(12)
const cipher = createCipheriv('aes-256-gcm', key, nonce)
const encrypted = Buffer.concat([nonce,cipher.update(apk),cipher.final(),cipher.getAuthTag()])
const name = 'ANDROID_APK_KEY_' + nonce.toString('hex').toUpperCase()
if (!existing) appendFileSync('.env.local', '\n' + name + '=' + key.toString('base64') + '\n', {mode:0o600})
writeFileSync('packages/android.bin',encrypted)
if (!existing) console.log('Configura en Vercel la variable privada', name, 'antes de publicar')

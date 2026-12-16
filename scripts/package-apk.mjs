import {randomBytes, createCipheriv} from 'node:crypto'
import {readFileSync,writeFileSync,appendFileSync} from 'node:fs'

const apk = readFileSync('android/app/build/outputs/apk/debug/app-debug.apk')
const key = randomBytes(32)
const nonce = randomBytes(12)
const cipher = createCipheriv('aes-256-gcm', key, nonce)
const encrypted = Buffer.concat([nonce,cipher.update(apk),cipher.final(),cipher.getAuthTag()])
const name = 'ANDROID_APK_KEY_' + nonce.toString('hex').toUpperCase()
appendFileSync('.env.local', '\n' + name + '=' + key.toString('base64') + '\n', {mode:0o600})
writeFileSync('packages/android.bin',encrypted)
console.log('Configura en Vercel la variable privada', name, 'antes de publicar')

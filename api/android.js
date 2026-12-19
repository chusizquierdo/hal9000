import { limited } from '../server/limit.js'
import { readFileSync } from 'node:fs'
import { createDecipheriv } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

export const partSize = 3 * 1024 * 1024

export async function checkAdmin(token, env) {
  const client = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: 'Bearer ' + token } },
  })
  const { data: { user }, error } = await client.auth.getUser(token)
  if (error || !user?.id) return 401
  const { data, error: profileError } = await client.from('profiles')
    .select('role').eq('id', user.id).maybeSingle()
  return !profileError && data?.role === 'admin' ? 200 : 403
}

export function androidHandler(env, authorize = checkAdmin) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const stop = code => { res.statusCode = code; res.end() }
    if (req.method !== 'GET') return stop(405)
    const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1]
    if (!token) return stop(401)
    try {
      const status = await authorize(token, env)
      if (status !== 200) return stop(status)
      const part = new URL(req.url, 'http://localhost').searchParams.get('part')
      if (!/^[0-9]{1,3}$/.test(part)) return stop(400)
      const bytes = readFileSync('packages/android.bin')
      const iv = bytes.subarray(0, 12)
      // Previously the deployment key name was derived from the first package IV.
      // Subsequent builds use a fresh IV with the existing production key.
      const key = env['ANDROID_APK_KEY_' + iv.toString('hex').toUpperCase()]
        || env.ANDROID_APK_KEY_841FA23803C7BDBC520290F1
      if (!key) return stop(503)
      const decipher = createDecipheriv('aes-256-gcm', Buffer.from(key,'base64'), iv)
      decipher.setAuthTag(bytes.subarray(-16))
      const apk = Buffer.concat([decipher.update(bytes.subarray(12,-16)), decipher.final()])
      // Mantener cada respuesta por debajo del límite de una función de Vercel.
      const size = partSize
      const start = Number(part) * size
      if (start >= apk.length) return stop(416)
      res.setHeader('Content-Type','application/octet-stream')
      res.setHeader('X-APK-Parts',String(Math.ceil(apk.length / size)))
      res.end(apk.subarray(start, start + size))
    } catch {
      return stop(503)
    }
  }
}

export default limited(androidHandler(process.env), 60, process.env.VERCEL === '1')

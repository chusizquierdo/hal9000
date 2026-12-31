import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdir, readlink, symlink, unlink } from 'node:fs/promises'
import { openDebates, runDebate } from './debateDatabase.mjs'

// PGlite needs exclusive access to its directory, even across Vite processes.
async function acquire(lock) {
  try {
    await symlink(String(process.pid),lock)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    const pid = Number(await readlink(lock))
    try {
      process.kill(pid,0)
      throw new Error('Otro servidor está usando la base local de debates')
    } catch (e) {
      if (e.code !== 'ESRCH') throw e
    }
    await unlink(lock)
    await symlink(String(process.pid),lock)
  }
}

async function connect(directory) {
  await mkdir(directory,{recursive:true,mode:0o700})
  const lock = join(directory,'server.pid')
  await acquire(lock)
  try {
    const db = await openDebates(join(directory,'postgres'))
    return {db, async close() {
      await db.close()
      await unlink(lock)
    }}
  } catch (error) {
    await unlink(lock)
    throw error
  }
}

// Use the existing session for read-only identity checks. No service key.
async function viewer(env, authorization, write) {
  if (!authorization?.startsWith('Bearer ')) return null
  async function get(path) {
    const res = await fetch(new URL(path,env.VITE_SUPABASE_URL),{
      headers:{authorization,apikey:env.VITE_SUPABASE_ANON_KEY},
      redirect:'error',signal:AbortSignal.timeout(10000)
    })
    if (!res.ok) throw Object.assign(new Error('Sesión no válida'),{status:res.status === 401 ? 401 : 502})
    return res.json()
  }
  const user = await get('/auth/v1/user')
  if (!user.id || user.is_anonymous) return null
  if (!write) return {id:user.id}
  const [profile] = await get('/rest/v1/profiles?select=id,role,username,avatar_url&id=eq.'+encodeURIComponent(user.id))
  return profile?.id === user.id ? profile : null
}

export function debateDev(env, directory = join(homedir(),'.local','share','hal9000',new URL(env.VITE_SUPABASE_URL).hostname,'debates')) {
  let connection
  return {
    name:'local-debates',
    configureServer(server) {
      server.middlewares.use('/api/local-debates',async (req,res) => {
        res.setHeader('Cache-Control','no-store')
        res.setHeader('Content-Type','application/json')
        function send(status,body) {
          res.statusCode = status
          res.end(JSON.stringify(body))
        }
        const {origin,host,authorization} = req.headers
        if (!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress) ||
            !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
            origin !== 'http://'+host || req.method !== 'POST' ||
            req.headers['content-type'] !== 'application/json') return send(403,{})
        try {
          let raw = ''
          req.setEncoding('utf8')
          for await (const chunk of req) {
            raw += chunk
            if (raw.length > 32768) return send(413,{})
          }
          const request = JSON.parse(raw)
          const write = request.action !== 'load'
          const profile = await viewer(env,authorization,write)
          if (write && !profile) return send(401,{})
          connection ??= connect(directory).catch(error => {
            connection = null
            console.error('Error al abrir la base local de debates',error.message)
            throw error
          })
          send(200,await runDebate((await connection).db,profile,request))
        } catch (error) {
          send(error.status || (error.code === '42501' ? 403 : 400),{code:error.code})
        }
      })
    },
    async closeBundle() {
      if (connection) await (await connection).close()
    }
  }
}

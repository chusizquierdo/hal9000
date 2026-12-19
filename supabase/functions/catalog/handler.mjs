// No browser-provided metadata or credentials are forwarded to the privileged client.
export async function handleCatalog(request, env, send = fetch) {
  const headers = {
    'Access-Control-Allow-Origin':'*',
    'Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods':'POST, OPTIONS',
    'Cache-Control':'no-store'
  }
  const reply = (status, data = {}) => Response.json(data,{headers,status})
  if (request.method === 'OPTIONS') return reply(200)
  if (request.method !== 'POST') return reply(405)
  const authorization = request.headers.get('authorization')
  if (!/^Bearer \S+$/i.test(authorization || '')) return reply(401)
  const base = env.get('SUPABASE_URL')
  const service = env.get('SUPABASE_SERVICE_ROLE_KEY')
  const key = env.get('TMDB_API_KEY')
  if (!base || !service || !env.get('SUPABASE_ANON_KEY')) return reply(503)
  const call = (url,options={})=>send(url,{...options,signal:AbortSignal.timeout(8000),redirect:'error'})
  try {
    const {id,type} = await request.json().catch(()=>null) || {}
    if (typeof id !== 'string' || !/^[1-9]\d{0,9}$/.test(id) || !['movie','tv'].includes(type)) return reply(400)
    const auth = await call(base+'/auth/v1/user',{headers:{authorization,apikey:env.get('SUPABASE_ANON_KEY')}})
    if (!auth.ok || !(await auth.json()).id) return reply(401)
    const db = {apikey:service,authorization:'Bearer '+service}
    const table = base+'/rest/v1/media_items'
    const lookup = async () => {
      const result = await call(table+'?select=id,media_type&api_id=eq.'+id,{headers:db})
      if (!result.ok) throw new Error()
      const [row] = await result.json()
      return row && (row.media_type === type ? reply(200,{id:row.id}) : reply(409))
    }
    const existing = await lookup()
    if (existing) return existing
    const response = await call(key
      ? 'https://api.themoviedb.org/3/'+type+'/'+id+'?language=es-ES&api_key='+encodeURIComponent(key)
      : 'https://hal9000movies.vercel.app/api/tmdb?language=es-ES&path='+type+'/'+id)
    if (!response.ok) return reply(response.status===404 ? 404 : 502)
    const row = await response.json()
    const title = type==='movie' ? row.title : row.name
    if (String(row.id)!==id || !title?.trim()) return reply(502)
    const year = (row.release_date || row.first_air_date || '').slice(0,4)
    const payload = {api_id:id,media_type:type,title,
      poster_url:row.poster_path ? 'https://image.tmdb.org/t/p/w500'+row.poster_path : null,
      feed_release_year:/^[1-9]\d{3}$/.test(year) ? Number(year) : null,
      feed_genre_ids:row.genres?.map(g=>g.id) || null}
    const result = await call(table+'?select=id',{method:'POST',
      headers:{...db,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify(payload)})
    if (result.status===409) return (await lookup()) || reply(409)
    if (!result.ok) return reply(502)
    return reply(201,{id:(await result.json())[0].id})
  } catch { return reply(503) }
}

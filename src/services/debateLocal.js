import { supabase } from './supabaseClient.js'

async function request(action,id,data) {
  const {data:{session}} = await supabase.auth.getSession()
  const headers = {'Content-Type':'application/json'}
  if (session && !session.user.is_anonymous) headers.Authorization = 'Bearer '+session.access_token
  const response = await fetch('/api/local-debates',{
    method:'POST',headers,body:JSON.stringify({action,id,data})
  })
  const result = await response.json()
  if (!response.ok) throw Object.assign(new Error('Error en debates'),{code:result.code})
  return result
}

export const load = id => request('load',id)
export const write = (action,data,id) => request(action,id,data)

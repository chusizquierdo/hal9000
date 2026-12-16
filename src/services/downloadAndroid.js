import { supabase } from './supabaseClient.js'

export async function downloadAndroid(signal, onProgress) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error('Sesión caducada')
  const count = import.meta.env.APK_PARTS
  let completed = 0
  const parts = await Promise.all(Array.from({length:count}, async (_, i) => {
    const response = await fetch('/api/android?part=' + i, {
      headers: { Authorization: 'Bearer ' + session.access_token },
      signal,
      cache: 'no-store',
      redirect: 'error',
    })
    if (response.status === 401) throw new Error('Sesión caducada')
    if (response.status === 403) throw new Error('Acceso denegado')
    if (!response.ok) throw new Error('Descarga no disponible')
    const total = Number(response.headers.get('X-APK-Parts'))
    if (total !== count) {
      throw new Error('Respuesta incompleta')
    }
    const part = await response.arrayBuffer()
    if (!signal.aborted) onProgress(++completed, count)
    return part
  }))
  return new File(parts, 'HAL9000-prueba.apk', {type:'application/vnd.android.package-archive'})
}

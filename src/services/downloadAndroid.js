import { supabase } from './supabaseClient.js'

export async function downloadAndroid() {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session?.access_token) throw new Error('Sesión caducada')
  const parts = []
  let count = 1
  for (let i = 0; i < count; i++) {
    const response = await fetch('/api/android?part=' + i, {
      headers: { Authorization: 'Bearer ' + session.access_token },
      cache: 'no-store',
      redirect: 'error',
    })
    if (!response.ok) throw new Error('Descarga no disponible')
    const total = Number(response.headers.get('X-APK-Parts'))
    if (!Number.isInteger(total) || total < 1 || total > 100 || (i && total !== count)) {
      throw new Error('Respuesta incompleta')
    }
    count = total
    parts.push(await response.arrayBuffer())
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob(parts, {type:'application/vnd.android.package-archive'}))
  link.download = 'HAL9000-prueba.apk'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
}

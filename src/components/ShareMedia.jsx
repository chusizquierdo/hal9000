import { useState } from 'react'
import { webOrigin } from '../services/webOrigin.js'

export default function ShareMedia({ type, id, title }) {
  const [status, setStatus] = useState('')
  if (!['movie', 'tv'].includes(type) || !/^[1-9]\d*$/.test(id)) return null
  const url = new URL(`/media/${type}/${id}`, webOrigin || window.location.origin).href

  async function share() {
    setStatus('')
    try {
      if (import.meta.env.MODE === 'mobile') {
        const { Share } = await import('@capacitor/share')
        await Share.share({ title, url })
      } else if (navigator.share) {
        await navigator.share({ title, url })
      } else {
        await navigator.clipboard.writeText(url)
        setStatus('copied')
      }
    } catch (error) {
      if (error.name !== 'AbortError' && !/cancel/i.test(error.message)) setStatus('manual')
    }
  }

  return <div className="mt-3">
    <button type="button" onClick={share} className="rounded-xl border px-4 min-h-11 text-sm font-bold text-blue-700">
      Compartir ficha
    </button>
    <div role="status" className="text-sm">
      {status === 'copied' && 'Enlace copiado'}
      {status === 'manual' && <input aria-label="Enlace para copiar" className="w-full" readOnly value={url} onFocus={e => e.target.select()} />}
    </div>
  </div>
}

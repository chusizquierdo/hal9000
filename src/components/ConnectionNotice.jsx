import { useEffect, useState } from 'react'

export default function ConnectionNotice() {
  const [offline, setOffline] = useState(() => !navigator.onLine)
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const update = () => {
      setOffline(!navigator.onLine)
      setHidden(false)
    }
    window.addEventListener('offline', update)
    window.addEventListener('online', update)
    update()
    return () => {
      window.removeEventListener('offline', update)
      window.removeEventListener('online', update)
    }
  }, [])

  if (!offline || hidden) return null
  return <aside role="alert" className="fixed inset-x-0 top-0 z-[9999] bg-amber-100 px-4 pb-2 text-center text-sm text-amber-950" style={{paddingTop:'calc(env(safe-area-inset-top) + 8px)'}}>
    Sin conexión. Espera a recuperar la red antes de guardar. Puedes seguir escribiendo.{' '}
    <button type="button" className="font-bold underline p-2" onClick={() => setHidden(true)}>Cerrar aviso</button>
  </aside>
}

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { downloadAndroid } from '../services/downloadAndroid.js'

const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export default function AndroidDownload() {
  const dialog = useRef(null)
  const request = useRef(null)
  const [apk, setApk] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => () => {
    if (apk) URL.revokeObjectURL(apk.url)
  }, [apk])

  async function prepare() {
    dialog.current.showModal()
    setMessage('')
    const controller = new AbortController()
    request.current = controller
    const timeout = setTimeout(() => controller.abort(), 45000)
    try {
      const file = await downloadAndroid(controller.signal, (completed, total) => {
        if (completed < total) setMessage(`Descargando APK · ${completed} de ${total} partes recibidas`)
      })
      if (controller.signal.aborted) throw new Error()
      const url = URL.createObjectURL(file)
      setMessage('')
      setApk({file, url})
      if (!appleMobile) {
        const link = document.createElement('a')
        link.href = url
        link.download = file.name
        document.body.append(link)
        link.click()
        link.remove()
      }
    } catch (error) {
      controller.abort()
      if (request.current !== controller) return
      setMessage(error.message === 'Sesión caducada' ? 'Vuelve a iniciar sesión para descargar el APK.'
        : error.message === 'Acceso denegado' ? 'Esta descarga requiere una cuenta de administrador.'
          : 'No se pudo preparar el archivo. Comprueba tu conexión e inténtalo de nuevo.')
    } finally {
      clearTimeout(timeout)
    }
  }

  async function share() {
    try {
      await navigator.share({files:[apk.file]})
    } catch (error) {
      if (error.name !== 'AbortError') setMessage('No se pudo compartir. Prueba con Guardar APK.')
    }
  }

  return <>
    <button type="button" onClick={prepare} aria-haspopup="dialog"
      aria-label="Descargar app para Android (APK de prueba)"
      title="Descargar app para Android (APK de prueba)"
      className="inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 md:w-auto md:px-3 text-xs font-bold"
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" />
      </svg>
      <span className="hidden md:inline">Descargar Android · Prueba</span>
    </button>
    {createPortal(
      <dialog ref={dialog} aria-labelledby="apk-title"
        className="m-auto w-[min(92vw,24rem)] rounded-3xl bg-white text-gray-900 p-6 shadow-xl backdrop:bg-black/60"
        onClose={() => {
          request.current?.abort()
          request.current = null
          setApk(null)
        }}>
        <h2 id="apk-title" className="text-xl font-bold">HAL9000 para Android</h2>
        {appleMobile && <p className="mt-3 text-sm">El APK solo se instala en Android. Puedes guardarlo en Archivos o enviarlo a un móvil Android.</p>}
        <p role="status" className="my-4 text-sm font-medium">{message || (apk ? 'HAL9000-prueba.apk · 5 MB' : 'Preparando el APK…')}</p>
        {apk && <div className="grid gap-3">
          <a className="rounded-xl bg-blue-600 p-3 text-center font-bold text-white" href={apk.url} download={apk.file.name}>
            {appleMobile ? 'Guardar APK' : 'Volver a descargar'}
          </a>
          {navigator.share && navigator.canShare?.({files:[apk.file]}) &&
            <button type="button" className="rounded-xl border p-3 font-bold" onClick={share}>Compartir archivo</button>}
        </div>}
        {appleMobile && <p className="mt-4 text-sm">Para usar HAL9000 en tu iPhone, abre esta web en Safari y pulsa Compartir → Añadir a pantalla de inicio.</p>}
        <button type="button" className="mt-4 w-full py-3 font-bold" onClick={() => dialog.current.close()}>Cerrar</button>
      </dialog>, document.body)}
  </>
}

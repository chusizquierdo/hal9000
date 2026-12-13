import { useState } from 'react'

export default function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')

  function toggle() {
    const theme = dark ? 'light' : 'dark'
    const root = document.documentElement
    root.classList.add('changing-theme')
    root.dataset.theme = theme
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('changing-theme')))
    setDark(!dark)
    try {
      localStorage.setItem('hal9000.theme', theme)
    } catch {
      // The switch still works when browser storage is disabled.
    }
  }

  return (
    <button
      type="button"
      aria-label={dark ? 'Modo claro' : 'Modo oscuro'}
      title={dark ? 'Desactivar modo oscuro' : 'Activar modo oscuro'}
      onClick={toggle}
      className="theme-toggle inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-100 sm:w-auto sm:px-3 text-xs font-bold"
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {dark ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          </>
        ) : <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z" />}
      </svg>
      <span className="hidden sm:inline">{dark ? 'Modo claro' : 'Modo oscuro'}</span>
    </button>
  )
}

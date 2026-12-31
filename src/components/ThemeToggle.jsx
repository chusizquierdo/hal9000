import { useState } from 'react'
import { Moon, Sun } from 'lucide-react'

export default function ThemeToggle() {
  const [dark,setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  function toggle() {
    const theme = dark ? 'light' : 'dark'
    const root = document.documentElement
    root.classList.add('changing-theme')
    root.dataset.theme = theme
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('changing-theme')))
    setDark(!dark)
    try { localStorage.setItem('hal9000.theme',theme) } catch { /* Private session */ }
  }
  const label = dark ? 'Modo claro' : 'Modo oscuro'
  return <button className="hal-icon" aria-label={label} title={label} onClick={toggle}>
    {dark ? <Sun/> : <Moon/>}
  </button>
}

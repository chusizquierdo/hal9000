// Set the preference before React and the stylesheet paint the first screen.
let theme = 'dark'
try {
  if (localStorage.getItem('hal9000.theme') === 'light') theme = 'light'
} catch { /* Storage is optional. */ }
document.documentElement.dataset.theme = theme

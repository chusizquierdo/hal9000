// Apply the stored theme before React paints the first screen.
try {
  if (localStorage.getItem('hal9000.theme') === 'dark') {
    document.documentElement.dataset.theme = 'dark'
  }
} catch { /* Storage is optional. */ }

if (!('CSSLayerBlockRule' in window) || !CSS.supports('color', 'oklch(50% 0 0)')) {
  // Vite comprueba la URL de la hoja original al abrir cada sección diferida.
  // Conservamos el enlace inactivo para que no vuelva a aplicar el CSS moderno.
  const modern = document.currentScript.previousElementSibling
  const compatible = modern.cloneNode()
  compatible.href = document.currentScript.dataset.compatible
  modern.media = 'not all'
  modern.parentNode.insertBefore(compatible, modern)
  // Sin :has(), ocultar la barra inferior mientras se escribe en la página.
  if (!CSS.supports('selector(:has(*))')) {
    document.addEventListener('focusin', event => {
      if (event.target.matches('main textarea, main input:not([type=checkbox]):not([type=radio])')) {
        document.documentElement.classList.add('hal-typing')
      }
    })
    document.addEventListener('focusout', () => document.documentElement.classList.remove('hal-typing'))
  }
}

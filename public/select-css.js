if (!('CSSLayerBlockRule' in window) || !CSS.supports('color', 'oklch(50% 0 0)')) {
  document.currentScript.previousElementSibling.href = document.currentScript.dataset.compatible
}

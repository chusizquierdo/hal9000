import { createHash } from 'node:crypto'
import postcss from 'postcss'
import { transform } from 'lightningcss'

export function compatibleCss(source) {
  const root = postcss.parse(source)
  // Tailwind emite sus capas en orden. Los navegadores anteriores a Chrome 99
  // ignoran el bloque completo, así que conservamos solo sus reglas interiores.
  root.walkAtRules('layer', rule => {
    if (!rule.nodes) return rule.remove()
    if (rule.params === 'properties') {
      // Sin @property, inicializar también las variables de sombras y bordes.
      rule.walkAtRules('supports', guard => guard.replaceWith(guard.nodes))
    }
    rule.replaceWith(rule.nodes)
  })
  return transform({
    filename: 'compatible.css',
    code: Buffer.from(root.toString()),
    targets: { chrome: 80 << 16 },
    minify: true,
  }).code
}

export function legacyCss() {
  return {
    name: 'hal-compatible-css',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const html = bundle['index.html']
        if (!html) return
        const entry = Object.values(bundle).find(asset =>
          asset.fileName.endsWith('.css') && html.source.includes('/' + asset.fileName))
        if (!entry) this.error('Falta el CSS principal')
        const source = compatibleCss(entry.source)
        const hash = createHash('sha256').update(source).digest('hex').slice(0,12)
        const fileName = 'assets/compatible-' + hash + '.css'
        this.emitFile({ type:'asset', fileName, source })
        const tag = html.source.match(/<link[^>]*rel="stylesheet"[^>]*>/)?.[0]
        if (!tag?.includes(entry.fileName)) this.error('No se encontró el enlace del CSS principal')
        html.source = html.source.replace(tag, tag +
          `<script>if(!('CSSLayerBlockRule' in window)||!CSS.supports('color','oklch(50% 0 0)'))document.currentScript.previousElementSibling.href='/${fileName}'</script>`)
      },
    },
  }
}

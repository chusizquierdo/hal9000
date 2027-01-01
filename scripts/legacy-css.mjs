import { createHash } from 'node:crypto'
import postcss from 'postcss'
import { transform } from 'lightningcss'

export function compatibleCss(source) {
  const root = postcss.parse(source)
  // WebView antiguo descarta :where() y los tamaños con dvh. Un calc()
  // con var() y dvh incluso anula el máximo en vh de los menús móviles.
  root.walkRules(rule => {
    if (!rule.selector.includes(':where(')) return
    rule.selectors = rule.selectors.map(selector => {
      // Tailwind usa :where() tanto para el tema como para los hijos de las listas.
      const dark = /:where\(html\[data-theme=["']?dark["']?\] \*\)/
      const base = selector.replace(dark, '')
        .replace(/:where\((html\[data-theme=["']?dark["']?\])\)/g, '$1')
        .replace(/:where\((\.[^()]+\s*>\s*:not\(:last-child\))\)/g, '$1')
      return dark.test(selector) ? 'html[data-theme=dark] ' + base : base
    })
  })
  root.walkDecls(decl => {
    decl.value = decl.value.replace(/(\d)d(v[hw])\b/g, '$1$2')
    const axis = /^(padding|margin|inset)-(inline|block)$/.exec(decl.prop)
    if (!axis) return
    const [first, second = first] = postcss.list.space(decl.value)
    const sides = axis[2] === 'inline' ? ['left','right'] : ['top','bottom']
    const prefix = axis[1] === 'inset' ? '' : axis[1] + '-'
    decl.cloneBefore({ prop:prefix + sides[0], value:first })
    decl.cloneBefore({ prop:prefix + sides[1], value:second })
    decl.remove()
  })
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
          `<script src="/select-css.js" data-compatible="/${fileName}"></script>`)
      },
    },
  }
}

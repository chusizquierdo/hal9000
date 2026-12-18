import { test } from 'node:test'
import assert from 'node:assert/strict'
import postcss from 'postcss'
import { compatibleCss } from '../../scripts/legacy-css.mjs'

test('legacy gradients retain the direction and color stops without Oklab interpolation', () => {
  const input = [
    '@layer utilities{',
    '.from-green{--tw-gradient-from:#15803d}',
    '.to-emerald{--tw-gradient-to:#047857}',
    '.bg-gradient-to-r{--tw-gradient-position:to right in oklab;',
    'background-image:linear-gradient(var(--tw-gradient-position),var(--tw-gradient-from),var(--tw-gradient-to))}',
    '.other{--demo:in oklab}',
    '}',
  ].join('')
  const css = postcss.parse(compatibleCss(input).toString())
  const values = (prop) => {
    const out = []
    css.walkDecls(prop, d => out.push(d.value))
    return out
  }
  assert.deepEqual(values('--tw-gradient-position'), ['to right'])
  assert.deepEqual(values('--tw-gradient-from'), ['#15803d'])
  assert.deepEqual(values('--tw-gradient-to'), ['#047857'])
  assert.match(values('background-image')[0], /^linear-gradient\(/)
  assert.deepEqual(values('--demo'), ['in oklab'])
})

test('the legacy review button uses a solid readable blue instead of a gradient', () => {
  const css = postcss.parse(compatibleCss(':root{--color-blue-600:#155dfc}').toString())
  let rule
  css.walkRules('.hal-review-action', node => { rule = node })
  assert.equal(rule?.nodes?.find(d => d.prop === 'background-color')?.value, 'var(--color-blue-600,#155dfc)')
  assert.equal(rule?.nodes?.find(d => d.prop === 'background-image')?.value, 'none')
})

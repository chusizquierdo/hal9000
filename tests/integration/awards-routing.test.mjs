import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('Vercel sirve la SPA al abrir directamente Porras o Histórico', async () => {
  const config = JSON.parse(await readFile(new URL('../../vercel.json', import.meta.url), 'utf8'))
  const routes = config.rewrites.find(rule =>
    rule.destination === '/index.html' && rule.source.startsWith('/:section('))
  assert.ok(routes, 'Falta la regla de acceso directo a secciones')
  const section = new RegExp('^/' + routes.source.slice('/:section'.length) + '$')
  assert.match('/porras', section)
  assert.match('/oscars', section)
  assert.doesNotMatch('/api/tmdb', section)
  const ballot = config.rewrites.find(rule =>
    rule.destination === '/index.html' && rule.source.startsWith('/porras/:award('))
  assert.ok(ballot, 'Falta la regla de acceso directo a cada porra')
  const path = new RegExp('^/porras/' + ballot.source.slice('/porras/:award'.length) + '$')
  for (const name of ['goya', 'oscars', 'emmys']) assert.match('/porras/' + name, path)
})

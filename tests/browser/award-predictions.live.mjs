import { readFileSync } from 'node:fs'
import { test, expect } from './fixture.mjs'

test.use({ member: 'admin' })
const demo = JSON.parse(readFileSync(new URL('../../src/data/goya2027.json', import.meta.url), 'utf8'))

async function mockPorra(page, db, closed = false) {
  const edition = { ...structuredClone(demo), closes_at: closed ? '2000-01-01T00:00:00Z' : '2099-12-31T23:59:59Z', published_at: null, winners: null }
  let picks = closed ? { pelicula: '1' } : null
  const writes = []
  const headers = { 'access-control-allow-origin': '*', 'content-type': 'application/json' }
  await page.route(/https:\/\/test\.invalid\/rest\/v1\/award_prediction_editions(?:\?|$)/, async route => {
    if (route.request().method() === 'PATCH') {
      const payload = route.request().postDataJSON()
      writes.push({ kind: 'results', payload })
      Object.assign(edition, payload)
      return route.fulfill({ json: { slug: edition.slug }, headers })
    }
    return route.fulfill({ json: [edition], headers })
  })
  await page.route(/https:\/\/test\.invalid\/rest\/v1\/award_prediction_ballots(?:\?|$)/, async route => {
    if (route.request().method() === 'POST') {
      const payload = route.request().postDataJSON()
      expect(payload).toMatchObject({ edition_slug: edition.slug, user_id: db.user.id })
      writes.push({ kind: 'ballot', payload })
      picks = payload.picks
      return route.fulfill({ status: 201, body: '', headers })
    }
    return route.fulfill({ json: picks ? [{ picks }] : [], headers })
  })
  await page.route('https://test.invalid/rest/v1/rpc/award_prediction_results', async route => {
    expect(route.request().postDataJSON()).toEqual({ edition_id: edition.slug })
    return route.fulfill({ json: [
      { place: 1, username: 'Tester', points: 1, picks },
      { place: 2, username: 'Luna', points: 0, picks: {pelicula:'2'} },
    ], headers })
  })
  return writes
}

test('Goya: guarda, recupera y edita el mismo pronóstico', async ({ page, db }) => {
  const writes = await mockPorra(page, db)
  await page.goto('/porras')
  await expect(page.getByRole('heading', { name: 'Goya 2027', exact: true })).toBeVisible()
  await expect(page.getByRole('group')).toHaveCount(28)
  await expect(page.getByRole('radio')).toHaveCount(140)
  const submit = page.getByRole('button', { name: 'Guardar mi pronóstico' })
  await expect(submit).toBeDisabled()
  const category = page.getByRole('group', { name: 'Mejor película', exact: true })
  await category.getByRole('radio', { name: '5 minutos más' }).check()
  await expect(page.getByText('1 de 28 categorías elegidas')).toBeVisible()
  await submit.click()
  await expect(page.getByText('Pronóstico guardado. Puedes cambiarlo hasta el cierre.')).toBeVisible()
  expect(writes).toHaveLength(1)
  expect(writes[0].payload.picks).toEqual({ pelicula: '1' })
  await page.reload()
  await expect(category.getByRole('radio', { name: /5 minutos más/ })).toBeChecked()
  await category.getByRole('radio', { name: 'La bola negra' }).check()
  await page.getByRole('radio', {name:'Porque hoy es sábado'}).check()
  await submit.click()
  await expect(page.getByText('Pronóstico guardado. Puedes cambiarlo hasta el cierre.')).toBeVisible()
  expect(writes).toHaveLength(2)
  expect(writes[1].payload.picks).toEqual({ pelicula: '4', 'corto-animacion': '5' })
  await page.reload()
  await expect(category.getByRole('radio', { name: /La bola negra/ })).toBeChecked()
  await expect(page.getByRole('radio', {name:/Porque hoy es sábado/})).toBeChecked()
  await expect(category.getByRole('radio', { name: /5 minutos más/ })).not.toBeChecked()
})

test('Goya: cierre, resultados completos y clasificación', async ({ page, db }) => {
  const writes = await mockPorra(page, db, true)
  await page.goto('/porras')
  await expect(page.getByText('Porra cerrada. Los resultados aún no se han publicado.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar mi pronóstico' })).toHaveCount(0)
  const publish = page.getByRole('button', { name: 'Publicar resultados' })
  await expect(publish).toBeDisabled()
  for (const cat of demo.categories) {
    await page.getByRole('combobox', { name: cat.label, exact: true }).selectOption('1')
  }
  await publish.click()
  await expect(page.getByRole('heading', { name: 'Clasificación' })).toBeVisible()
  await expect(page.getByRole('heading', { name:'Tester' })).toBeVisible()
  await expect(page.getByText('1 de 28 aciertos')).toBeVisible()
  await expect(page.getByRole('radio')).toHaveCount(0)
  await page.locator('summary').filter({hasText:'Luna'}).click()
  const votes = page.getByLabel('Pronósticos de Luna')
  await votes.selectOption('Fallo')
  await expect(page.getByRole('region', {name:'Resultados de la porra'}).getByText('El director', {exact:true})).toBeVisible()
  await expect(page.getByText('Goya para 5 minutos más')).toBeVisible()
  await votes.selectOption('Sin voto')
  await expect(page.getByText('Sin pronóstico', {exact:true}).filter({visible:true})).toHaveCount(27)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
  expect(writes).toHaveLength(1)
  expect(writes[0].payload.winners).toEqual(Object.fromEntries(demo.categories.map(cat => [cat.key,'1'])))
})

test('Goya: muestra el podio, los empates y el detalle de los aciertos', async ({page,db}, testInfo) => {
  await mockPorra(page, db, true)
  const winners = Object.fromEntries(demo.categories.map(c => [c.key,'1']))
  const edition = { ...demo, closes_at: '2000-01-01T00:00:00Z', published_at:'2000-01-02T00:00:00Z', winners }
  const headers = { 'access-control-allow-origin': '*' }
  const participant = (place, username, points) => ({
    place, username, points, picks: Object.fromEntries(demo.categories.map((c,i) => [c.key, i < points ? '1' : '2']))
  })
  const ranking = [participant(1,'Clara',24), participant(2,'Marcos',21), participant(3,'Luna',18), participant(3,'Pablo',18)]
  await page.route('**/rest/v1/award_prediction_editions?*', route => route.fulfill({ json:[edition], headers }))
  await page.route('**/rest/v1/rpc/award_prediction_results', route => route.fulfill({ json:ranking, headers }))
  await page.goto('/porras')
  const results = page.getByRole('region', {name:'Resultados de la porra'})
  await expect(results.getByRole('heading', {name:'Clara'})).toBeVisible()
  await expect(results.getByText('24 de 28 aciertos')).toBeVisible()
  await expect(results.locator('summary')).toHaveText([/1ºClara.*24\/28/, /2ºMarcos.*21\/28/, /3ºLuna.*18\/28/, /3ºPablo.*18\/28/])
  await results.screenshot({path:testInfo.outputPath('clasificacion-simulada.png')})
  await results.locator('summary').first().click()
  await results.getByLabel('Pronósticos de Clara').selectOption('Acierto')
  await expect(results.getByText('Acierto',{exact:true}).filter({visible:true})).toHaveCount(24)
  ranking[1] = participant(1, 'Marcos', 24)
  await page.reload()
  await expect(results.getByText('Primer puesto compartido')).toBeVisible()
  await expect(results.getByRole('heading', {name:'Clara · Marcos'})).toBeVisible()
})

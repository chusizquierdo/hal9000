import { readFileSync } from 'node:fs'
import { test, expect } from './fixture.mjs'

test.use({ member: 'admin' })
const demo = JSON.parse(readFileSync(new URL('../../src/data/goya2027.json', import.meta.url), 'utf8'))

async function mockPorra(page, db, closed = false, closesAt = '2099-12-31T23:59:59Z') {
  const edition = { ...structuredClone(demo), closes_at: closed ? '2000-01-01T00:00:00Z' : closesAt, published_at: null, winners: null }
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
    if (!edition.published_at) return route.fulfill({json:[
      {username:'Luna', picks:{pelicula:'2'}, mine:false},
      {username:'Tester', picks, mine:true}
    ], headers})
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
  await page.getByRole('link', {name:/Premios Goya.*Participar en la porra/}).click()
  await expect(page).toHaveURL('/porras/goya')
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
  await page.goto('/porras/goya')
  await expect(page.getByRole('heading', {name:'Votación cerrada'})).toBeVisible()
  await expect(page.getByText('Esperando resultados')).toBeVisible()
  await expect(page.locator('fieldset, input[type=radio]')).toHaveCount(0)
  await expect(page.getByRole('combobox')).toHaveCount(0)
  await expect(page.getByRole('heading', { name:'Clasificación' })).toHaveCount(0)
  await page.getByText('Introducir resultados oficiales').click()
  await expect(page.getByRole('button', { name: 'Guardar mi pronóstico' })).toHaveCount(0)
  const publish = page.getByRole('button', { name: 'Publicar resultados' })
  await expect(publish).toBeDisabled()
  for (const cat of demo.categories) {
    await page.getByRole('combobox', { name: cat.label, exact: true }).selectOption('1')
  }
  await publish.click()
  await expect(page.getByRole('heading', { name: 'Clasificación', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name:'Tester' })).toBeVisible()
  await expect(page.getByText('1 de 28 aciertos')).toBeVisible()
  await expect(page.getByText('Esperando resultados')).toHaveCount(0)
  await expect(page.getByText('Ver mi pronóstico', {exact:false})).toHaveCount(0)
  await expect(page.getByRole('radio')).toHaveCount(0)
  await page.locator('summary').filter({hasText:'Luna'}).click()
  const votes = page.getByLabel('Pronósticos de Luna')
  await votes.selectOption('Fallo')
  await expect(page.getByRole('region', {name:'Resultados de la porra'}).getByText('El director', {exact:true})).toBeVisible()
  await expect(page.getByText('Premio para 5 minutos más')).toBeVisible()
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
  await page.goto('/porras/goya')
  const results = page.getByRole('region', {name:'Resultados de la porra'})
  await expect(results.getByRole('heading', {name:'Clara'})).toBeVisible()
  await expect(results.getByText('24 de 28 aciertos')).toBeVisible()
  await expect(results.locator('summary')).toHaveText([/Ver pronóstico ganador/, /2ºMarcos.*21\/28/, /3ºLuna.*18\/28/, /3ºPablo.*18\/28/])
  await results.screenshot({path:testInfo.outputPath('clasificacion-simulada.png')})
  await results.locator('summary').first().click()
  await results.getByLabel('Pronósticos de Clara').selectOption('Acierto')
  await expect(results.getByText('Acierto',{exact:true}).filter({visible:true})).toHaveCount(24)
  ranking[1] = participant(1, 'Marcos', 24)
  await page.reload()
  await expect(results.getByText('Primer puesto compartido')).toBeVisible()
  await expect(results.getByRole('heading', {name:'Clara · Marcos'})).toBeVisible()
})

test('Goya: al llegar la hora sin recargar se pueden consultar los votos guardados', async ({page,db}) => {
  await page.clock.install({time:new Date('2027-02-06T17:55:00Z')})
  const writes = await mockPorra(page, db, false, '2027-02-06T18:00:00Z')
  await page.goto('/porras/goya')
  const film = page.getByRole('group', {name:'Mejor película', exact:true})
  await film.getByRole('radio', {name:'5 minutos más'}).check()
  await page.getByRole('button', {name:'Guardar mi pronóstico'}).click()
  await expect(page.getByText('Pronóstico guardado.', {exact:false})).toBeVisible()
  await film.getByRole('radio', {name:'La bola negra'}).check()
  await page.clock.fastForward(301000)
  await expect(page.getByText('Esperando resultados')).toBeVisible()
  await expect(page.locator('fieldset, input[type=radio]')).toHaveCount(0)
  await expect(page.getByRole('button', {name:'Guardar mi pronóstico'})).toHaveCount(0)
  const waiting = page.getByRole('region', {name:'Votación cerrada'})
  await waiting.getByText('Ver mi pronóstico · 1 de 28').click()
  await expect(waiting.getByText('5 minutos más')).toBeVisible()
  await expect(waiting.getByText('La bola negra')).toHaveCount(0)
  expect(writes).toHaveLength(1)

  // Un administrador publica desde otra sesión mientras esta página sigue abierta.
  const winners = Object.fromEntries(demo.categories.map(c => [c.key,'1']))
  await page.route('**/rest/v1/award_prediction_editions?*', route => route.fulfill({
    json: [{...demo, winners, published_at:'2027-02-06T18:00:10Z'}],
    headers: {'access-control-allow-origin':'*'}
  }))
  await page.route('**/rest/v1/rpc/award_prediction_results', route => route.fulfill({
    json:[{place:1, username:'Tester', points:1, picks:{pelicula:'1'}}],
    headers:{'access-control-allow-origin':'*'}
  }))
  await page.clock.fastForward(61000)
  await expect(page.getByRole('heading', {name:'Tester'})).toBeVisible()
  await expect(waiting).toHaveCount(0)
  await expect(page.locator('fieldset, input[type=radio]')).toHaveCount(0)
  await expect(page).toHaveURL(/\/porras\/goya$/)
})

test('Óscar y Emmy guardan los votos de cada porra por separado', async ({page, db}) => {
  const headers = {'access-control-allow-origin':'*'}
  const ballots = new Map()
  const editions = ['oscars', 'emmys'].map(name => ({
    ...demo, slug: name + '-2027', title: name + ' 2027', closes_at: '2099-12-31T23:59:59Z',
    categories: [{key:'categoria', label:'Categoría ' + name, nominees:[{key:'1', name:'Obra ' + name}]}]
  }))
  await page.route('**/rest/v1/award_prediction_editions?*', route => {
    const filter = new URL(route.request().url()).searchParams.get('slug')
    return route.fulfill({ json:[demo, ...editions].filter(item => filter.includes(item.slug)), headers })
  })
  await page.route('**/rest/v1/award_prediction_ballots?*', route => {
    const req = route.request()
    if (req.method() === 'POST') {
      const { edition_slug, user_id, picks } = req.postDataJSON()
      expect(user_id).toBe(db.user.id)
      ballots.set(edition_slug, picks)
      return route.fulfill({ status:201, body:'', headers })
    }
    const slug = new URL(req.url()).searchParams.get('edition_slug').slice(3)
    const picks = ballots.get(slug)
    return route.fulfill({json:picks ? [{picks}] : [], headers})
  })
  await page.goto('/porras')
  for (const [path, title] of [['oscars', 'Premios Óscar'], ['emmys', 'Premios Emmy']]) {
    await page.getByRole('link', {name:new RegExp(title)}).click()
    await expect(page).toHaveURL('/porras/' + path)
    await expect(page.getByRole('group')).toHaveCount(1)
    const radio = page.getByRole('radio', {name:'Obra ' + path})
    await expect(radio).toBeEnabled()
    await expect(radio).not.toBeChecked()
    await radio.check()
    await page.getByRole('button', {name:'Guardar mi pronóstico'}).click()
    await expect(page.getByText('Pronóstico guardado.', {exact:false})).toBeVisible()
    expect(ballots.get(path + '-2027')).toEqual({categoria:'1'})
    await page.getByRole('link', {name:/Todas las porras/}).click()
  }
  expect(ballots.size).toBe(2)
})

test('Goya cambia de estado en el selector al llegar las 18 h de Canarias', async ({page,db}) => {
  await page.clock.install({time:new Date('2027-02-06T17:55:00Z')})
  await mockPorra(page, db, false, demo.closes_at)
  await page.goto('/porras')
  const goya = page.getByRole('link', {name:/Premios Goya/})
  await expect(goya).toContainText('Participar en la porra')
  await page.clock.fastForward(301000)
  await expect(goya).toContainText('Votación cerrada')
})

test.describe('Participante sin permisos de administración', () => {
  test.use({member:true})
  test('Goya: edita hasta el cierre y después consulta los otros pronósticos sin poder publicar', async ({page,db}) => {
    await page.clock.install({time:new Date('2027-02-06T17:55:00Z')})
    const writes = await mockPorra(page, db, false, demo.closes_at)
    const calls = []
    page.on('request', req => { if(req.url().endsWith('rpc/award_prediction_results')) calls.push(req.url()) })
    await page.goto('/porras/goya')
    const save = page.getByRole('button',{name:'Guardar mi pronóstico'})
    for (const title of ['La bola negra','5 minutos más']) {
      await page.getByRole('radio',{name:title, exact:true}).check()
      await save.click()
      await expect(page.getByText('Pronóstico guardado.', {exact:false})).toBeVisible()
    }
    expect(calls).toHaveLength(0)
    await page.clock.fastForward(301000)
    await expect(page.getByText('Esperando resultados')).toBeVisible()
    await expect(page.getByRole('radio')).toHaveCount(0)
    await expect(page.getByText('Introducir resultados oficiales')).toHaveCount(0)
    await page.getByText('Luna · 1 de 28').click()
    await expect(page.getByText('El director', {exact:true})).toBeVisible()
    await expect(page.getByText('Ganador de la porra')).toHaveCount(0)
    await expect(page.getByText('Acierto',{exact:true})).toHaveCount(0)
    expect(writes).toHaveLength(2)
  })
})

test.describe('Visitante', () => {
  test.use({member:false})
  test('Goya: consulta sin votar y solo ve los votos ajenos cuando ya hay resultados', async ({page,db}) => {
    const writes = await mockPorra(page, db)
    const calls = []
    page.on('request', req => { if (/award_prediction_(ballots|results)/.test(req.url())) calls.push(req.url()) })
    await page.goto('/porras/goya')
    await expect(page.getByRole('group')).toHaveCount(28)
    await expect(page.getByRole('radio')).toHaveCount(0)
    await expect(page.getByRole('button',{name:'Inicia sesión',exact:true})).toBeVisible()
    const headers = {'access-control-allow-origin':'*'}
    const edition = {...demo, closes_at:'2000-01-01T10:00:00Z'}
    await page.route('**/rest/v1/award_prediction_editions?*', route=>route.fulfill({json:[edition],headers}))
    await page.reload()
    await expect(page.getByText('Esperando resultados')).toBeVisible()
    await expect(page.locator('main summary')).toHaveCount(0)
    expect(calls).toHaveLength(0)
    edition.published_at = '2000-01-02T10:00:00Z'
    edition.winners = Object.fromEntries(demo.categories.map(c => [c.key,'1']))
    await page.route('**/rest/v1/rpc/award_prediction_results', route => route.fulfill({json:[
      {place:1, username:'Tester', points:1, picks:{pelicula:'1'}},
      {place:2, username:'Luna', points:0, picks:{pelicula:'2'}}
    ],headers}))
    await page.reload()
    await expect(page.getByRole('heading', {name:'Tester'})).toBeVisible()
    await page.getByText('Ver pronóstico ganador').click()
    await expect(page.getByText('5 minutos más',{exact:true})).toBeVisible()
    await expect(page.getByText('Corregir resultados oficiales')).toHaveCount(0)
    expect(writes).toEqual([])
  })
})

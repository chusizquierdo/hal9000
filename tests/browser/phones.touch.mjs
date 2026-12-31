import { test, expect } from './fixture.mjs'

test('menú táctil, búsqueda de una serie, plataformas y vuelta al buscador', async ({page}) => {
  await page.goto('/')
  await page.getByRole('button', {name: 'Explorar'}).tap()
  await page.getByRole('link', {name: '¿Dónde está?', exact: true}).tap()
  const input = page.getByPlaceholder('Busca películas o series...')
  await input.tap()
  await input.fill('Test Series')
  await page.getByRole('button', {name: 'Buscar', exact: true}).tap()
  await page.getByRole('button', {name: /Test Series/}).tap()
  await expect(page).toHaveURL(/\/donde-esta\/tv\/550$/)
  await expect(page.getByRole('heading', {name: 'Test Series'})).toBeVisible()
  await expect(page.getByText('Cine Local')).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/donde-esta$/)
  await expect(input).toBeEditable()
})

test('la reseña de inicio se puede abrir con el dedo y recuperar al volver en modo oscuro', async ({page, db}) => {
  db.media.push({id: 5, api_id: '550', title: 'Fight Club', media_type: 'movie'})
  db.reviews.push({id: 1, media_id: 5, rating: 8, user_id: 'other', created_at: '2026-01-01', comment: 'Reseña de prueba móvil'})
  await page.goto('/')
  const review = page.getByText(/Reseña de prueba móvil/)
  await expect(review).toBeVisible()
  await expect(page.getByText('1999', {exact: true})).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  // La biblioteca enlaza al registro local y la ficha resuelve su identificador de TMDB.
  const [details] = await Promise.all([
    page.waitForRequest(req => new URL(req.url()).searchParams.get('path') === 'movie/550'),
    page.getByRole('heading', {name: 'Fight Club'}).tap()
  ])
  expect(new URL(details.url()).pathname).toBe('/api/tmdb')
  await expect(page).toHaveURL(/\/media\/movie\/5$/)
  await expect(page.getByText('Test synopsis').first()).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL(/\/$/)
  await expect(review).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('compartir mantiene el tipo y el identificador público', async ({page}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', {
    value: async data => { window.shared = data }
  }))
  await page.goto('/media/tv/550')
  await page.getByRole('button', {name:'Compartir ficha'}).tap()
  expect(await page.evaluate(() => window.shared)).toEqual({
    title: 'Test Series', url: new URL('/media/tv/550', page.url()).href
  })
})

test('permite copiar el enlace si el sistema no ofrece compartir', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {value: undefined})
    Object.defineProperty(navigator, 'clipboard', {value: {writeText: async url => { window.copied = url }}})
  })
  await page.goto('/media/movie/550')
  await page.getByRole('button', {name:'Compartir ficha'}).tap()
  await expect(page.getByText('Enlace copiado')).toBeVisible()
  expect(await page.evaluate(() => window.copied)).toBe(new URL('/media/movie/550', page.url()).href)
})

test.describe('Redacción sin recargar la página', () => {
  test.use({member:true})
  test('la desconexión no borra el texto de una reseña', async ({page,context}) => {
    await page.goto('/create')
    await page.getByPlaceholder('Busca películas o series...').fill('Fight Club')
    await page.getByRole('button',{name:'Buscar'}).tap()
    await page.getByText('Fight Club').first().tap()
    const input = page.locator('#review-textarea')
    await input.fill('Mi reseña')
    await context.setOffline(true)
    await expect(page.getByText(/Sin conexión/)).toBeVisible()
    await input.fill('Mi reseña completa')
    await context.setOffline(false)
    await expect(page.getByText(/Sin conexión/)).toHaveCount(0)
    await expect(input).toHaveValue('Mi reseña completa')
  })
})

test.describe('Borradores locales', () => {
  test.use({member:true})
  test('recuperar tras recargar, separar película y serie con igual ID y descartar', async ({page}) => {
    async function select(title) {
      await page.goto('/create')
      await page.getByPlaceholder('Busca películas o series...').fill(title)
      await page.getByRole('button',{name:'Buscar'}).tap()
      await page.getByRole('button',{name:title}).first().tap()
    }
    const input = page.locator('#review-textarea')
    await select('Fight Club')
    await input.fill('Mi borrador')
    await expect(page.getByText(/Borrador guardado/)).toBeVisible()
    await select('Test Series')
    await expect(input).toHaveValue('')
    await select('Fight Club')
    await expect(input).toHaveValue('Mi borrador')
    await page.getByRole('button',{name:'Descartar borrador'}).tap()
    await expect(input).toHaveValue('')
    await select('Fight Club')
    await expect(input).toHaveValue('')
  })
})

test.describe('Cabecera móvil de administración', () => {
  test.use({member:'admin'})
  test('los controles del perfil caben en una fila con la descarga en el menú', async ({page,db}) => {
    db.profile.avatar_url = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="royalblue"/><text x="16" y="22" text-anchor="middle" fill="white">T</text></svg>')
    await page.goto('/')
    const avatar = page.getByAltText('User Avatar', {exact:true})
    await expect(avatar).toBeVisible()
    const theme = page.locator('header .hal-actions button.hal-icon')
    await avatar.tap()
    await expect(page.getByRole('button',{name:/Descargar app para Android/})).toBeVisible()
    await avatar.tap()
    for (const dark of [false,true]) {
      if (dark) await theme.click()
      for (const width of [320,375,390,430]) {
        await page.setViewportSize({width,height:812})
        const layout = await theme.evaluate(button => {
          const actions = button.parentElement
          const row = actions.parentElement
          const edge = row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight)
          const controls = [...actions.children].filter(el=>el.offsetWidth).map(el => el.getBoundingClientRect())
          return {gap:Math.abs(edge-controls.at(-1).right), centers:controls.map(r=>Math.round(r.top+r.height/2))}
        })
        expect(layout.gap).toBeLessThan(1)
        expect(layout.centers).toHaveLength(3)
        expect(new Set(layout.centers).size).toBe(1)
        if (width === 375) await page.locator('header').screenshot({path:test.info().outputPath('cabecera-'+dark+'.png')})
      }
    }
  })
})

test.describe('Descarga del APK', () => {
  test.use({member:'admin'})
  test('muestra la espera y permite cerrar el diálogo en móvil', async ({page}) => {
    await page.goto('/')
    let release
    const wait = new Promise(resolve => { release = resolve })
    await page.route('**/api/android?*',async route => {
      if (route.request().url().endsWith('part=0')) await wait
      await route.fulfill({body:'apk',headers:{'X-APK-Parts':'2'}})
    })
    await page.getByRole('button',{name:'Perfil de Tester'}).tap()
    await page.getByRole('button',{name:/Descargar app para Android/}).tap()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText(/1 de 2 partes recibidas/)).toBeVisible()
    release()
    await expect(dialog.getByRole('link')).toBeVisible()
    await dialog.getByRole('button',{name:'Cerrar'}).tap()
    await expect(dialog).toHaveCount(0)
  })
})

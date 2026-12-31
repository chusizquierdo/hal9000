import { test, expect } from './fixture.mjs'

test.use({ member: 'admin' })

test('Premios enlaza las dos secciones desde la navegación principal', async ({ page }) => {
  await page.goto('/')
  const mobile = page.viewportSize().width <= 1050
  await page.getByRole('button',{name:mobile?'Más':'Comunidad',exact:true}).click()
  await page.getByRole('link',{name:'Premios y porras'}).click()
  await expect(page).toHaveURL(/\/porras$/)

  const nav = page.getByRole('navigation', { name: 'Secciones de premios' })
  await expect(nav.getByRole('link', { name: 'Porras', exact: true })).toHaveAttribute('aria-current', 'page')
  await nav.getByRole('link', { name: 'Histórico de los Óscar' }).click()
  await expect(page).toHaveURL(/\/oscars$/)
  await expect(nav.getByRole('link', { name: 'Histórico de los Óscar' })).toHaveAttribute('aria-current', 'page')
  if (mobile) await expect(page.getByRole('button', { name: 'Más',exact:true })).toHaveAttribute('data-active','true')

  await page.reload()
  await expect(nav.getByRole('link', { name: 'Histórico de los Óscar' })).toHaveAttribute('aria-current', 'page')
  await nav.getByRole('link', { name: 'Porras', exact: true }).click()
  await expect(page).toHaveURL(/\/porras$/)
})

test('el histórico respeta el selector de tema de HAL9000', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('hal9000.theme', 'light'))
  await page.goto('/oscars')
  const heading = page.getByRole('heading', { name: 'Histórico de los Óscar', exact: true })
  await expect(heading).toBeVisible()
  const lightColor = await heading.evaluate(element => getComputedStyle(element).color)
  await page.getByRole('button', { name: 'Modo oscuro', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect.poll(() => heading.evaluate(element => getComputedStyle(element).color)).not.toBe(lightColor)
})

test('la vista previa de la porra muestra 28 categorías sin activar Supabase', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-02-06T17:00:00Z'))
  const calls = []
  page.on('request', request => {
    if (/\/rest\/v1\/award_prediction_/.test(request.url())) calls.push(request.method())
  })
  await page.goto('/porras')
  await page.getByRole('link', {name:/Premios Goya/}).click()
  await expect(page).toHaveURL('/porras/goya')
  await expect(page.getByRole('heading', { name: 'Goya 2027', exact: true })).toBeVisible()
  await expect(page.getByText('Vista previa de los nominados.', { exact: false })).toBeVisible()
  await expect(page.getByRole('group')).toHaveCount(28)
  await expect(page.getByRole('group', { name: 'Mejor película', exact: true }).getByText('La bola negra', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar mi pronóstico', exact: true })).toHaveCount(0)
  expect(calls).toEqual([])
})

test('Porras muestra los tres logotipos y cada premio tiene su propia página', async ({page}, testInfo) => {
  await page.goto('/porras')
  const chooser = page.getByRole('region', {name:'Porras de cine y televisión'})
  await expect(chooser.getByRole('link')).toHaveCount(3)
  await expect(chooser.locator('img')).toHaveCount(3)
  await chooser.locator('img').evaluateAll(images => Promise.all(images.map(image => image.decode())))
  await expect(page.locator('fieldset')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
  await page.screenshot({path:testInfo.outputPath('porras.png'), fullPage:true})
  for (const [path, name] of [['oscars', 'Premios Óscar'], ['emmys', 'Premios Emmy']]) {
    await chooser.getByRole('link', {name:new RegExp(name)}).click()
    await expect(page).toHaveURL('/porras/' + path)
    await expect(page.getByRole('heading', {name:name + ' 2027'})).toBeVisible()
    await expect(page.getByText('Pendiente de nominaciones')).toBeVisible()
    await expect(page.getByRole('link', {name:'Porras', exact:true})).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('fieldset')).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', {name:name + ' 2027'})).toBeVisible()
    await page.getByRole('link', {name:/Todas las porras/}).click()
    await expect(chooser).toBeVisible()
  }
})

for (const member of [false, true, 'admin']) {
  test.describe(member === 'admin' ? 'Administrador' : member ? 'Cuenta registrada' : 'Sin sesión', () => {
    test.use({ member })

    test('Premios es la cuarta opción y Encuestas queda oculto incluso por URL', async ({ page }) => {
      const requests = []
      page.on('request', request => {
        if (/\/(PollsView-|polls\?|poll_options\?|user_votes\?)/.test(request.url())) requests.push(request.url())
      })
      await page.clock.setFixedTime(new Date('2027-01-02T18:00:00Z'))
      await page.goto('/polls')
      await expect(page).toHaveURL('/')
      await page.getByRole('button',{name:page.viewportSize().width<=1050?'Más':'Comunidad',exact:true}).click()
      await expect(page.getByRole('button', { name: 'Encuestas' })).toHaveCount(0)
      const awards = page.getByRole('link', {name:'Premios y porras', exact:true})
      await expect(awards).toBeVisible()
      expect(await awards.evaluate(el => Array.from(el.parentElement.children).indexOf(el))).toBe(3)
      await awards.click()
      await expect(page.getByRole('heading', {name:'Porras de cine y televisión'})).toBeVisible()
      await page.getByRole('link', {name:/Premios Goya/}).click()
      await expect(page.getByRole('heading', {name:'Goya 2027'})).toBeVisible()
      await page.goto('/oscars')
      await expect(page.getByRole('heading', {name:'Histórico de los Óscar'})).toBeVisible()
      expect(requests).toEqual([])
    })
  })
}

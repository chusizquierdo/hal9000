import { test, expect } from './fixture.mjs'

test.use({ member: 'admin' })

test('Premios enlaza las dos secciones desde el menú de administración', async ({ page }) => {
  await page.goto('/')
  const mobile = page.viewportSize().width < 768
  if (mobile) await page.getByRole('button', { name: /Sección:/ }).click()
  await page.getByRole('button', { name: 'Premios', exact: true }).click()
  await expect(page).toHaveURL(/\/porras$/)

  const nav = page.getByRole('navigation', { name: 'Secciones de premios' })
  await expect(nav.getByRole('link', { name: 'Porras', exact: true })).toHaveAttribute('aria-current', 'page')
  await nav.getByRole('link', { name: 'Histórico de los Óscar' }).click()
  await expect(page).toHaveURL(/\/oscars$/)
  await expect(nav.getByRole('link', { name: 'Histórico de los Óscar' })).toHaveAttribute('aria-current', 'page')
  if (mobile) await expect(page.getByRole('button', { name: 'Sección: Premios' })).toBeVisible()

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

test('la vista previa de la porra muestra siete categorías sin activar Supabase', async ({ page }) => {
  const calls = []
  page.on('request', request => {
    if (/\/rest\/v1\/award_prediction_/.test(request.url())) calls.push(request.method())
  })
  await page.goto('/porras')
  await expect(page.getByRole('heading', { name: 'Goya 2027', exact: true })).toBeVisible()
  await expect(page.getByText('Vista previa de los nominados.', { exact: false })).toBeVisible()
  await expect(page.getByRole('group')).toHaveCount(7)
  await expect(page.getByRole('group', { name: 'Mejor película', exact: true }).getByText('La bola negra', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar mi pronóstico', exact: true })).toHaveCount(0)
  expect(calls).toEqual([])
})

for (const member of [false, true]) {
  test.describe(member ? 'Cuenta sin permisos' : 'Sin sesión', () => {
    test.use({ member })

    test('Premios queda oculto y los enlaces directos vuelven al inicio sin cargar datos', async ({ page }) => {
      const requests = []
      page.on('request', request => {
        if (/\/(AwardPredictions-|OscarArchive-|historic_oscars|award_prediction_)/.test(request.url())) {
          requests.push(request.url())
        }
      })
      for (const route of ['/porras', '/oscars']) {
        await page.goto(route)
        await expect(page).toHaveURL('/')
        await expect(page.getByRole('heading', { name: 'Feed de Reseñas' })).toBeVisible()
        if (page.viewportSize().width < 768) await page.getByRole('button', { name: /Sección:/ }).click()
        await expect(page.getByRole('button', { name: 'Encuestas' })).toBeVisible()
        await expect(page.getByRole('button', { name: /Premios/ })).toHaveCount(0)
        await expect(page.getByRole('navigation', { name: 'Secciones de premios' })).toHaveCount(0)
      }
      expect(requests).toEqual([])
    })
  })
}

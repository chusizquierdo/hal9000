import {test, expect} from './fixture.mjs'

test('la felicitación solo acompaña al feed y cabe en pantalla', async ({page}, testInfo) => {
  await page.clock.setFixedTime(new Date('2026-12-24T11:00:00Z'))
  const greeting = page.getByText('¡Felices fiestas!')
  for (const path of ['/', '/feed']) {
    await page.goto(path)
    await expect(greeting).toBeVisible()
    if (path === '/') await greeting.locator('../..').screenshot({path:testInfo.outputPath('navidad.png')})
    await expect(page.getByText('Últimas reseñas')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
  }
  await page.goto('/rankings')
  await expect(page.getByText('Mejores Valoradas')).toBeVisible()
  await expect(greeting).toHaveCount(0)
  await page.clock.setFixedTime(new Date('2027-01-07T11:00:00Z'))
  await page.goto('/')
  await expect(page.getByText('Últimas reseñas')).toBeVisible()
  await expect(greeting).toHaveCount(0)
})

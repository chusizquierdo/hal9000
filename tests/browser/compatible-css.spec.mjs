import {test, expect} from './fixture.mjs'

for (const legacy of [true, false]) {
  test('cabecera móvil con CSS ' + (legacy ? 'compatible' : 'moderno'), async ({page}) => {
    await page.setViewportSize({width:360,height:720})
    if (legacy) await page.addInitScript(() => { delete window.CSSLayerBlockRule })
    await page.goto('/')
    const sheet = page.locator('link[rel="stylesheet"]').first()
    await expect(sheet).toHaveAttribute('href',legacy ? /compatible-/ : /index-/)
    if (legacy) {
      const css = await page.evaluate(() => Array.from(document.styleSheets[0].cssRules, rule => rule.cssText).join(''))
      expect(css).not.toContain('@layer')
    }
    const menu = page.getByRole('button',{name:/Sección: Biblioteca/})
    await expect(menu).toBeVisible()
    await expect(page.locator('header nav > div').first()).toHaveCSS('display','flex')
    expect((await menu.locator('svg').first().boundingBox()).width).toBeLessThan(32)
    await page.getByRole('button',{name:'Modo oscuro'}).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    await menu.click()
    await expect(page.getByRole('button',{name:'¿Dónde está?',exact:true})).toBeVisible()
  })
}

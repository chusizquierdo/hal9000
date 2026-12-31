import { readFileSync } from 'node:fs'
import { test, expect } from './fixture.mjs'

const sample = Buffer.from('APK de prueba')
const download = page => page.getByRole('button', {name:/Descargar app para Android/})

test('visitante sin enlace de Android', async ({page}) => {
  await page.goto('/')
  await expect(page.getByRole('button', {name:'Iniciar Sesión'})).toBeVisible()
  await expect(download(page)).toHaveCount(0)
})

test.describe('cuenta estándar', () => {
  test.use({member:true})
  test('el perfil cargado no muestra la descarga', async ({page}) => {
    await page.goto('/')
    await expect(page.getByRole('button', {name:'Perfil de Tester', exact:true})).toBeVisible()
    await page.getByRole('button',{name:'Perfil de Tester'}).click()
    await expect(download(page)).toHaveCount(0)
  })
})

test.describe('administración', () => {
  test.use({member:'admin'})
  test('descarga de Android desde el perfil', async ({page}) => {
    await page.goto('/')
    await expect(page.getByRole('button', {name:'Perfil de Tester', exact:true})).toBeVisible()
    await page.getByRole('button',{name:'Perfil de Tester'}).click()
    const link = download(page)
    const requested = []
    await page.route('**/api/android?*', route => {
      const part = Number(new URL(route.request().url()).searchParams.get('part'))
      requested.push([part, route.request().headers().authorization])
      return route.fulfill({body: part ? sample.subarray(4) : sample.subarray(0,4), headers:{'X-APK-Parts':'2'}})
    })
    await expect(link).toBeVisible()
    expect(await link.evaluate(el => !!el.closest('.profile-menu'))).toBe(true)
    await page.getByRole('button', {name:'Modo claro'}).click()
    const pending = page.waitForEvent('download', {timeout:8000})
    await link.click()
    if (await page.evaluate(() => /iPhone|iPad|iPod/.test(navigator.userAgent))) {
      const dialog = page.getByRole('dialog')
      await expect(dialog.getByText(/solo se instala en Android/)).toBeVisible()
      await dialog.getByRole('link',{name:'Guardar APK'}).click()
    }
    const file = await pending
    expect(requested.sort()).toEqual([[0,'Bearer local'],[1,'Bearer local']])
    expect(file.suggestedFilename()).toBe('HAL9000-prueba.apk')
    expect(readFileSync(await file.path()).equals(sample)).toBe(true)
  })
})

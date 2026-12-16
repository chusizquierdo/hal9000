import { existsSync, readFileSync } from 'node:fs'
import { test, expect } from './fixture.mjs'

const apk = new URL('../../android/app/build/outputs/apk/debug/app-debug.apk', import.meta.url)
const download = page => page.getByRole('link', {name:/Descargar app para Android/})

test('visitante sin enlace de Android', async ({page}) => {
  await page.goto('/')
  await expect(page.getByRole('button', {name:'Iniciar Sesión'})).toBeVisible()
  await expect(download(page)).toHaveCount(0)
})

test.describe('cuenta estándar', () => {
  test.use({member:true})
  test('el perfil cargado no muestra la descarga', async ({page}) => {
    await page.goto('/')
    await expect(page.getByRole('button', {name:'T', exact:true})).toBeVisible()
    await expect(download(page)).toHaveCount(0)
  })
})

test.describe('administración', () => {
  test.use({member:'admin'})
  test('descarga de Android junto al selector de tema', async ({page}) => {
    await page.goto('/')
    await expect(page.getByRole('button', {name:'T', exact:true})).toBeVisible()
    const link = download(page)
    if (!existsSync(apk)) {
      await expect(link).toHaveCount(0)
      return
    }
    await expect(link).toBeVisible()
    expect(await link.evaluate(el => el.previousElementSibling.matches('.theme-toggle'))).toBe(true)
    await page.getByRole('button', {name:'Modo oscuro'}).click()
    const pending = page.waitForEvent('download', {timeout:8000})
    await link.click()
    const file = await pending
    expect(file.suggestedFilename()).toBe('HAL9000-prueba.apk')
    expect(readFileSync(await file.path()).equals(readFileSync(apk))).toBe(true)
  })
})

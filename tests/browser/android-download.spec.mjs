import { existsSync, readFileSync } from 'node:fs'
import { test, expect } from './fixture.mjs'

const apk = new URL('../../android/app/build/outputs/apk/debug/app-debug.apk', import.meta.url)
test('descarga de Android junto al selector de tema', async ({page}) => {
  await page.goto('/')
  const link = page.getByRole('link', {name:/Descargar app para Android/})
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

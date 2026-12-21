import { test, expect } from './fixture.mjs'

const classic = { id: 238, title: 'El padrino', vote_count: 20000, vote_average: 8.7, release_date: '1972-03-14', genre_ids: [18, 80] }
const recent = { id: 1, title: 'Batman: El ocaso del Caballero Oscuro - Primera parte', vote_count: 560, vote_average: 9, release_date: '2026-01-01', genre_ids: [16, 28, 12, 18] }

test('Tops pondera la nota y mantiene la media real, los votos y el género', async ({page}) => {
  await page.route('**/api/tmdb?*', route => {
    const params = new URL(route.request().url()).searchParams
    if (params.get('path') !== 'discover/movie') return route.fallback()
    const results = params.get('with_genres') === '16' ? [recent]
      : params.get('vote_count.gte') === '10000' ? [classic] : [recent]
    return route.fulfill({ json: { results, total_pages: 1 } })
  })
  await page.goto('/rankings')
  const rows = page.getByRole('listitem').filter({has:page.getByRole('button')})
  await expect(rows.first()).toContainText('El padrino')
  await expect(rows.first()).toContainText('8,62')
  await expect(rows.first()).toContainText('TMDB 8,7 · 20.000 votos')
  await expect(rows.nth(1)).toContainText('7,72')
  await expect(rows).toHaveCount(2)
  await page.getByLabel('Género').selectOption('16')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Batman')
})

test('Tops muestra 200 películas en ocho páginas sin repetir consultas', async ({page}) => {
  const requests = []
  await page.route('**/api/tmdb?*', route => {
    const params = new URL(route.request().url()).searchParams
    if (params.get('path') !== 'discover/movie') return route.fallback()
    requests.push(route.request().url())
    const offset = (Number(params.get('page')) - 1) * 20
    const results = Array.from({length:20}, (_, i) => {
      const id = offset + i + 1
      return {id, title: 'Película ' + id, vote_average: 9 - id / 100, vote_count: 15000}
    })
    return route.fulfill({ json: { results, total_pages: 10 } })
  })
  await page.goto('/rankings')
  const rows = page.locator('ol li')
  const nav = page.getByRole('navigation', {name:'Páginas del ranking'}).first()
  await expect(page.getByText('Puestos 1–25 de 200')).toBeVisible()
  const initial = requests.length
  await expect(rows).toHaveCount(25)
  await nav.getByRole('button', {name:'Página 3'}).click()
  await expect(rows.first()).toContainText('#51')
  await expect(rows.last()).toContainText('Película 75')
  await nav.getByRole('button', {name:'Siguiente página'}).click()
  await expect(rows.last()).toContainText('#100')
  await nav.getByRole('button', {name:'Página 8'}).click()
  await expect(page.getByText('Puestos 176–200 de 200')).toBeVisible()
  await expect(rows.last()).toContainText('#200')
  await expect(rows.last()).toContainText('Película 200')
  await expect(nav.getByRole('button', {name:'Siguiente página'})).toBeDisabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
  await nav.getByRole('button', {name:'Página 1'}).click()
  await expect(page.getByText('Puestos 1–25 de 200')).toBeVisible()
  expect(requests.length).toBe(initial)
  expect(new Set(requests).size).toBe(requests.length)
})

test('Taquilla enseña importes en USD sin estrellas ni votos y permite ampliar el top', async ({page}) => {
  const details = {
    'movie/1': { ...recent, revenue: 1234567890 },
    'movie/238': { ...classic, revenue: 2345678901 },
    'movie/2': { id: 2, title: 'Sin importe', revenue: 0 },
    'movie/3': { id: 3, title: 'Otra película', revenue: 987654321 },
  }
  await page.route('**/api/tmdb?*', route => {
    const params = new URL(route.request().url()).searchParams
    const path = params.get('path')
    if (params.get('sort_by') === 'revenue.desc') {
      const results = params.get('page') === '1' ? [recent, classic, {id: 2}] : [{id: 3}]
      return route.fulfill({ json: { results, total_pages: 2 } })
    }
    if (details[path]) return route.fulfill({ json: details[path] })
    return route.fallback()
  })
  await page.goto('/rankings')
  await page.getByRole('button', { name: /Ver Taquilla/ }).click()
  const list = page.locator('ol').filter({hasText:'El padrino'})
  await expect(list.locator('li').first()).toContainText('2.345.678.901 USD')
  await expect(list.locator('li').last()).toContainText('1.234.567.890 USD')
  await expect(list).not.toContainText(/★|votos|Sin importe/)
  await expect(page.getByText(/lista está incompleta/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
  await page.getByRole('button', { name: 'Ver más películas' }).click()
  await expect(list.locator('li')).toHaveCount(3)
  await expect(list.locator('li').last()).toContainText('987.654.321 USD')
  await expect(page.getByRole('button', { name: 'Ver más películas' })).toHaveCount(0)
  await page.getByRole('button', {name: /Ver Rankings/}).click()
  await expect(page.getByText(/TMDB 8,4/)).toBeVisible()
})

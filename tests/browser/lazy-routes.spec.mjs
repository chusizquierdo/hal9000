import { test, expect } from './fixture.mjs'

const asset = name => new RegExp(`/assets/${name}-[^/]+\\.js$`)
const gameModule = /\/assets\/(?:QuizGame|PixelGame|TimelineGame|Wordle|SopaLetras|MatchGame)-[^/]+\.js$/

test('the homepage does not fetch game or secondary modules; opening Quiz fetches only Quiz', async ({page}) => {
  const scripts = []
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.endsWith('.js')) scripts.push(path)
  })
  await page.goto('/')
  await expect(page.getByRole('heading', {name:'Feed de Reseñas'})).toBeVisible()
  expect(scripts.some(path => gameModule.test(path))).toBe(false)
  expect(scripts.some(path => asset('Rankings').test(path))).toBe(false)

  if (page.viewportSize().width < 768) await page.getByRole('button', {name:/Sección:/}).click()
  await page.getByRole('button', {name:/Juegos/}).click()
  await page.getByRole('button', {name:/Quiz$/}).click()
  await expect(page).toHaveURL(/\/quiz$/)
  await expect(page.getByRole('heading', {name:'ACCESO DENEGADO'})).toBeVisible()
  expect(scripts.some(path => asset('QuizGame').test(path))).toBe(true)
  expect(scripts.filter(path => gameModule.test(path)).every(path => asset('QuizGame').test(path))).toBe(true)
})

test('anonymous access does not download the review editor', async ({page}) => {
  const scripts = []
  page.on('request', request => scripts.push(new URL(request.url()).pathname))
  await page.goto('/create')
  await expect(page.getByText('Inicia sesión para consultar esta sección.')).toBeVisible()
  expect(scripts.some(path => asset('CreateReviewPage').test(path))).toBe(false)
})

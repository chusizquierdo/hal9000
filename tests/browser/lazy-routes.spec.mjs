import { test, expect } from './fixture.mjs'

const asset = name => new RegExp(`/assets/${name}-[^/]+\\.js$`)
const gameModule = /\/assets\/(?:CinemaChallenges|QuizGame|PixelGame|TimelineGame|Wordle|SopaLetras|MatchGame)-[^/]+\.js$/

test('los visitantes leen las reglas sin descargar el juego y pueden iniciar sesión', async ({page}) => {
  const scripts = []
  page.on('request', request => {
    const path = new URL(request.url()).pathname
    if (path.endsWith('.js')) scripts.push(path)
  })
  await page.goto('/')
  await expect(page.getByRole('heading', {name:'Últimas reseñas'})).toBeVisible()
  expect(scripts.some(path => gameModule.test(path))).toBe(false)
  expect(scripts.some(path => asset('Rankings').test(path))).toBe(false)

  await page.getByRole('button',{name:page.viewportSize().width<=1050?'Más':'Juegos',exact:true}).click()
  await page.getByRole('link',{name:/Quiz$/}).click()
  await expect(page).toHaveURL(/\/quiz$/)
  await expect(page.getByRole('heading', {name:'Cómo jugar'})).toBeVisible()
  expect(scripts.some(path => gameModule.test(path))).toBe(false)
  await page.getByRole('button',{name:'Inicia sesión para jugar'}).click()
  await expect(page.getByPlaceholder('Correo electrónico')).toBeVisible()
})

test.describe('juegos con sesión',()=>{
  test.use({member:true})
  test('el menú de juegos solo carga el juego elegido',async({page})=>{
    const scripts=[]
    page.on('request', request=>scripts.push(new URL(request.url()).pathname))
    await page.goto('/juegos')
    await expect(page.getByRole('heading',{name:'Juegos de cine'})).toBeVisible()
    expect(scripts.some(path=>gameModule.test(path))).toBe(false)
    await page.getByRole('link',{name:'Trivial Quiz',exact:true}).click()
    await expect(page.getByText('Pregunta 1/20')).toBeVisible()
    expect(scripts.filter(path=>gameModule.test(path))).toHaveLength(1)
    expect(scripts.some(path=>asset('QuizGame').test(path))).toBe(true)
  })
})

test('anonymous access does not download the review editor', async ({page}) => {
  const scripts = []
  page.on('request', request => scripts.push(new URL(request.url()).pathname))
  await page.goto('/create')
  await expect(page.getByText('Inicia sesión para consultar esta sección.')).toBeVisible()
  expect(scripts.some(path => asset('CreateReviewPage').test(path))).toBe(false)
})

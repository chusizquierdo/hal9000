import {test, expect} from './fixture.mjs'

test.use({member:'admin'})
const sections = {
  '/': 'Feed de Reseñas', '/feed': 'Feed de Reseñas',
  '/rankings': 'Rankings Globales', '/upcoming': 'No se han encontrado estrenos',
  '/trailers': 'Próximos Tráilers', '/suggestions': 'Mis plataformas',
  '/news': 'Noticias de Cine', '/leaderboard': 'Panel Global de Rankings',
  '/polls': 'No hay encuestas activas', '/blu_ray_library': 'Videoteca Digital',
  '/quiz': 'Trivia System', '/pixel': 'Rostro:', '/timeline': 'Reordenación de vectores cronológicos',
  '/wordle': 'Wordle de Cine', '/soup': 'Selecciona el nivel de dificultad',
  '/match': 'Modo Fácil', '/contact': 'Contactar con el Administrador',
  '/admin-panel': 'Panel de Control Global', '/movie/550': 'Test synopsis',
  '/media/movie/550': 'Test synopsis', '/media/tv/550': 'Test Series',
  '/actor/1': 'Test Actor', '/notifications': 'Estás al día',
  '/my-reviews': 'Tu Biblioteca', '/watchlist': 'Películas Pendientes',
  '/create': 'Escribe algo para empezar', '/settings': 'Configurar Perfil',
  '/update-password': 'Nueva Contraseña', '/donde-esta/tv/550': 'Test Series'
}
for (const [path, content] of Object.entries(sections)) {
  test('contenido '+path, async ({page})=>{
    await page.goto(path)
    await expect(page.getByText(content).first()).toBeVisible()
    const excess=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)
    expect(excess,"Desbordamiento horizontal en "+path).toBeLessThanOrEqual(1)
  })
}

test('crear encuesta sin publicarla', async ({page})=>{
  await page.goto('/polls')
  await page.getByRole('button',{name:/Crear Encuesta/i}).click()
  await page.getByPlaceholder('¿Qué quieres preguntar?').fill('¿Qué vemos?')
  await expect(page.getByPlaceholder('Opción 2')).toBeEditable()
})

test('iniciar sopa de letras', async ({page})=>{
  await page.goto('/soup')
  await page.getByRole('button',{name:/Fácil/i}).click()
  await expect(page.getByText(/Modo: Fácil/i)).toBeVisible()
})

test('seleccionar título y redactar reseña', async ({page})=>{
  await page.goto('/create')
  await page.getByPlaceholder('Busca películas o series...').fill('Fight Club')
  await page.getByRole('button',{name:'Buscar'}).click()
  await page.getByText('Fight Club').first().click()
  await page.locator('#review-textarea').fill('Reseña local')
  await expect(page.locator('#review-textarea')).toHaveValue('Reseña local')
})

test('Pixel limita la búsqueda sin imágenes', async ({page})=>{
  let attempts = 0
  await page.route('**/api/tmdb?**', route=>{
    attempts++
    return route.fulfill({json:{results:[]}})
  })
  await page.goto('/pixel')
  await expect(page.getByText(/No se pudo cargar el rostro/)).toBeVisible()
  expect(attempts).toBe(5)
})

test('navegar del ranking a la biblioteca personal', async ({page})=>{
  await page.goto('/')
  if(page.viewportSize().width < 768) await page.getByRole('button',{name:/Sección:/}).click()
  await page.getByRole('button',{name:/Tops/}).click()
  await expect(page.getByText('Mejores Valoradas')).toBeVisible()
  await page.getByRole('button',{name:'T',exact:true}).click()
  await page.locator('button').filter({hasText:/Mis Reseñas/i}).click({timeout:3000})
  await expect(page.getByText('Tu Biblioteca')).toBeVisible()
  await expect(page.locator('select').first()).toBeVisible()
})

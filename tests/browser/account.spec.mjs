import {test,expect} from './fixture.mjs'

const button=(page,name)=>page.getByRole('button',{name})
async function auth(page,signup=false){
  await page.goto('/')
  await button(page,/Iniciar Sesión/i).click()
  if(signup){
    await button(page,/Regístrate/).click()
    await page.getByPlaceholder('Usuario').fill('Prueba')
  }
  await page.getByPlaceholder('Correo electrónico').fill('tester@example.invalid')
  await page.getByPlaceholder('Contraseña').fill('solo-datos-locales')
}

test('registro simulado con nombre de usuario',async ({page})=>{
  await auth(page,true)
  const signup=page.waitForRequest('**/auth/v1/signup**')
  await button(page,/Crear cuenta/i).click()
  expect((await signup).postDataJSON().data.username).toBe('Prueba')
  await expect(page.getByText('¡Tu cuenta ha sido creada!')).toBeVisible()
  const warning=page.getByRole('alert').filter({hasText:'REVISA TU CARPETA DE SPAM'})
  await expect(warning).toBeVisible()
  await expect(warning).toContainText('Correo no deseado')
  await expect(warning).toContainText('No es spam')
  await button(page,/Volver al inicio/i).click()
  await expect(warning).toHaveCount(0)
  await expect(page.getByPlaceholder('Correo electrónico')).toBeVisible()
})

test('recuperar contraseña muestra el aviso de spam',async ({page})=>{
  await page.goto('/')
  await button(page,/Iniciar Sesión/i).click()
  await button(page,/Olvidaste tu contraseña/i).click()
  await page.getByPlaceholder('Correo electrónico').fill('tester@example.invalid')
  const recover=page.waitForRequest('**/auth/v1/recover**')
  await button(page,/Enviar enlace/i).click()
  expect((await recover).postDataJSON().email).toBe('tester@example.invalid')
  await expect(page.getByText('Solicitud de recuperación recibida.')).toBeVisible()
  const warning=page.getByRole('alert').filter({hasText:'REVISA TU CARPETA DE SPAM'})
  await expect(warning).toBeVisible()
  await expect(warning).toContainText('No es spam')
  await button(page,/Volver al inicio/i).click()
  await expect(warning).toHaveCount(0)
})

test('iniciar sesión, abrir perfil y cerrar sesión',async ({page})=>{
  await auth(page)
  await button(page,/Acceder al Sistema/i).click()
  await button(page,/^T$/).click()
  await button(page,/Cerrar sesión/i).click()
  await expect(button(page,/Iniciar Sesión/i)).toBeVisible()
  expect(await page.evaluate(()=>localStorage.getItem('sb-test-auth-token'))).toBeNull()
})

test.describe('cuenta de prueba',()=>{
  test.use({member:true})
  test('publicar reseña, verla en biblioteca y editarla',async ({page,db})=>{
    await page.goto('/create')
    const query=page.getByPlaceholder('Busca películas o series...')
    await query.fill('Fight Club')
    await query.press('Enter')
    await button(page,/Fight Club/).click()
    await page.locator('#review-textarea').fill('Primera opinión local')
    await button(page,/Publicar y registrar/i).click()
    await expect(page).toHaveURL(/\/$/)
    expect(db.reviews).toMatchObject([{comment:'Primera opinión local',media_id:1,user_id:db.user.id}])
    expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('hal9000.draft.')))).toEqual([])
    await expect(page.getByRole('heading',{name:'Fight Club'})).toBeVisible()
    await expect(page.getByText(/Primera opinión local/)).toBeVisible()
    await expect(page.getByText('1999',{exact:true})).toBeVisible()
    await page.goto('/my-reviews')
    await expect(page.getByText('1999',{exact:true})).toBeVisible()
    await page.getByRole('heading',{name:'Fight Club'}).click()
    await button(page,/Editar mi reseña/).click()
    await page.locator('#review-textarea').fill('Opinión revisada')
    await button(page,/Guardar reseña/).click()
    await expect(page.getByText('Opinión revisada').first()).toBeVisible()
    expect(db.reviews).toMatchObject([{comment:'Opinión revisada'}])
  })

  test('añadir DVD y buscar en videoteca',async ({page,db})=>{
    db.videoteca.push({id:9,user_id:db.user.id,api_id:34,title:'Archivo',format:'bluray',poster_path:'/poster.jpg'})
    await page.goto('/blu_ray_library')
    await button(page,/Añadir película/i).click()
    const search=page.getByPlaceholder(/título de la película a buscar/)
    await search.fill('Fight Club')
    await search.press('Enter')
    await button(page,/^DVD$/).click()
    await expect.poll(()=>db.videoteca.length).toBe(2)
    expect(db.videoteca.find(m=>m.api_id===550).format).toBe('dvd')
    await button(page,/^✕$/).click()
    const filter=page.getByPlaceholder(/buscar dentro/)
    await filter.fill('Otro título')
    await expect(page.locator('[data-index]')).toHaveCount(0)
    await filter.fill('Fight')
    await expect(page.locator('[data-index]')).toHaveCount(1)
  })

  test('quitar un pendiente',async ({page,db})=>{
    db.watchlist.push({id:9,user_id:db.user.id,media_items:{id:5,api_id:550,title:'Fight Club',media_type:'movie',poster_url:'/poster.jpg'}})
    await page.goto('/watchlist')
    await page.getByTitle('Quitar de pendientes').click()
    await expect(page.getByText(/No tienes ninguna película/)).toBeVisible()
    expect(db.watchlist).toHaveLength(0)
  })

  test('editar perfil y comprobar el nombre al recargar',async ({page,db})=>{
    await page.goto('/settings')
    const input=page.getByPlaceholder(/Tu apodo/)
    await expect(input).toHaveValue('Tester')
    await input.fill('Cinéfila')
    await button(page,/Guardar cambios/i).click()
    await expect.poll(()=>db.profile.username).toBe('Cinéfila')
    // Esperar al refresco de la cabecera antes de recargar la página.
    await expect(page.getByRole('button', {name:'C', exact:true})).toBeVisible()
    await page.reload()
    await expect(input).toHaveValue('Cinéfila')
  })

  test('leer notificaciones y marcar todas',async ({page,db})=>{
    db.profile.last_viewed_reviews_at='2025-01-01'
    db.reviews.push({id:77,user_id:'other',media_items:{title:'Estreno local'},comment:'Nueva opinión',created_at:'2026-02-01'})
    await page.goto('/notifications')
    await expect(page.getByText('Nueva opinión')).toBeVisible()
    await button(page,/Marcar todo como leído/).click()
    await expect(page).toHaveURL(/\/$/)
    expect(db.profile.last_viewed_reviews_at).not.toBe('2025-01-01')
  })

  test('enviar sugerencia simulada',async ({page,db})=>{
    await page.goto('/contact')
    await page.locator('textarea').fill('Una sugerencia local de prueba')
    await page.locator('button[type=submit]').click()
    await expect(page).toHaveURL(/\/$/)
    expect(db.writes).toContainEqual({table:'admin_suggestions',method:'POST',body:[{user_id:db.user.id,message:'Una sugerencia local de prueba'}]})
  })
})

test.describe('administración simulada',()=>{
  test.use({member:'admin'})
  test('cambiar de usuarios a buzón',async ({page})=>{
    await page.goto('/admin-panel')
    await page.getByPlaceholder(/Buscar usuario por nombre de cuenta/).fill('Test')
    await button(page,/Sugerencias Recibidas/).click()
    await expect(page.getByPlaceholder(/Filtrar sugerencias/)).toHaveValue('')
    await expect(page.getByText(/No hay sugerencias/)).toBeVisible()
  })
})

test('iniciar sesión desde la ruta privada conserva el destino',async ({page})=>{
  await page.goto('/settings')
  await page.locator('main').getByRole('button',{name:/Iniciar sesión/i}).click()
  await page.getByPlaceholder('Correo electrónico').fill('tester@example.invalid')
  await page.getByPlaceholder('Contraseña').fill('solo-datos-locales')
  await button(page,/Acceder al Sistema/i).click()
  await expect(page.getByPlaceholder('Tu apodo en la plataforma')).toHaveValue('Tester')
  await expect(page).toHaveURL(/settings$/)
})

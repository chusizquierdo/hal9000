import { test, expect } from './fixture.mjs'

async function mock(page,db) {
  const debate = {id:'one',topic:'Actrices',title:'¿Quién es la mejor actriz?',created_at:'2026-01-01'}
  const candidates = [{id:'first',name:'Penélope Cruz',votes:1,tmdb_id:955, voted:false}]
  const comments = []
  await page.route(/https:\/\/test.invalid\/rest\/v1\/(rpc\/)?debate/,async route => {
    const req = route.request()
    const method = req.method()
    const url = new URL(req.url())
    const table = url.pathname.split('/').pop()
    const body = req.postData() && req.postDataJSON()
    const send = json => route.fulfill({ json,headers:{'access-control-allow-origin':'*'} })
    if (table === 'debates') {
      if (method === 'GET') return send([debate])
      if (method === 'PATCH') Object.assign(debate,body,{closed_at:new Date().toISOString()})
      if (method === 'POST') Object.assign(debate,body)
      return send(debate)
    }
    if (table === 'debate_results') {
      expect(body.target).toBe('one')
      return send({candidates, comments, participants:candidates.some(c=>c.voted)?2:1})
    }
    if (table === 'debate_candidates') candidates.push({...body,id:String(candidates.length),votes:0,voted:false})
    if (table === 'debate_votes') {
      const c = candidates.find(c=>c.id === (body?.candidate_id || url.searchParams.get('candidate_id').slice(3)))
      c.voted = method === 'POST'
      c.votes += c.voted ? 1 : -1
    }
    if (table === 'debate_comments') {
      if (method === 'PATCH') {
        const c = comments.find(c=> 'eq.'+c.id === url.searchParams.get('id'))
        Object.assign(c,body)
        return send(c)
      }
      comments.push({...body,id:String(comments.length),created_at:'2026-01-02',likes:0,author_id:db.user.id,username:'Tester'})
    }
    if (table === 'debate_comment_likes') Object.assign(comments[0],{likes:1,liked:true})
    return send({})
  })
}

test('debate público, acceso desde el menú y modo oscuro',async ({page,db})=>{
  await mock(page,db)
  await page.goto('/')
  if(page.viewportSize().width<768) await page.getByRole('button',{name:/Sección:/}).click()
  await page.getByRole('button',{name:'Debates de cine'}).click()
  await expect(page.getByRole('link',{name:/Penélope/})).toHaveAttribute('href','/actor/955')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','100')
  await expect(page.getByText('Crear debate')).toHaveCount(0)
  await page.getByRole('button',{name:'Modo oscuro'}).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  await expect(page.getByRole('heading',{name:'Debates de cine'})).toHaveCSS('color','rgb(241, 245, 251)')
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
  await page.getByText('Votar',{exact:true}).click()
  await expect(page.locator('input[type=email]').first()).toBeVisible()
})

test.describe('participación',()=>{
  test.use({member:true})
  test('duplicados, TMDB, voto múltiple y retirada',async ({page,db})=>{
    await mock(page,db)
    await page.goto('/debates')
    const button = name => page.getByRole('button',{name,exact:true})
    await button('+ Proponer').click()
    await page.getByPlaceholder('Nombre y apellidos').fill('  PENELOPE   cruz ')
    await expect(page.getByText('Ya está en el debate')).toBeVisible()
    await page.locator('form').getByText('Votar',{exact:true}).click()
    await button('+ Proponer').click()
    await page.getByPlaceholder('Nombre y apellidos').fill('Test')
    await button('Test Actor').click()
    await button('Proponer candidatura').click()
    await expect(page.getByRole('link',{name:/Test Actor/})).toHaveAttribute('href',/^\/actor\/\d+$/)
    await button('Votar').click()
    await expect(page.getByText('3 votos',{exact:true})).toBeVisible()
    await expect(page.getByText('50 %')).toBeVisible()
    await button('✓ Retirar voto').first().click()
    await expect(button('Votar')).toHaveCount(1)
  })
  test('mensajes seguros, edición, me gusta, respuestas y borrado',async ({page,db})=>{
    await mock(page,db)
    await page.goto('/debates')
    await page.getByText('Comentar',{exact:true}).click()
    await page.getByLabel('Mensaje',{exact:true}).fill('<img src=x onerror=alert(1)>')
    await page.getByText('Publicar',{exact:true}).click()
    await expect(page.getByText('<img src=x onerror=alert(1)>')).toBeVisible()
    await expect(page.getByText('Sobre Penélope Cruz')).toBeVisible()
    await page.getByText('Editar',{exact:true}).click()
    await page.getByLabel('Editar mensaje').fill('Otra escena')
    await page.getByText('Guardar',{exact:true}).click()
    await expect(page.getByText('Otra escena')).toBeVisible()
    await page.getByText(/Me gusta/).click()
    await expect(page.getByText(/Me gusta · 1/)).toBeVisible()
    await page.getByText('Responder',{exact:true}).click()
    await page.getByLabel('Respuesta',{exact:true}).fill('Coincido')
    await page.getByText('Enviar respuesta').click()
    await expect(page.getByText('Coincido')).toBeVisible()
    await page.getByText('Eliminar',{exact:true}).first().click()
    await expect(page.getByText('Mensaje eliminado',{exact:true})).toBeVisible()
    await expect(page.getByText('Coincido')).toBeVisible()
  })
})
test.describe('administración',()=>{
  test.use({member:'admin'})
  test('creación y cierre con bloqueo de mensajes',async ({page,db})=>{
    await mock(page,db)
    await page.goto('/debates')
    await page.getByText('Crear debate').click()
    await page.getByLabel('Pregunta').fill('¿Mejor guionista?')
    await page.getByLabel('Temática').fill('Guion')
    await page.getByText('Abrir debate').click()
    await expect(page.getByRole('heading',{name:'¿Mejor guionista?'})).toBeVisible()
    await page.getByText('Cerrar debate').click()
    await page.getByLabel(/Bloquear también/).check()
    await page.getByText('Confirmar cierre').click()
    await expect(page.getByText('No se admiten nuevos comentarios.')).toBeVisible()
    await expect(page.getByText('Votar',{exact:true})).toHaveCount(0)
    await expect(page.getByText('+ Proponer')).toHaveCount(0)
  })
})

import { test, expect } from './fixture.mjs'

async function mock(page,db,{subjects=false,empty=false}={}) {
  let deleted = empty
  const debate = {id:'one',candidate_type:'person',topic:'Actrices',title:'¿Quién es la mejor actriz?',created_at:'2026-01-01'}
  if(subjects) debate.subject = null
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
      if (method === 'GET') return send(deleted ? [] : [debate])
      if (method === 'DELETE') {
        expect(url.searchParams.get('id')).toBe('eq.one')
        deleted = true
      }
      if (method === 'PATCH') {
        if (body.title) {
          expect(url.searchParams.get('id')).toBe('eq.one')
          if (candidates.length) expect(body.candidate_type).toBeUndefined()
          Object.assign(debate,body)
        } else if (body.closed_at === null) {
          expect(url.searchParams.get('closed_at')).toBe('eq.'+debate.closed_at)
          Object.assign(debate,{closed_at:null,comments_locked:false})
        } else {
          expect(url.searchParams.get('closed_at')).toBe('is.null')
          Object.assign(debate,body,{closed_at:new Date().toISOString()})
        }
      }
      if (method === 'POST') {
        deleted = false
        candidates.length = 0
        comments.length = 0
        Object.assign(debate,body,{closed_at:null,comments_locked:false})
        for(const [index,name] of (body.subject?.options||[]).entries()){
          candidates.push({id:String(index+1),name,votes:0,voted:false})
        }
      }
      return send(debate)
    }
    if (table === 'debate_results') {
      expect(body.target).toBe('one')
      return send({candidates, comments, participants:candidates.some(c=>c.voted)?2:1})
    }
    if (table === 'debate_candidates') {
      expect(body.candidate_type).toBe(debate.candidate_type)
      expect(body.candidate_filter).toEqual(debate.candidate_filter || [])
      candidates.push({...body,id:String(candidates.length),votes:0,voted:false})
    }
    if (table === 'debate_votes') {
      const c = candidates.find(c=>c.id === (body?.candidate_id || url.searchParams.get('candidate_id').slice(3)))
      if(debate.subject && method==='POST'){
        for(const prev of candidates.filter(row=>row.voted)) {
          prev.voted=false
          prev.votes--
        }
      }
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
  await page.getByRole('button',{name:page.viewportSize().width<=1050?'Más':'Comunidad', exact:true}).click()
  await page.getByRole('link',{name:'Debates de cine'}).click()
  await expect(page.getByRole('link',{name:/Penélope/})).toHaveAttribute('href','/actor/955')
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow','100')
  await expect(page.getByLabel('Elegir debate')).toHaveCount(0)
  await expect(page.getByLabel('Perfil de prueba')).toHaveCount(0)
  await expect(page.getByText('Crear debate')).toHaveCount(0)
  await expect(page.getByText('Editar debate')).toHaveCount(0)
  await expect(page.getByText('Eliminar debate')).toHaveCount(0)
  await page.getByRole('button',{name:'Modo claro'}).click()
  await page.getByRole('button',{name:'Modo oscuro'}).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark')
  await expect(page.getByRole('heading',{name:'Debates de cine'})).toHaveCSS('color','rgb(245, 245, 245)')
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
  for (const [label,type,query,title] of [
    ['Películas','movie','Fight Club','Fight Club (1999)'],
    ['Series','tv','Test Series','Test Series (2020)'],
  ]) {
    test(label + ' · crear, buscar, proponer y enlazar la ficha', async ({page,db})=>{
      await mock(page,db)
      await page.goto('/debates')
      await page.getByText('Crear debate').click()
      await page.getByLabel('Pregunta').fill('¿Cuál elegirías?')
      await page.getByLabel('Temática').fill('Drama')
      await page.locator('fieldset').getByText(label).click()
      await page.getByText('Vista previa de la cabecera').click()
      await expect(page.locator('details .debate-header')).toContainText('¿Cuál elegirías?')
      await expect(page.locator('details .debate-strip img')).toHaveCount(0)
      await page.getByText('Abrir debate').click()
      await expect(page.getByRole('heading',{name:'¿Cuál elegirías?'})).toBeVisible()
      await page.getByText('+ Proponer').click()
      const request = page.waitForRequest(r => new URL(r.url()).searchParams.get('query') === query)
      await page.getByPlaceholder(/Título de la/).fill(query)
      expect(new URL((await request).url()).searchParams.get('path')).toBe('search/'+type)
      await page.getByRole('button',{name:title}).click()
      await page.getByText('Proponer candidatura').click()
      const link = page.getByRole('link',{name:title})
      await expect(link).toHaveAttribute('href','/media/'+type+'/550')
      await expect(page.getByRole('listitem').filter({has:link}).locator('img')).toHaveAttribute('src',/poster.jpg$/)
      await expect(page.getByLabel('Comentar sobre')).toContainText(title)
      await expect(page.locator('.debate-strip img')).toHaveAttribute('src',/poster.jpg$/)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
    })
  }
  for (const [label,type,filter,other] of [
    ['Películas','movie',878,28], ['Series','tv',10765,10759], ['Personas','person',1,2],
  ]) {
    test(label+' · filtrar imágenes y candidaturas, fijar un hueco y volver al modo automático',async ({page,db})=>{
      await mock(page,db)
      await page.route('**/api/tmdb?*',async route=>{
        const params = new URL(route.request().url()).searchParams
        if (params.get('path') !== 'search/'+type) return route.fallback()
        const entries = ['Fuera','Dentro','Sin imagen','Otra opción'].map((name,i)=>{
          const image = i === 2 ? null : '/'+i+'.jpg'
          return {id:i+1,name,title:name,profile_path:image,poster_path:image,
            genre_ids:i === 3 ? [other] : i ? [18,filter] : [18],gender:i === 3 ? 2 : i ? 1 : 0}
        })
        return route.fulfill({json:{results:entries,total_pages:1}})
      })
      const button = name => page.getByRole('button',{name,exact:true})
      const choice = id => page.locator('input[type=checkbox][value="'+id+'"]')
      await page.goto('/debates')
      await button('Crear debate').click()
      await page.getByLabel('Pregunta').fill('¿Cuál prefieres?')
      await page.getByLabel('Temática').fill('Selección')
      await page.locator('fieldset').getByText(label,{exact:true}).click()
      await choice(filter).check()
      await choice(other).check()
      await button('Quitar filtros').click()
      await expect(choice(filter)).not.toBeChecked()
      await expect(choice(other)).not.toBeChecked()
      await choice(filter).check()
      await choice(other).check()
      await choice(other).uncheck()
      await button('Elegir imagen 2').click()
      await page.getByRole('textbox',{name:/Busca/}).fill('Prueba')
      await expect(button('Dentro')).toBeVisible()
      await expect(button('Fuera')).toHaveCount(0)
      await expect(button('Sin imagen')).toHaveCount(0)
      await expect(button('Otra opción')).toHaveCount(0)
      await button('Dentro').click()
      await choice(other).check()
      await button('Abrir debate').click()
      await expect(page.getByRole('heading',{name:'¿Cuál prefieres?'})).toBeVisible()
      const slots = page.locator('.debate-strip > div')
      await expect(slots).toHaveCount(3)
      await expect(slots.nth(1).locator('img')).toHaveAttribute('src',/1.jpg$/)
      await expect(page.getByText('Proponer la primera candidatura')).toBeVisible()
      await button('+ Proponer').click()
      await page.getByRole('textbox',{name:/Busca/}).fill('Prueba')
      await expect(button('Dentro')).toBeVisible()
      await expect(button('Fuera')).toHaveCount(0)
      await expect(button('Otra opción')).toBeVisible()
      await expect(button('Añadir manualmente')).toHaveCount(0)
      await button('Dentro').click()
      await button('Proponer candidatura').click()
      await expect(page.getByRole('link',{name:'Dentro'})).toBeVisible()
      await expect(page.locator('.debate-strip img')).toHaveCount(1)
      await button('Editar debate').click()
      await expect(choice(filter)).toBeDisabled()
      await expect(choice(filter)).toBeChecked()
      await expect(choice(other)).toBeChecked()
      await button('Quitar imagen 2').click()
      await button('Guardar cambios').click()
      await expect(button('Guardar cambios')).toHaveCount(0)
      await expect(slots.nth(0).locator('img')).toHaveAttribute('src',/1.jpg$/)
      await expect(slots.nth(1).locator('img')).toHaveCount(0)
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
    })
  }
  for (const [label,type] of [['Películas','movie'],['Series','tv']]) {
    test(label+' · buscar superhéroes, combinar géneros y filtrar por etiquetas',async ({page,db})=>{
      await mock(page,db)
      const requests = []
      await page.route('**/api/tmdb?*',async route=>{
        const path = new URL(route.request().url()).searchParams.get('path')
        if (path === 'search/'+type) {
          const results = ['Otra obra','El guardián','Un drama'].map((name,i)=>({
            id:700+i,name,title:name,genre_ids:[i === 2 ? 18 : 80],poster_path:'/poster'+i+'.jpg',
          }))
          return route.fulfill({json:{results,total_pages:1}})
        }
        if (path.endsWith('/keywords')) {
          requests.push(path)
          const keywords = path === type+'/701/keywords' ? [{id:9715,name:'superhero'}] : []
          return route.fulfill({json:type === 'movie' ? {keywords} : {results:keywords}})
        }
        return route.fallback()
      })
      const button = name => page.getByRole('button',{name,exact:true})
      await page.goto('/debates')
      await button('Crear debate').click()
      await page.getByLabel('Pregunta').fill('¿Cuál elegirías?')
      await page.getByLabel('Temática').fill('Cómics')
      await page.locator('fieldset').getByText(label,{exact:true}).click()
      await page.getByRole('checkbox',{name:'Drama',exact:true}).check()
      await page.getByRole('searchbox').fill('superheroes')
      await page.getByRole('checkbox',{name:'Superhéroes',exact:true}).check()
      await button('Elegir imagen 1').click()
      await page.getByRole('textbox',{name:/Busca/}).fill('Prueba')
      await expect(button('El guardián')).toBeVisible()
      await expect(button('Un drama')).toBeVisible()
      await expect(button('Otra obra')).toHaveCount(0)
      await button('El guardián').click()
      await button('Abrir debate').click()
      await expect(page.getByRole('heading',{name:'¿Cuál elegirías?'})).toBeVisible()
      await button('+ Proponer').click()
      await page.getByRole('textbox',{name:/Busca/}).fill('Prueba')
      await button('El guardián').click()
      await button('Proponer candidatura').click()
      await expect(page.getByRole('link',{name:'El guardián'})).toBeVisible()
      expect(requests.sort()).toEqual([type+'/700/keywords',type+'/701/keywords'])
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
    })
  }
  test('editar, cancelar el borrado y eliminar el último debate',async ({page,db})=>{
    await mock(page,db)
    await page.goto('/debates?id=one')
    const button = name => page.getByRole('button',{name,exact:true})
    await button('Editar debate').click()
    await expect(page.getByLabel('Pregunta')).toHaveValue('¿Quién es la mejor actriz?')
    await expect(page.getByRole('radio',{name:'Películas'})).toBeDisabled()
    await page.getByLabel('Pregunta').fill('¿Mejor interpretación?')
    await page.getByLabel('Temática').fill('Reparto')
    await page.getByLabel('Descripción opcional').fill('Elige tu favorita')
    await button('Guardar cambios').click()
    await expect(page.getByRole('heading',{name:'¿Mejor interpretación?'})).toBeVisible()
    await expect(page.getByText('Elige tu favorita')).toBeVisible()
    await expect(page.getByText('Reparto',{exact:true})).toBeVisible()
    await expect(page.getByRole('link',{name:/Penélope/})).toBeVisible()
    await button('Eliminar debate').click()
    await expect(page.getByRole('alert')).toContainText('¿Mejor interpretación?')
    await button('Cancelar').click()
    await button('Eliminar debate').click()
    await button('Eliminar definitivamente').click()
    await expect(page.getByRole('heading',{name:'Próximamente'})).toBeVisible()
    await expect(page.getByText('Todavía no hay debates publicados.')).toBeVisible()
    await expect(page).toHaveURL(/\/debates$/)
    await button('Crear debate').click()
    await page.getByLabel('Pregunta').fill('¿Qué verías de nuevo?')
    await page.getByLabel('Temática').fill('Drama')
    await page.locator('fieldset').getByText('Series').click()
    await button('Abrir debate').click()
    await button('Editar debate').click()
    await page.locator('fieldset').getByText('Películas').click()
    await button('Guardar cambios').click()
    await expect(button('Guardar cambios')).toHaveCount(0)
    await expect(page.locator('.debate-header')).toContainText('Películas')
  })
  test('creación, cierre con bloqueo de mensajes y reapertura',async ({page,db})=>{
    await mock(page,db)
    await page.goto('/debates')
    await page.getByText('Crear debate').click()
    await page.getByLabel('Pregunta').fill('¿Mejor guionista?')
    await page.getByLabel('Temática').fill('Guion')
    await page.locator('fieldset').getByText('Personas',{exact:true}).click()
    await page.getByText('Abrir debate').click()
    await expect(page.getByRole('heading',{name:'¿Mejor guionista?'})).toBeVisible()
    await page.getByText('Cerrar debate').click()
    await page.getByLabel(/Bloquear también/).check()
    await page.getByText('Confirmar cierre').click()
    await expect(page.getByText('No se admiten nuevos comentarios.')).toBeVisible()
    await expect(page.getByText('Votar',{exact:true})).toHaveCount(0)
    await expect(page.getByText('+ Proponer')).toHaveCount(0)
    await page.getByText('Reabrir debate').click()
    await page.getByText('Cancelar',{exact:true}).click()
    await expect(page.getByText('No se admiten nuevos comentarios.')).toBeVisible()
    await page.getByText('Reabrir debate').click()
    await page.getByText('Confirmar reapertura').click()
    await expect(page.getByText('+ Proponer')).toBeVisible()
    await expect(page.getByText('Proponer la primera candidatura')).toBeVisible()
    await expect(page.getByLabel('Mensaje',{exact:true})).toBeVisible()
    await expect(page.getByText('Cerrar debate')).toBeVisible()
  })
})

test.describe('Debates sobre un título concreto',()=>{
  test.use({member:'admin'})
  test('el esquema anterior conserva el formulario con candidaturas',async ({page,db})=>{
    await mock(page,db)
    await page.goto('/debates')
    await page.getByRole('button',{name:'Crear debate'}).click()
    await page.getByText('Películas',{exact:true}).click()
    await expect(page.getByText('Imágenes de cabecera')).toBeVisible()
    await expect(page.getByRole('group',{name:'Tipo de debate'})).toHaveCount(0)
  })
  for(const [catalog,scope,query,title,path] of [
    ['Películas','Sobre una película concreta','Fight Club','Fight Club (1999)','movie'],
    ['Series','Sobre una serie concreta','Test Series','Test Series (2020)','tv']
  ]){
    for(const poll of [false,true]) test(catalog+' · '+(poll?'encuesta cerrada a propuestas':'conversación sin candidaturas'),async ({page,db})=>{
      await mock(page,db,{subjects:true,empty:!poll})
      await page.goto('/debates')
      const button=name=>page.getByRole('button',{name,exact:true})
      await button('Crear debate').click()
      await page.getByLabel('Pregunta').fill('¿Te convenció el final?')
      await page.getByText(catalog,{exact:true}).click()
      const general=page.getByRole('radio',{name:'Debate general',exact:true})
      const specific=page.getByRole('radio',{name:scope,exact:true})
      await expect(general).toBeChecked()
      await expect(general).toHaveAccessibleDescription('Los participantes proponen '+catalog.toLowerCase()+' y votan por sus favoritas.')
      await expect(specific).toHaveAccessibleDescription('Elige una '+(path==='movie'?'película':'serie')+' para comentarla, con o sin encuesta.')
      await specific.check()
      await expect(button('Abrir debate')).toBeDisabled()
      const search=page.getByPlaceholder(/Título de la/)
      await search.fill(query)
      await search.press('Enter')
      await button(title).click()
      await expect(page.getByText('Imágenes de cabecera')).toHaveCount(0)
      await expect(page.getByLabel('Solo conversación')).toBeChecked()
      if(poll){
        await page.getByLabel('Encuesta y conversación').check()
        await expect(button('Abrir debate')).toBeDisabled()
        await page.getByLabel('Opción 1').fill('Sí')
        await page.getByLabel('Opción 2').fill(' SI ')
        await expect(page.getByRole('alert')).toContainText('Cada opción debe ser distinta')
        await page.getByLabel('Opción 2').fill('No')
        await button('Añadir opción').click()
        await expect(button('Abrir debate')).toBeDisabled()
        await button('Quitar opción 3').click()
      }
      await page.getByText('Vista previa de la cabecera').click()
      await expect(page.locator('details .subject-header')).toContainText(title)
      await button('Abrir debate').click()
      await expect(page.getByRole('link',{name:new RegExp('Ver ficha')})).toHaveAttribute('href','/media/'+path+'/550')
      await page.reload()
      await expect(page.locator('.subject-header')).toContainText(title)
      await expect(page.getByRole('region',{name:'Candidaturas'})).toHaveCount(0)
      await expect(page.getByText('+ Proponer')).toHaveCount(0)
      if(poll){
        const choices=page.getByRole('region',{name:'Encuesta'}).getByRole('button')
        await expect(choices).toHaveCount(2)
        await choices.first().click()
        await expect(choices.first()).toHaveAttribute('aria-pressed','true')
        await choices.last().click()
        await expect(choices.first()).toHaveAttribute('aria-pressed','false')
        await expect(choices.last()).toContainText('100 %')
        await choices.last().click()
        await expect(choices.last()).toContainText('0 votos')
      } else {
        await expect(page.getByRole('region',{name:'Encuesta'})).toHaveCount(0)
        await expect(page.getByLabel('Comentar sobre')).toHaveCount(0)
      }
      await page.getByLabel('Mensaje',{exact:true}).fill('Me gustó la última escena.')
      await button('Publicar').click()
      await expect(page.getByText('Me gustó la última escena.')).toBeVisible()
      await button('Editar debate').click()
      await page.getByLabel('Pregunta').fill('¿Cambiarías el final?')
      await expect(page.getByLabel('Solo conversación')).toBeDisabled()
      await button('Guardar cambios').click()
      await expect(page.getByRole('heading',{name:'¿Cambiarías el final?'})).toBeVisible()
      await button('Cerrar debate').click()
      if(poll) await page.getByLabel('Bloquear también nuevos comentarios y respuestas').check()
      await button('Confirmar cierre').click()
      await expect(page.getByText('No se admiten nuevos comentarios.')).toBeVisible()
      await button('Reabrir debate').click()
      await button('Confirmar reapertura').click()
      await expect(page.getByLabel('Mensaje',{exact:true})).toBeEditable()
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width+1)
    })
  }
})

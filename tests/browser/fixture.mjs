import { test as base, expect } from '@playwright/test'
import { simulateDatabase } from './database.mjs'

const movie = {
  id:550, title:'Fight Club', media_type:'movie', overview:'Test synopsis',
  release_date:'1999-10-15', poster_path:'/poster.jpg', genres:[], runtime:139, vote_count:500
}
const series = {...movie, title:undefined, name:'Test Series', media_type:'tv', first_air_date:'2020-01-01'}
const actor = {id:1, name:'Test Actor', profile_path:'/test.jpg', known_for:[movie]}
const list = (...results) => ({results,total_pages:1,total_results:results.length})

function tmdb(params, actors) {
  const path = params.get('path')
  const query = params.get('query')
  if (path.startsWith('genre/')) return {genres:[{id:18,name:'Drama'}]}
  if (/^(tv|movie)\/\d+$/.test(path) && Number(path.split('/')[1]) >= 8000) {
    const id = Number(path.split('/')[1]);
    const details = {id, poster_path:'/poster.jpg', genres:id % 2 === 0 ? [{id:18,name:'Drama'}] : []};
    return path.startsWith('tv/') ? {...details,name:'Serie '+id,first_air_date:'1990-04-08'} : {...details,title:'Película '+id,release_date:'2000-01-01'};
  }
  if (path === 'movie/550/images') return {backdrops:[1,2,3,4].map(i=>({file_path:'/still'+i+'.jpg',iso_639_1:null}))}
  if (path === 'person/1') return {...actor,biography:'Test biography'}
  if (path === 'search/person') {
    actors.push(query)
    return list({...actor,id:actors.length})
  }
  if (path.endsWith('/movie_credits')) {
    return {cast:[{...movie,id:Number(path.split('/')[1]),title:'Obra de '+actors[Number(path.split('/')[1])-1],order:0}]}
  }
  if (path.endsWith('/combined_credits')) return {cast:[movie],crew:[]}
  if (path.endsWith('/credits')) return {cast:[actor],crew:[]}
  if (path.endsWith('/watch/providers')) return {results:{ES:{flatrate:[{provider_id:1,provider_name:'Cine Local',logo_path:'/logo.png'}]}}}
  if (path === 'watch/providers/regions') return list({iso_3166_1:'ES',native_name:'España'},{iso_3166_1:'FR',native_name:'Francia'})
  if (path.endsWith('/videos')) return path==='movie/777/videos' ? list({type:'Trailer',site:'YouTube',key:'local-trailer'}) : list()
  if (path.endsWith('/recommendations')) return list()
  if (path==='tv/550') return series
  if (path==='movie/550') return movie
  if (path.startsWith('discover/') && params.get('sort_by')==='vote_average.desc') {
    const item = path === 'discover/tv' ? series : movie
    return item.vote_count >= Number(params.get('vote_count.gte')) ? list({...item,vote_average:8.4}) : list()
  }
  if (path==='trending/all/week') return list(movie,series)
  if (path==='tv/on_the_air') return list(series)
  if (path==='movie/upcoming') return list({...movie,id:777,title:'Estreno local',release_date:'2099-12-01'})
  if (path==='discover/movie' && params.has('with_watch_providers')) return list(movie)
  if (path.startsWith('search/')) return query==='Sin coincidencias' ? list() : list(query==='Test Series'?series:movie)
  return list()
}

export { expect }
export const test = base.extend({
  member: [false, { option:true }],
  db: async ({member},use) => {
    const user = {id:'local-user',email:'tester@example.invalid',aud:'authenticated',user_metadata:{}}
    await use({
      user, profile:{id:user.id,username:'Tester',role:member==='admin'?'admin':'user',reviews:[{count:1}],quiz_score:8},
      media:[], reviews:[], feedReads:[], watchlist:[], videoteca:[], polls:[], poll_options:[], user_votes:[], writes:[], dialogs:[]
    })
  },
  page: async ({page,member,db},use,testInfo) => {
    const errors = [], actors = []
    const stats = {tmdb:0,supabase:0,assets:0,aborted:0,errors}
    page.setDefaultTimeout(6000)
    page.on('pageerror', e=>errors.push('exception '+e.name))
    page.on('console', m=>{
      if(m.type()==='error') errors.push('console '+m.text().split(':')[0].slice(0,55).replace(/https?.*/,'URL'))
    })
    page.on('requestfailed', r=>{
      const reason = r.failure()?.errorText
      if(reason==='net::ERR_ABORTED') stats.aborted++
      else errors.push('network '+r.resourceType()+' '+reason)
    })
    page.on('response', r=>{
      if(r.status()>=400) errors.push('HTTP '+r.status()+' '+r.request().resourceType())
    })
    page.on('dialog', async d=>{db.dialogs.push(d.message()); await d.accept()})
    if(member) await page.addInitScript(user=>{
      localStorage.setItem('sb-test-auth-token',JSON.stringify({user,access_token:'local',refresh_token:'local',expires_at:Math.floor(Date.now()/1000)+3600}))
    },db.user)

    await page.route('**/*',async route=>{
      const request=route.request()
      const u=new URL(request.url())
      if(u.origin==='http://127.0.0.1:4173'){
        if(u.pathname==='/api/tmdb'){
          stats.tmdb++
          if(new URL(page.url()).pathname==='/timeline' && u.searchParams.get('path')==='search/movie'){
            const year=1990+stats.tmdb
            return route.fulfill({json:list({...movie,id:year,title:'Obra '+year,release_date:year+'-01-01'})})
          }
          return route.fulfill({json:tmdb(u.searchParams,actors)})
        }
        return route.continue()
      }
      if(u.hostname==='test.invalid'){
        stats.supabase++
        return simulateDatabase(route,u,db)
      }
      if(u.hostname==='api.rss2json.com'){
        const items=u.searchParams.get('rss_url').includes('espinof') ?
          [{title:'Rodaje local',description:'Estreno',content:'Crónica completa',pubDate:'2026-01-01',link:'https://www.espinof.com/article'}] : []
        return route.fulfill({json:{status:'ok',items}})
      }
      if(request.resourceType()==='image'){
        stats.assets++
        return route.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="120"/>'})
      }
      if(u.hostname.endsWith('.sentry.io')) return route.fulfill({json:{}})
      errors.push('unexpected '+request.resourceType())
      return route.abort()
    })
    await use(page)
    await testInfo.attach('network',{body:JSON.stringify(stats),contentType:'application/json'})
    expect(errors).toEqual([])
  }
})

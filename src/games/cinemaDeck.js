import { catalog, shuffle } from './gameUtils.js'
import { figure, hiddenSynopsis, metrics, outsider, shortestPath, themes } from './cinemaRules.js'

// Semillas de TMDB para encontrar relaciones sin descargar filmografías enteras.
// La solución siempre se comprueba con los créditos y las fichas del catálogo.
const directors = [
  [27205,157336,77,1124,155], [680,500,24,68718,16869], [807,550,1949,37799,210577],
  [13,105,8358,856], [857,329,424,601,578], [597,19995,280,679,218],
  [98,78,348,286217,70981], [240,238,28,6114], [11324,1422,769,106646,524],
  [129,128,8392,4935], [693134,438631,335984,329865,146233],
  [539,567,426,213], [62,185,694,600,935],
  [11,1893,1894,1895], [120,121,122,49051,57158],
  [496243,110415,1255], [14160,585,150540], [76341,8810,786892]
]
const casts = [
  [550,807,16869,161], [13,857,862,8358,497], [597,27205,106646,11324,1422],
  [603,245891,1637], [78,11,85], [286217,857,1422,161],
  [155,807,278,49026], [157336,49026,1124],
  [1124,127585,263115,76170], [447365,19995,13475,118340],
  [24428,497698,1124], [120,22,121], [120,121,36657,127585]
]
const sagas = [
  [238,240,242], [120,121,122], [11,1891,1892,1893,1894,1895], [105,165,196],
  [862,863,10193,301528], [603,604,605], [671,672,673,674,675,767,12444,12445],
  [85,87,89,217], [272,155,49026], [329,330,331], [22,58,285,1865],
  [245891,324552,458156,603692]
]
const decades = [
  [238,240,11,28,348,578], [105,85,1891,218,78,694], [550,680,807,13,597,603],
  [155,77,120,1124,585], [157336,27205,24428,68718,496243,286217],
  [438631,693134,872585,346698,361743]
]
const boards = [
  [550,807,155,27205,157336,77,49026,1124],
  [27205,597,11324,1422,98,857,13,286217],
  [550,161,1422,807,278,155,98,286217],
  [24428,680,68718,16869,550,807,155,27205],
  [11,85,329,24428,118340,19995,597,27205],
  [120,22,127585,1124,155,807,550,161],
  [11324,68718,680,24428,118340,19995,597,1422]
]
export const filmGroups = {director:directors,actor:casts,saga:sagas,decade:decades}
const unique = items => Array.from(new Map(items.map(item=>[item.id,item])).values())
const distinct = items => new Set(items.map(item=>item.title || item.name)).size===items.length
const portraits = movie => movie.cast.filter(p=>p.profile_path)

function movieData(data) {
  if (!data?.id || !data.title || !data.poster_path || !data.release_date) return null
  const good = p => p.id && p.name
  return {
    ...data, credits:undefined,
    year:Number(data.release_date.slice(0,4)),
    cast:unique((data.credits?.cast || []).filter(good)),
    directors:unique((data.credits?.crew || []).filter(p=>good(p) && p.job==='Director'))
  }
}

function findBoard(input) {
  const movies = input.map(movie=>({...movie,cast:portraits(movie).slice(0,12)}))
    .filter(movie=>movie.cast.length>1)
  if (movies.length<5 || !distinct(movies)) return null
  const stars = shuffle(unique(movies.flatMap(movie=>movie.cast.slice(0,4))))
  const starts = stars.filter(p=>movies.filter(movie=>movie.cast.some(a=>a.id===p.id)).length>1)
  for (const start of [...starts,...stars]) {
    const paths = stars.map(end=>({end,path:shortestPath(movies,start,end)}))
      .filter(({path})=>path?.length>=2 && path.length<=6)
    if (paths.length) return {movies,start,...(paths.find(item=>item.path.length>=3) || paths[0])}
  }
  return null
}

function directorRound(movies, extras) {
  if (movies.length!==3 || !distinct(movies)) return null
  const common = movies[0].directors.filter(p=>p.profile_path &&
    movies.every(m=>m.directors.some(d=>d.id===p.id)))
  if (!common.length) return null
  const answer = common[0]
  const others = unique(extras.flatMap(movie=>movie.directors))
    .filter(p=>p.profile_path && !movies.some(movie=>movie.directors.some(d=>d.id===p.id)))
  const options = shuffle([answer,...shuffle(others).slice(0,3)])
  return options.length===4 && distinct(options) ? {movies,answer,options} : null
}

function duel(movies,metric) {
  const valid = movies.filter(m=>Number.isFinite(m[metric]) && m[metric]>0)
  const first = valid[0]
  const second = valid.find(m=>m.title!==first.title && figure(first,metric)!==figure(m,metric))
  if (!second) return null
  return {options:[first,second],metric,answer:first[metric]>second[metric] ? first : second}
}

function mystery(movies,game) {
  for (const answer of movies) {
    const lead = answer.cast[0]
    const cast = portraits(answer).slice(0,4).reverse()
    const director = answer.directors.find(d=>d.profile_path)
    const synopsis = game==='sinopsis' ? hiddenSynopsis(answer) : null
    if (game==='reparto' && (!director || !lead?.profile_path || cast.length<4)) continue
    if (game==='sinopsis' && (!synopsis || !answer.genres?.length || !answer.cast.length)) continue
    const others = movies.filter(m=>m.id!==answer.id && m.title!==answer.title &&
      (game==='sinopsis' || (m.cast.length && !m.cast.some(p=>p.id===cast[0].id))))
    const options = shuffle([answer,...others.slice(0,3)])
    if (options.length===4 && distinct(options)) return {answer,options,cast,director,synopsis}
  }
  return null
}

export function createDeck(game, read=catalog) {
  const used = new Set()
  const cache = new Map()
  const plan = game==='taquilla' ? [...shuffle(Object.keys(metrics)),...shuffle(Object.keys(metrics))] : shuffle(Object.keys(themes))
  const pages = shuffle(Array.from({length:18},(_,i)=>i+1))
  let pool = []
  const detailParams = '?language=es-ES'+(game==='taquilla' ? '' : '&append_to_response=credits')

  async function load(ids,signal) {
    const movies = await Promise.all(ids.map(async id=>{
      if (!cache.has(id)) {
        const raw = await read('movie/'+id+detailParams,signal)
        const movie = movieData(raw)
        if (!movie || movie.id!==id) return null
        cache.set(id,movie)
      }
      return cache.get(id)
    }))
    return unique(movies.filter(Boolean))
  }

  return async (index,signal)=>{
    const theme = plan[index]
    const tried = new Set()
    function freshSet(groups) {
      const remaining = shuffle(groups.filter(group=>!used.has(group)))
      return remaining.find(group=>!tried.has(group)) || remaining[0]
    }
    for (let attempt=0;attempt<4 && !signal.aborted;attempt++) {
      let result, key
      if (game==='infiltrado' || game==='direccion') {
        const group = freshSet(game==='direccion' ? directors : filmGroups[theme])
        const sample = shuffle(group).slice(0,3)
        const extras = shuffle(directors).filter(ids=>ids!==group)
          .map(ids=>shuffle(ids)[0]).filter(id=>!group.includes(id))
        const movies = await load([...sample,...extras.slice(0,game==='direccion'?4:2)],signal)
        const trio = movies.filter(m=>sample.includes(m.id))
        const rest = movies.filter(m=>!sample.includes(m.id))
        key = group
        if (game==='direccion') {
          result = directorRound(trio,rest)
        } else if (trio.length===3) {
          for (const other of rest) {
            const options = shuffle([...trio,other])
            const match = outsider(options,theme)
            if (distinct(options) && match?.answer.id===other.id) {
              result = {...match,theme,options}
              break
            }
          }
        }
      } else if (game==='seis-grados') {
        key = freshSet(boards)
        result = findBoard(await load(shuffle(key),signal))
      } else {
        const count = game==='taquilla' ? 2 : 5
        if (pool.length<count) {
          const page = pages.pop() || 1
          // Las películas de una misma página ordenada por nota pueden empatar todas a un decimal.
          const sort = game==='taquilla' ? 'popularity.desc' : 'vote_average.desc'
          const {results} = await read('discover/movie?language=es-ES&sort_by='+sort+'&vote_count.gte=4000&page='+page,signal)
          pool = shuffle(unique(results || []).filter(m=>m.id && m.poster_path && !used.has(m.id)))
        }
        const movies = await load(pool.splice(0,count).map(m=>m.id),signal)
        result = game==='taquilla' ? duel(movies,theme) : mystery(movies,game)
      }
      if (key) tried.add(key)
      if (result && !signal.aborted) {
        if (key) used.add(key)
        else result.options.forEach(m=>used.add(m.id))
        return result
      }
    }
    throw new Error('No hay una combinación válida')
  }
}

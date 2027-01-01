// Cada paso usa una película del tablero y termina en alguien de su reparto.
export function shortestPath(movies, start, end) {
  const queue = [{person:start, steps:[]}]
  const seen = new Set([start.id])
  const visited = new Set()
  for (const {person,steps} of queue) {
    if (person.id === end.id) return steps
    for (const movie of movies) {
      if (visited.has(movie.id) || !movie.cast.some(p=>p.id === person.id)) continue
      visited.add(movie.id)
      for (const next of movie.cast) {
        if (seen.has(next.id)) continue
        seen.add(next.id)
        queue.push({person:next, steps:[...steps,{movie,person:next}]})
      }
    }
  }
  return null
}

export function connections(movies, start, steps) {
  const current = steps.length ? steps[steps.length-1].person : start
  const used = new Set(steps.map(step=>step.movie.id))
  const visited = new Set([start.id,...steps.map(step=>step.person.id)])
  return movies.filter(movie=>!used.has(movie.id) && movie.cast.some(p=>p.id===current.id))
    .map(movie=>({...movie,cast:movie.cast.filter(p=>!visited.has(p.id))}))
    .filter(movie=>movie.cast.length)
}

export const clues = [1000,750,500,250,100]
export const duelPoints = streak => 100 + 25 * streak
export const pathPoints = (optimal, actual) => 1000 - 150 * (actual - optimal)

export const metrics = {
  revenue:'¿Cuál recaudó más en todo el mundo?',
  budget:'¿Cuál tuvo mayor presupuesto?',
  runtime:'¿Cuál dura más?',
  vote_average:'¿Cuál tiene mejor nota en TMDB?',
  vote_count:'¿Cuál recibió más votos en TMDB?'
}

const numbers = new Intl.NumberFormat('es-ES')
export function figure(movie, metric) {
  const n = movie[metric]
  if (metric === 'vote_average') return n.toFixed(1).replace('.',',')+' / 10'
  return numbers.format(n) + (metric === 'runtime' ? ' min' : metric === 'vote_count' ? ' votos' : ' USD')
}

const normalize = word=>word.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const common = new Set('el la los las un una unos unas y a ante con de del al por en sin su sus que se es lo o para no como the of and to'.split(' '))
const starters = new Set('cuando mientras tras desde antes despues durante dos tres cuatro cinco cada todo todos toda esta este entre hace donde asi al final aunque hacia junto pero muy ahora poco sin solo su hasta para bajo nadie sin embargo nuevo nueva ano anos'.split(' '))
const word = /[\p{L}\p{M}\d]+/gu

export function hiddenSynopsis(movie) {
  const names = [movie.title, movie.original_title, ...movie.cast.map(p=>p.character)]
  const hide = new Set(names.flatMap(name=>name?.match(word) || []).map(normalize))
  const text = movie.overview?.trim() || ''
  // También oculta nombres propios que no aparecen en los créditos traducidos.
  const masked = text.replace(word,(token,offset)=>{
    const key = normalize(token)
    if (common.has(key)) return token
    const capitalized = /^[\p{Lu}]/u.test(token)
    const initial = offset===0 || /[.!?]\s+$/.test(text.slice(0,offset))
    if (hide.has(key) || (capitalized && !(initial && starters.has(key)))) return '▰▰▰'
    return token
  }).replace(/▰▰▰(?:\s+▰▰▰)+/g,'▰▰▰')
  if ((masked.match(word)?.length || 0)<12) return null
  return masked
}

export const themes = {
  director:'Tres comparten dirección.',
  actor:'Tres comparten un intérprete.',
  saga:'Tres pertenecen a la misma saga.',
  decade:'Tres se estrenaron en la misma década.'
}

function facts(movie, theme) {
  if (theme==='director') return movie.directors
  if (theme==='actor') return movie.cast
  if (theme==='saga') return movie.belongs_to_collection ? [movie.belongs_to_collection] : []
  const decade = Math.floor(movie.year / 10) * 10
  return decade ? [{id:decade,name:decade+'–'+(decade+9)}] : []
}

// Exige una única película fuera del grupo, incluso si hay varios vínculos.
export function outsider(movies, theme) {
  const sets = new Map()
  for (const movie of movies) {
    for (const {id,name} of facts(movie,theme)) {
      if (!id || !name) continue
      if (!sets.has(id)) sets.set(id,{name,ids:new Set()})
      sets.get(id).ids.add(movie.id)
    }
  }
  const matches = [...sets.values()].filter(item=>item.ids.size===3)
  if (!matches.length || [...sets.values()].some(item=>item.ids.size===4)) return null
  const {name,ids} = matches[0]
  if (matches.some(m=>[...m.ids].some(id=>!ids.has(id)))) return null
  const answer = movies.find(m=>!ids.has(m.id))
  const reasons = {
    director:'Las otras tres las dirigió '+name+'.',
    actor:name+' aparece en las otras tres películas.',
    saga:'Las otras tres pertenecen a '+name+'.',
    decade:'Las otras tres se estrenaron en el periodo '+name+'.'
  }
  return {answer,reason:reasons[theme]}
}

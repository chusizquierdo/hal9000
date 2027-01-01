import { shuffle } from './gameUtils.js'
import { challenges } from './challenges.js'

export const duelModes = {
  mixto: {name:'Mixto', hint:'Las ocho categorías en una partida'},
  taquilla: {name:'Taquilla', hint:'Recaudación mundial', field:'revenue',
    question:'¿Cuál recaudó más en todo el mundo?'},
  presupuesto: {name:'Presupuesto', hint:'Coste de producción', field:'budget',
    question:'¿Cuál tuvo mayor presupuesto?'},
  duracion: {name:'Duración', hint:'Minutos de metraje', field:'runtime',
    question:'¿Cuál dura más?'},
  valoracion: {name:'Valoración', hint:'Nota media en TMDB', field:'vote_average',
    question:'¿Cuál tiene mejor nota en TMDB?'},
  popularidad: {name:'Popularidad', hint:'Número de votos en TMDB', field:'vote_count',
    question:'¿Cuál recibió más votos en TMDB?'},
  estreno: {name:'Estreno', hint:'Fecha de estreno',
    question:'¿Cuál se estrenó antes?'},
  rentabilidad: {name:'Rentabilidad', hint:'Taquilla dividida por presupuesto',
    question:'¿Cuál multiplicó más su presupuesto en taquilla?'},
  reparto: {name:'Reparto', hint:'Intérpretes en los créditos',
    question:'¿Cuál tiene más intérpretes en los créditos de TMDB?'}
}
export const modeIds = Object.keys(duelModes)
const categories = modeIds.filter(id=>id!=='mixto')
const duelRounds = challenges.taquilla.rounds

// La modalidad mixta conserva el identificador de las partidas anteriores.
export const duelScoreId = mode => mode==='mixto' ? 'taquilla' : 'duelo-'+mode

export function duelPlan(mode) {
  if (mode!=='mixto') return Array(duelRounds).fill(mode)
  const first = shuffle(categories)
  const extra = shuffle(categories.filter(id=>id!==first[first.length-1]))
  return [...first,...extra.slice(0,duelRounds-first.length)]
}

function value(movie,category) {
  if (category==='estreno') {
    const date = movie.release_date
    const time = Date.parse(date)
    return Number.isFinite(time) && new Date(time).toISOString().slice(0,10)===date ? time : NaN
  }
  if (category==='rentabilidad') {
    return movie.budget>0 && movie.revenue>0 ? movie.revenue/movie.budget : NaN
  }
  if (category==='reparto') return movie.cast.length
  return movie[duelModes[category].field]
}

const numbers = new Intl.NumberFormat('es-ES')
const dates = new Intl.DateTimeFormat('es-ES',{day:'numeric', month:'short', year:'numeric', timeZone:'UTC'})
export function figure(movie,category) {
  const n = value(movie,category)
  switch (category) {
    case 'estreno': return dates.format(n)
    case 'rentabilidad': return (n<0.01 ? '< 0,01' : n.toFixed(2).replace('.',','))+' ×'
    case 'valoracion': return n.toFixed(1).replace('.',',')+' / 10'
    case 'duracion': return numbers.format(n)+' min'
    case 'popularidad': return numbers.format(n)+' votos'
    case 'reparto': return numbers.format(n)+(n===1?' intérprete':' intérpretes')
    default: return numbers.format(n)+' USD'
  }
}

export function duel(movies,metric) {
  const valid = movies.filter(m=>{
    const n = value(m,metric)
    return Number.isFinite(n) && (metric==='estreno' || n>0)
  })
  const first = valid[0]
  const second = valid.find(m=>m.title!==first.title && figure(first,metric)!==figure(m,metric))
  if (!second) return null
  const a = value(first,metric), b = value(second,metric)
  const firstWins = metric==='estreno' ? a<b : a>b
  return {options:[first,second],metric,answer:firstWins ? first : second}
}

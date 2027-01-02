import { SOPA_MOVIES_POOL } from '../constants/listados.js'
import { shuffle } from './gameUtils.js'

const pool = [...new Set(SOPA_MOVIES_POOL.map(word=>word.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase()))]
const directions = [[1,1],[0,1],[1,0]]
const count = 10

export function lineBetween(start,end) {
  const dr = end.r-start.r
  const dc = end.c-start.c
  if (dr && dc && Math.abs(dr)!==Math.abs(dc)) return []
  return Array.from({length:Math.max(Math.abs(dr),Math.abs(dc))+1},(_,i)=>({
    r:start.r+i*Math.sign(dr),c:start.c+i*Math.sign(dc)
  }))
}

export function buildGrid(level,previous=[]) {
  const size = {easy:12,normal:15,hard:18}[level]
  const available = shuffle(pool.filter(w=>w.length<=size && !previous.includes(w)))
  const grid = Array.from({length:size},()=>Array(size).fill(''))
  const words = []
  const starts = Array.from({length:size**2},(_,i)=>({r:Math.floor(i/size),c:i%size}))
  // Enumerar los huecos válidos evita descartar el décimo título por azar.
  for (const word of available) {
    const letters = level==='hard' && Math.random()<.5 ? [...word].reverse() : [...word]
    const axes = words.length ? shuffle(directions) : [directions[0]]
    let placed = false
    for (const [dr,dc] of axes) {
      const start = shuffle(starts).find(({r,c})=>letters.every((char,i)=>{
        const cell = grid[r+dr*i]?.[c+dc*i]
        return cell==='' || cell===char
      }))
      if (!start) continue
      letters.forEach((char,i)=>{grid[start.r+dr*i][start.c+dc*i]=char})
      placed = true
      break
    }
    if (placed) words.push(word)
    if (words.length===count) break
  }
  for (const row of grid) {
    for (let i=0;i<size;i++) if (!row[i]) row[i]=String.fromCharCode(65+Math.floor(Math.random()*26))
  }
  return {grid,words:shuffle(words),level}
}

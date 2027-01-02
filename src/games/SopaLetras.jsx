import { useSearchParams } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { Timer } from 'lucide-react'
import { Levels, Results } from './GameUI.jsx'
import { buildGrid, lineBetween } from './soupGrid.js'

const levels = [
  ['easy','Fácil','12 × 12 letras'],
  ['normal','Normal','15 × 15 letras'],
  ['hard','Difícil','18 × 18 con palabras inversas']
]
const id = ({r,c})=>r+'-'+c
const seconds = start=>Math.floor((Date.now()-start)/1000)

function Clock({start}) {
  const [time,setTime] = useState(0)
  useEffect(()=>{
    const timer=setInterval(()=>setTime(seconds(start)),1000)
    return ()=>clearInterval(timer)
  },[start])
  return <span className="game-clock"><Timer size={16}/>{Math.floor(time/60)}:{String(time%60).padStart(2,'0')}</span>
}

function Puzzle({puzzle,userId,onExit,onRestart}) {
  const {grid,words,level,start} = puzzle
  const [found,setFound] = useState([])
  const [marked,setMarked] = useState([])
  const [anchor,setAnchor] = useState(null)
  const [trace,setTrace] = useState([])
  const [miss,setMiss] = useState(false)
  const [time,setTime] = useState(null)
  const [cursor,setCursor] = useState({r:0,c:0})
  const drag = useRef(null)
  const size = grid.length
  function select(cell) {
    if (!anchor) {
      setAnchor(cell)
      setTrace([cell])
      setMiss(false)
    } else commit(anchor,cell)
  }
  function commit(from,to) {
    const path = lineBetween(from,to)
    const letters = path.map(({r,c})=>grid[r][c]).join('')
    const backwards = [...letters].reverse().join('')
    const word = words.find(w=>!found.includes(w) && (w===letters || w===backwards))
    setAnchor(null)
    setTrace([])
    setMiss(!word && id(from)!==id(to))
    if (!word) return
    setFound([...found,word])
    setMarked([...marked,...path.map(id)])
    if (found.length+1===words.length) setTime(Math.max(1,seconds(start)))
  }
  function cellAt(event) {
    const node = document.elementFromPoint(event.clientX,event.clientY)
    if (!node?.hasAttribute('data-r') || !event.currentTarget.contains(node)) return null
    return {r:Number(node.dataset.r),c:Number(node.dataset.c)}
  }
  function begin(event) {
    const cell=cellAt(event)
    if (!cell || !event.isPrimary || event.button!==0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = cell
    setCursor(cell)
    setTrace(lineBetween(anchor||cell,cell))
    setMiss(false)
  }
  function end(event) {
    if (!drag.current || !event.isPrimary) return
    const from = drag.current
    const to = cellAt(event)
    drag.current = null
    if (!to) {setTrace([]); setAnchor(null); return}
    if (id(from)===id(to)) select(to)
    else commit(anchor||from,to)
  }
  function keys(event) {
    const delta = {ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[event.key]
    if (event.key==='Escape') {setAnchor(null); setTrace([])}
    if (!delta) return
    event.preventDefault()
    const next = {r:cursor.r+delta[0],c:cursor.c+delta[1]}
    if (grid[next.r]?.[next.c]) {
      setCursor(next)
      event.currentTarget.children[next.r*size+next.c].focus()
      if (anchor) setTrace(lineBetween(anchor,next))
    }
  }
  if (time!==null) return <Results userId={userId} title="¡Sopa de letras completada!" field={'sopa_'+level+'_time'}
    score={time} unit=" s" onRestart={onRestart} onLevels={onExit}>
    <p>Has encontrado {words.length} películas.</p>
  </Results>
  return <div className="game-panel soup-panel">
    <div className="game-stats"><span>Modo: {levels.find(row=>row[0]===level)[1]}</span>
      <Clock start={start}/><strong>{found.length} / {words.length}</strong><button onClick={onExit}>Salir</button>
    </div>
    <p className="game-note" role="status">{miss ? 'Prueba otra vez. Busca una línea recta.' :
      anchor ? 'Ahora selecciona la última letra.' : 'Desliza o toca la primera y la última letra. También hay diagonales.'}</p>
    <div className="soup-play">
      <div className="soup-grid" style={{gridTemplateColumns:'repeat('+size+',1fr)'}} data-size={size}
        onPointerDown={begin} onPointerUp={end} onPointerCancel={()=>{drag.current=null; setAnchor(null); setTrace([])}}
        onPointerMove={event=>{
          if (!drag.current || !event.isPrimary) return
          const to=cellAt(event)
          if (to) setTrace(lineBetween(anchor||drag.current,to))
        }} onKeyDown={keys}>
        {grid.map((row,r)=>row.map((letter,c)=>{
          const cell={r,c}
          return <button key={id(cell)} data-r={r} data-c={c} tabIndex={id(cursor)===id(cell)?0:-1}
            onClick={event=>{if(event.detail===0) select(cell)}} onFocus={()=>setCursor(cell)}
            data-found={marked.includes(id(cell))} data-active={trace.some(t=>id(t)===id(cell))}>
            {letter}
          </button>
        }))}
      </div>
      <div className="soup-words">{words.map(word=>
        <span key={word} title={word} data-found={found.includes(word)}>{word}</span>)}</div>
    </div>
  </div>
}

function SoupRound({level,userId,previous,onExit}) {
  const [puzzle,setPuzzle] = useState(()=>({...buildGrid(level,previous),start:Date.now()}))
  function restart() {
    setPuzzle({...buildGrid(level,puzzle.words),start:Date.now()})
  }
  return <Puzzle key={puzzle.start} puzzle={puzzle} userId={userId} onExit={()=>onExit(puzzle.words)} onRestart={restart}/>
}

export default function SopaLetras({userId}) {
  const [params,setParams] = useSearchParams()
  const level = levels.find(([id])=>id===params.get('nivel'))?.[0]
  const [previous,setPrevious] = useState([])
  function exit(words) {
    setPrevious(words)
    setParams({},{replace:true})
  }
  return level ? <SoupRound key={level} {...{level,userId,previous}} onExit={exit}/> :
    <Levels options={levels} onSelect={nivel=>setParams({nivel},{replace:true})}
      intro="Encuentra diez títulos en el menor tiempo posible. El reloj comienza al elegir nivel."/>
}

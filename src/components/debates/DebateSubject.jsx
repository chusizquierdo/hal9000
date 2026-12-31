import { ChartNoAxesColumn, Check, Circle, MessageCircle, Plus, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import Artwork from './Artwork.jsx'
import CatalogSearch from './CatalogSearch.jsx'
import useCatalog from './useCatalog.js'
import { field, panel, secondary } from './ui.js'

const noFilters = []

function TitleSearch({ type, select }) {
  const lookup = useCatalog(type,noFilters,false,true)
  return <CatalogSearch lookup={lookup} mustSelect onPick={({name,tmdb_id,image_path,backdrop_path})=>
    select({type,name,tmdb_id,image_path,backdrop_path})}/>
}

export function SubjectEditor({type,entry,select,poll,setPoll,options,setOptions,duplicate,locked}) {
  const noun = type === 'movie' ? 'película' : 'serie'
  return <div className="subject-editor">
    {entry ? <div className="selected-work">
      <Artwork key={entry.tmdb_id} entry={entry} small/>
      <strong>{entry.name}</strong>
      {!locked && <button type="button" className={secondary} onClick={()=>select(null)}>Cambiar {noun}</button>}
    </div> : <TitleSearch key={type} {...{type,select}}/>}
    <fieldset>
      <legend className="font-bold mb-2">Participación</legend>
      <div className="subject-modes">
        <label><input type="radio" name="participation" checked={!poll} onChange={()=>setPoll(false)}/>
          <MessageCircle size={18}/>Solo conversación</label>
        <label><input type="radio" name="participation" checked={poll} onChange={()=>setPoll(true)}/>
          <ChartNoAxesColumn size={18}/>Encuesta y conversación</label>
      </div>
    </fieldset>
    {poll && <fieldset className="space-y-2">
      <legend className="font-bold">Opciones de la encuesta{!locked && ' (de 2 a 10)'}</legend>
      <p className="catalog-detail">Se puede elegir una respuesta, cambiarla o retirar el voto.</p>
      {options.map((value,i)=><div key={i} className="flex items-center gap-2">
        <input aria-label={'Opción '+(i+1)} className={field} required pattern=".*\S.*" maxLength={160}
          placeholder={'Opción '+(i+1)} value={value}
          onChange={event=>setOptions(options.map((text,j)=>i===j?event.target.value:text))}/>
        {!locked && options.length>2 && <button type="button" className="hal-icon" aria-label={'Quitar opción '+(i+1)}
          onClick={()=>setOptions(options.filter((_,j)=>i!==j))}><X size={18}/></button>}
      </div>)}
      {duplicate && <p role="alert" className="text-red-700">Cada opción debe ser distinta.</p>}
      {!locked && options.length<10 && <button className={secondary} type="button" onClick={()=>setOptions([...options,''])}>
        <Plus size={16}/>Añadir opción
      </button>}
    </fieldset>}
    <p className="catalog-detail">{locked?'El título elegido, el formato y las opciones están fijados.':'Al publicar se fijan el título elegido, el formato y las opciones. Podrás editar la pregunta y la descripción.'}</p>
  </div>
}

export function SubjectArt({subject,preview}) {
  const {name,type,tmdb_id,backdrop_path}=subject
  const label=<><Artwork key={tmdb_id} entry={subject}/><span><strong>{name}</strong>
    {!preview && <span className="block text-sky-200 underline underline-offset-4">Ver ficha</span>}
  </span></>
  return <>
    {backdrop_path && <img className="subject-backdrop" key={backdrop_path} alt="" onError={e=>{e.currentTarget.hidden=true}} src={'https://image.tmdb.org/t/p/w1280'+backdrop_path}/>}
    {preview ? <div className="subject-link">{label}</div> :
      <Link to={'/media/'+type+'/'+tmdb_id} state={{fromDebate:true}} className="subject-link">{label}</Link>}
  </>
}

export function SubjectPoll({current,candidates,save,busy,user,signIn}) {
  const total=candidates.reduce((n,c)=>n+c.votes,0)
  const open=!current.closed_at
  return <section aria-label="Encuesta" className={panel+' space-y-3 self-start min-w-0'}>
    <h3 className="flex items-center gap-2 text-xl font-bold"><ChartNoAxesColumn size={21}/>Encuesta</h3>
    <p className="catalog-detail" aria-live="polite">{open ? 'Elige una opción. Puedes cambiar o retirar tu voto.' : 'Votación cerrada.'}</p>
    {current.subject.options.map(name=>{
      const option=candidates.find(c=>c.name===name)
      if(!option) return null
      const percent=total?Math.round(option.votes*100/total):0
      return <button key={option.id} className="subject-choice" disabled={busy||!open} aria-pressed={option.voted}
        onClick={()=>user?save('vote',option):signIn()}>
        {option.voted?<Check size={19}/>:<Circle size={17}/>}
        <strong>{name}</strong><b>{percent} %</b>
        <span className="subject-track"><span style={{width:percent+'%'}}/></span>
        <small>{option.votes} {option.votes===1?'voto':'votos'}{option.voted&&(open?' · Retirar voto':' · Tu voto')}</small>
      </button>
    })}
  </section>
}

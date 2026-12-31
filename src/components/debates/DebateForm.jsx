import { useId, useState } from 'react'
import { SubjectEditor } from './DebateSubject.jsx'
import { normalizeName } from '../../services/debateNames.js'
import DebateFilters from './DebateFilters.jsx'
import { resolveTopics } from '../../services/debateKeywords.js'
import { matchesFilter } from '../../services/debateCatalog.js'
import DebateHeader from './DebateHeader.jsx'
import HeaderImages from './HeaderImages.jsx'
import Icon from './Icon.jsx'
import { catalogs, field, panel, primary, secondary } from './ui.js'

function DebateScope({ title, children, checked, onChange }) {
  const id = useId()
  return <label>
    <input type="radio" name="scope" checked={checked} onChange={onChange}
      aria-labelledby={id} aria-describedby={id+'-description'} className="self-start mt-0.5" />
    <span>
      <span id={id}>{title}</span>
      <span id={id+'-description'} className="block mt-1 font-normal text-[var(--muted)]">{children}</span>
    </span>
  </label>
}

export default function DebateForm({ current, supportsSubjects, candidates = [], save, busy, cancel }) {
  const [draft,setDraft] = useState({
    title:current?.title || '', topic:current?.topic || '', description:current?.description || '',
    candidate_type:current ? current.candidate_type || 'person' : '',
    candidate_filter:current?.candidate_filter || [],
    header_images:current?.header_images || [],
  })
  const [specific,setSpecific] = useState(!!current?.subject)
  const [entry,select] = useState(current?.subject || null)
  const [poll,setPoll] = useState(!!current?.subject?.options.length)
  const [options,setOptions] = useState(()=>current?.subject?.options.length ? current.subject.options : ['',''])
  const normalized = options.map(normalizeName).filter(Boolean)
  const duplicate = new Set(normalized).size !== normalized.length
  const invalid = specific && (!entry || (poll && (duplicate || normalized.length !== options.length)))
  const locked = candidates.length > 0 || !!current?.subject
  const {candidate_type:type,candidate_filter:filter,header_images:images} = draft
  const titleMode = supportsSubjects && (type==='movie' || type==='tv')
  const subject = specific && entry ? {...entry,options:poll?options.map(o=>o.trim()):[]} : null
  const content = specific ? {...draft,topic:draft.topic.trim() || (type==='tv'?'Series':'Cine'),
    candidate_filter:[],header_images:[],subject} : draft
  const [checking,setChecking] = useState(false)
  async function changeCatalog(nextType,nextFilter) {
    let checked = images
    // A poster pinned before a topic was chosen may only have genre IDs.
    if (nextType === type && nextFilter.some(id => id < 0) && images.some(image => image && !matchesFilter(image,nextFilter))) {
      setChecking(true)
      const result = await resolveTopics(type,images,nextFilter)
      setChecking(false)
      if (result.partial) {
        window.alert('No se pudieron comprobar las imágenes en TMDB. Vuelve a intentarlo o quita las imágenes antes de cambiar el filtro.')
        return
      }
      checked = result.entries
    }
    const nextImages = checked.map(image => nextType === type && image && matchesFilter(image,nextFilter) ? image : null)
    if (images.some((image,i) => image && !nextImages[i]) &&
        !window.confirm('Se quitarán las imágenes que no coincidan con el nuevo catálogo o filtro. ¿Continuar?')) return
    if(nextType!==type) {
      select(null)
      if(nextType==='person') setSpecific(false)
    }
    setDraft(previous => ({...previous,candidate_type:nextType,candidate_filter:nextFilter,header_images:nextImages}))
  }
  function textField(name) {
    return {name,value:draft[name],onChange:e => setDraft({...draft,[name]:e.target.value})}
  }
  async function submit(e) {
    e.preventDefault()
    if (checking || invalid) return
    const {title,topic,description,header_images} = content
    const data = locked ? {title,topic,description,header_images} : content
    if (await save(current ? 'updateDebate' : 'create',data)) cancel()
  }
  return <form className={panel + ' space-y-4'} onSubmit={submit}>
    <h2 className="text-xl font-black">{current ? 'Editar debate' : 'Nuevo debate'}</h2>
    <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
      <label className="font-bold">Pregunta<input required pattern=".*\S.*" className={field + ' mt-1'} {...textField('title')} maxLength={160} placeholder={specific?'¿Qué te ha parecido el final?':'¿Cuál es la mejor película de la historia?'} /></label>
      <label className="font-bold">Temática<input required={!specific} pattern=".*\S.*" className={field + ' mt-1'} {...textField('topic')} maxLength={60} placeholder={specific?(type==='tv'?'Series':'Cine'):'Cine clásico, comedia, dirección…'} /></label>
    </div>
    <fieldset disabled={locked || checking}>
      <legend className="font-bold">¿Sobre qué quieres debatir?</legend>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
        {Object.entries(catalogs).map(([key, catalog]) => <label key={key} className={locked ? 'cursor-default' : 'cursor-pointer'}>
          <input type="radio" className="peer sr-only" name="candidate_type" value={key} checked={key === type} onChange={() => changeCatalog(key,[])} required />
          <span className="flex flex-col items-center justify-center gap-2 rounded-xl border border-gray-200 px-1 py-3 text-xs font-bold text-gray-600 transition-colors peer-checked:border-[var(--accent)] peer-checked:bg-blue-50 peer-checked:text-[color:var(--accent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 hover:bg-gray-50 sm:flex-row sm:text-base">
            <Icon name={key} size={22} />{catalog.label}
          </span>
        </label>)}
      </div>
      {titleMode && !current && <fieldset className="mt-4">
        <legend className="font-bold mb-2">Tipo de debate</legend>
        <div className="subject-modes">
          <DebateScope title="Debate general" checked={!specific} onChange={()=>setSpecific(false)}>
            Los participantes proponen {type==='movie'?'películas':'series'} y votan por sus favoritas.
          </DebateScope>
          <DebateScope title={type==='movie'?'Sobre una película concreta':'Sobre una serie concreta'}
            checked={specific} onChange={()=>setSpecific(true)}>
            Elige una {type==='movie'?'película':'serie'} para comentarla, con o sin encuesta.
          </DebateScope>
        </div>
      </fieldset>}
      {specific && <SubjectEditor {...{type,entry,select,poll,setPoll,options,setOptions,duplicate,locked}}/>}
      {type && !specific && <DebateFilters key={type} {...{type,filter,locked,checking}} change={changeCatalog} />}
      {!type && <p className="mt-2 text-gray-600">Elige Personas para actores, actrices, directores y otros profesionales.</p>}
    </fieldset>
    <label className="block font-bold">Descripción opcional<textarea className={field + ' mt-1'} {...textField('description')} maxLength={1200} /></label>
    {type && !specific && <fieldset className="min-w-0" disabled={checking}><HeaderImages key={type} {...{type,filter,images,candidates}}
      onChange={header_images => setDraft({...draft,header_images})} /></fieldset>}
    {type && (!specific || entry) && <details className="space-y-2 rounded-xl bg-gray-50 p-3">
      <summary className="cursor-pointer font-bold text-blue-700">Vista previa de la cabecera</summary>
      <DebateHeader current={{...content,closed_at:current?.closed_at}} candidates={candidates} preview />
    </details>}
    <div className="flex flex-wrap gap-2">
      <button disabled={busy || checking || invalid} className={primary}>{current ? 'Guardar cambios' : 'Abrir debate'}</button>
      <button type="button" className={secondary} disabled={busy} onClick={cancel}>Cancelar</button>
    </div>
  </form>
}

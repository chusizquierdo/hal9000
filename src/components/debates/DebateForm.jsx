import { useState } from 'react'
import DebateFilters from './DebateFilters.jsx'
import { resolveTopics } from '../../services/debateKeywords.js'
import { matchesFilter } from '../../services/debateCatalog.js'
import DebateHeader from './DebateHeader.jsx'
import HeaderImages from './HeaderImages.jsx'
import Icon from './Icon.jsx'
import { catalogs, field, panel, primary, secondary } from './ui.js'

export default function DebateForm({ current, candidates = [], save, busy, cancel }) {
  const [draft,setDraft] = useState({
    title:current?.title || '', topic:current?.topic || '', description:current?.description || '',
    candidate_type:current ? current.candidate_type || 'person' : '',
    candidate_filter:current?.candidate_filter || [],
    header_images:current?.header_images || [],
  })
  const locked = candidates.length > 0
  const {candidate_type:type,candidate_filter:filter,header_images:images} = draft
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
    setDraft(previous => ({...previous,candidate_type:nextType,candidate_filter:nextFilter,header_images:nextImages}))
  }
  function textField(name) {
    return {name,value:draft[name],onChange:e => setDraft({...draft,[name]:e.target.value})}
  }
  async function submit(e) {
    e.preventDefault()
    if (checking) return
    const {title,topic,description,header_images} = draft
    const data = locked ? {title,topic,description,header_images} : draft
    if (await save(current ? 'updateDebate' : 'create',data)) cancel()
  }
  return <form className={panel + ' space-y-4'} onSubmit={submit}>
    <h2 className="text-xl font-black">{current ? 'Editar debate' : 'Nuevo debate'}</h2>
    <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
      <label className="font-bold">Pregunta<input required pattern=".*\S.*" className={field + ' mt-1'} {...textField('title')} maxLength={160} placeholder="¿Cuál es la mejor película de la historia?" /></label>
      <label className="font-bold">Temática<input required pattern=".*\S.*" className={field + ' mt-1'} {...textField('topic')} maxLength={60} placeholder="Cine clásico, comedia, dirección…" /></label>
    </div>
    <fieldset disabled={locked || checking}>
      <legend className="font-bold">¿Qué se puede proponer?</legend>
      <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
        {Object.entries(catalogs).map(([key, catalog]) => <label key={key} className={locked ? 'cursor-default' : 'cursor-pointer'}>
          <input type="radio" className="peer sr-only" name="candidate_type" value={key} checked={key === type} onChange={() => changeCatalog(key,[])} required />
          <span className="flex flex-col items-center justify-center gap-2 rounded-xl border border-gray-200 px-1 py-3 text-xs font-bold text-gray-600 transition-colors peer-checked:border-blue-600 peer-checked:bg-blue-50 peer-checked:text-blue-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 hover:bg-gray-50 sm:flex-row sm:text-base">
            <Icon name={key} size={22} />{catalog.label}
          </span>
        </label>)}
      </div>
      {type && <DebateFilters key={type} {...{type,filter,locked,checking}} change={changeCatalog} />}
      {!type && <p className="mt-2 text-gray-600">Elige Personas para actores, actrices, directores y otros profesionales.</p>}
    </fieldset>
    <label className="block font-bold">Descripción opcional<textarea className={field + ' mt-1'} {...textField('description')} maxLength={1200} /></label>
    {type && <fieldset className="min-w-0" disabled={checking}><HeaderImages key={type} {...{type,filter,images,candidates}}
      onChange={header_images => setDraft({...draft,header_images})} /></fieldset>}
    {type && <details className="space-y-2 rounded-xl bg-gray-50 p-3">
      <summary className="cursor-pointer font-bold text-blue-700">Vista previa de la cabecera</summary>
      <DebateHeader current={{...draft,closed_at:current?.closed_at}} candidates={candidates} preview />
    </details>}
    <div className="flex flex-wrap gap-2">
      <button disabled={busy || checking} className={primary}>{current ? 'Guardar cambios' : 'Abrir debate'}</button>
      <button type="button" className={secondary} disabled={busy} onClick={cancel}>Cancelar</button>
    </div>
  </form>
}

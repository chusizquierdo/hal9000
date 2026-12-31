import { useState } from 'react'
import { filmStrip } from '../../services/debateCatalog.js'
import CatalogSearch from './CatalogSearch.jsx'
import useCatalog from './useCatalog.js'
import Icon from './Icon.jsx'

function ImageSearch({ type, filter, slot, images, onPick, cancel }) {
  const lookup = useCatalog(type,filter,true)
  return <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-3 sm:p-4">
    <div className="flex items-center justify-between gap-2">
      <strong className="text-blue-700">Imagen {slot+1}</strong>
      <button type="button" className="font-bold text-blue-700 hover:underline" onClick={cancel}>Cerrar búsqueda</button>
    </div>
    <CatalogSearch {...{lookup,images,onPick}} />
  </div>
}

export default function HeaderImages({ type, filter, images, candidates, onChange }) {
  const [slot,setSlot] = useState(null)
  const photos = filmStrip(images,candidates)
  function replace(index,entry) {
    onChange(photos.map((_,i) => i === index ? entry : images[i] || null))
    setSlot(null)
  }
  return <fieldset className="min-w-0 space-y-3">
    <legend className="font-bold">Imágenes de cabecera <span className="font-normal text-gray-500">· Opcional</span></legend>
    <p className="text-gray-600">Elige hasta tres {type === 'person' ? 'retratos' : 'carteles'} de TMDB. No se añadirán como candidaturas. Los huecos libres se completan según los votos.</p>
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {photos.map((photo,i) => {
        const fixed = images[i]
        const action = fixed ? 'Cambiar' : 'Elegir'
        return <div key={i} className={'min-w-0 rounded-xl border p-2 sm:p-3 ' + (slot === i ? 'border-blue-600 bg-blue-50' : 'border-gray-200 bg-gray-50')}>
          <button type="button" aria-label={action+' imagen '+(i+1)} aria-expanded={slot === i}
            className="flex w-full flex-col items-center gap-2 sm:flex-row sm:gap-3 sm:text-left"
            onClick={() => setSlot(slot === i ? null : i)}>
            <span className="relative grid h-24 w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-900 text-sky-200 shadow-sm">
              {photo ? <img alt="" className="size-full object-cover" src={'https://image.tmdb.org/t/p/w185'+photo.image_path} /> : <Icon name="plus" size={22} />}
              <span className="absolute top-0 left-0 rounded-br-md bg-slate-950/85 px-1.5 text-xs font-bold text-white">{i+1}</span>
            </span>
            <span className="min-w-0 text-xs sm:text-sm">
              <span className="line-clamp-2 font-semibold">{fixed?.name || 'Automática'}</span>
              <span className="mt-1 inline-flex items-center gap-1 font-bold text-blue-700"><Icon name="search" size={14} />{action}</span>
            </span>
          </button>
          {fixed && <button type="button" aria-label={'Quitar imagen '+(i+1)}
            className="mt-2 w-full border-t border-gray-200 pt-2 text-xs font-bold text-red-600 hover:underline"
            onClick={() => replace(i,null)}>Quitar</button>}
        </div>
      })}
    </div>
    {slot !== null && <ImageSearch key={slot} {...{type,filter,slot,images}}
      onPick={entry => replace(slot,entry)} cancel={() => setSlot(null)} />}
  </fieldset>
}

import { useState } from 'react'

export default function Artwork({ entry, small }) {
  const [failed,setFailed] = useState(false)
  const size = small ? 'h-15 w-10' : 'h-30 w-20 sm:h-36 sm:w-24'
  return entry.image_path && !failed
    ? <img src={'https://image.tmdb.org/t/p/w185' + entry.image_path} alt="" loading="lazy"
        onError={() => setFailed(true)} className={size + ' shrink-0 rounded-lg object-cover object-top shadow-sm'} />
    : <span aria-hidden className={size + ' grid shrink-0 place-items-center rounded-lg bg-indigo-100 font-black text-indigo-700'}>
        {entry.name.split(/\s+/).slice(0,2).map(s => s[0]).join('').toUpperCase()}
      </span>
}

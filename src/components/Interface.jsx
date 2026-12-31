import { useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Film, Star, SearchX, X } from 'lucide-react'

export function Brand() {
  return <span className="hal-brand"><img src="/favicon.svg" alt="" width="34" height="34"/>HAL<span>9000</span></span>
}

export function Button({children, variant='primary',className='',...props}) {
  return <button type="button" className={'hal-button '+variant+' '+className} {...props}>{children}</button>
}

export function SectionTitle({children,actions}) {
  return <div className="hal-title"><h1>{children}</h1>{actions}</div>
}

export function EmptyState({error=false,children,action}) {
  return <div className="hal-empty" role={error?'alert':'status'}><SearchX size={32}/><p>{children}</p>{action}</div>
}

export function Poster({src,title='',...props}) {
  return src ? <img src={src} alt={title} loading="lazy" className="hal-poster" {...props}/>
    : <div className="hal-poster fallback" role="img" aria-label="Sin cartel"><Film size={34}/></div>
}

export function Skeleton({children}) {
  return <div role="status"><span className="sr-only">{children}</span>
    <div aria-hidden="true" className="cinema-grid">{Array.from({length:6},(_,i)=><div key={i} className="hal-skeleton"/>)}</div>
  </div>
}

export function Modal({title,onClose,children}) {
  const ref = useRef(null)
  useEffect(()=>{
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  },[])
  return <dialog ref={ref} aria-label={title} className="hal-dialog" onCancel={onClose}
    onClick={event=>{ if (event.target===ref.current) onClose() }}>
    <div className="hal-dialog-inner">
      <button className="hal-icon hal-close" type="button" aria-label="Cerrar" onClick={onClose}><X/></button>
      {children}
    </div>
  </dialog>
}

export function Pager({page,total,onChange,dragProps}) {
  if(total<2) return null
  const first = Math.max(1,Math.min(page-2,total-4))
  const jump = (n,title,icon,disabled,direction) => <button className="hal-icon" disabled={disabled} {...(direction && dragProps?.(direction))}
    onClick={()=>onChange(n)} title={title} aria-label={title}>{icon}</button>
  return <nav className="hal-pager" aria-label="Paginación">
    {jump(1,'Primera página',<ChevronsLeft/>,page<=1)}
    {jump(page-1,'Página anterior',<ChevronLeft/>,page<=1,'prev')}
    <span>{page} / {total}</span>
    {Array.from({length:Math.min(5,total)},(_,i)=>first+i).map(n=>
      <button key={n} aria-current={page===n?'page':undefined} onClick={()=>onChange(n)}>{n}</button>)}
    {jump(page+1,'Siguiente página',<ChevronRight/>,page>=total,'next')}
    {jump(total,'Última página',<ChevronsRight/>,page>=total)}
  </nav>
}

export function CatalogCard({title,poster,detail,score,onOpen,children}) {
  return <article className="film-card">
    <div className="film-art">
      <Poster src={poster}/>
      {score>0 && <span className="film-score"><Star size={15} fill="currentColor"/>{score.toFixed(1)}</span>}
      {children}
    </div>
    <div className="film-copy">
      <h2><button onClick={onOpen}>{title}</button></h2>
      <p className="catalog-detail">{detail}</p>
    </div>
  </article>
}

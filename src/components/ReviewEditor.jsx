import { useRef } from 'react'
import { Bold, EyeOff, Italic, Minus, Plus, Star } from 'lucide-react'
import { Button } from './Interface.jsx'
import './film.css'

function Rating({score,onChange}) {
  const change = value => onChange(Math.min(10,Math.max(.5,value)))
  return <fieldset className="rating">
    <legend>Tu puntuación</legend>
    <div className="rating-step">
      <button type="button" className="hal-icon" aria-label="Bajar medio punto" disabled={score<=.5} onClick={()=>change(score-.5)}><Minus/></button>
      <output aria-live="polite">{score.toFixed(1)} <small>/ 10</small></output>
      <button type="button" className="hal-icon" aria-label="Subir medio punto" disabled={score>=10} onClick={()=>change(score+.5)}><Plus/></button>
    </div>
    <div className="rating-stars" role="slider" aria-label="Tu puntuación" tabIndex={0}
      aria-valuenow={score} aria-valuemin={.5} aria-valuemax={10} aria-valuetext={score+' de 10'}
      onKeyDown={event=>{
        const values = {Home:.5,End:10,ArrowLeft:score-.5,ArrowDown:score-.5,ArrowRight:score+.5,ArrowUp:score+.5}
        if (Object.prototype.hasOwnProperty.call(values,event.key)) {
          event.preventDefault()
          change(values[event.key])
        }
      }}>
      {Array.from({length:10},(_,i)=><span key={i} aria-hidden="true" onClick={()=>change(i+1)}>
        <Star fill="currentColor"/>
        <Star fill="currentColor" style={{clipPath:'inset(0 '+(score>=i+1 ? 0 : score>i ? 50 : 100)+'% 0 0)'}}/>
      </span>)}
    </div>
  </fieldset>
}

export default function ReviewEditor({comment,onText,rating,onRating,busy,label,onSave,required=false,children}) {
  const field = useRef(null)
  function format(before,after=before) {
    const input=field.current
    const {selectionStart:start,selectionEnd:end}=input
    onText(comment.slice(0,start)+before+comment.slice(start,end)+after+comment.slice(end))
    requestAnimationFrame(()=>{
      input.focus()
      input.setSelectionRange(start+before.length,end+before.length)
    })
  }
  return <form className="review-editor" onSubmit={event=>{event.preventDefault();onSave(event)}}>
    <Rating score={rating} onChange={onRating}/>
    <label htmlFor="review-textarea">Escribe tu reseña</label>
    <div className="writing">
      <textarea ref={field} id="review-textarea" placeholder="¿Qué te ha parecido? Cuéntale a la comunidad tus impresiones..."
        rows={5} value={comment} onChange={e=>onText(e.target.value)} required={required}/>
      <div role="group" aria-label="Formato">
        <button type="button" aria-label="Negrita" title="Negrita" onClick={()=>format('**')}><Bold size={17}/></button>
        <button type="button" aria-label="Cursiva" title="Cursiva" onClick={()=>format('*')}><Italic size={17}/></button>
        <button type="button" onClick={()=>format('[spoiler]','[/spoiler]')}><EyeOff size={17}/>Spoiler</button>
      </div>
    </div>
    {children}
    <Button type="submit" disabled={busy}>{label}</Button>
  </form>
}

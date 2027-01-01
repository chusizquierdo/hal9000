import { useEffect, useState } from 'react'
import { Timer } from 'lucide-react'
import { ALL_QUIZ_QUESTIONS } from './quizData.jsx'
import { catalog, matchTitle, photo, shuffle } from './gameUtils.js'
import { Feedback, Results, Round } from './GameUI.jsx'

const seconds = 20
const newQuiz = () => shuffle(ALL_QUIZ_QUESTIONS).slice(0,20)

function Question({question, index, total, score, onNext, onPoint}) {
  const [selected, setSelected] = useState(null)
  const [left,setLeft] = useState(seconds)
  const [image,setImage] = useState(null)
  const answered = selected !== null || !left
  const correct = question.respuestaCorrecta

  useEffect(()=>{
    window.scrollTo(0,0)
    const controller = new AbortController()
    catalog('search/movie?language=es-ES&query='+encodeURIComponent(question.tituloPelicula),controller.signal)
      .then(({results})=>{
        if (!controller.signal.aborted) setImage(photo(matchTitle(results,question.tituloPelicula)?.backdrop_path,'w780'))
      })
      .catch(()=>{}) // La pregunta también funciona sin fotograma.
    return ()=>controller.abort()
  },[question])
  useEffect(()=>{
    if (answered) return
    const end = Date.now()+seconds*1000
    const tick = ()=>setLeft(Math.max(0,Math.ceil((end-Date.now())/1000)))
    const timer = setInterval(tick,250)
    return ()=>clearInterval(timer)
  },[answered])
  return <div className="game-panel">
    <Round label="Pregunta" index={index+1} total={total} score={score}>
      <span className="game-clock" data-low={left<=5}><Timer size={16}/>{left} s</span>
    </Round>
    <div className="game-track"><div style={{width:100*left/seconds+'%'}}/></div>
    <div className="quiz-scene">
      {image && <img src={image} alt="" data-clear={answered} onError={()=>setImage(null)}/>}
      <h2>{question.pregunta}</h2>
    </div>
    <div className="game-options">{question.opciones.map(({id,texto})=>
      <button key={id} disabled={answered}
        data-answer={answered ? id===correct ? 'yes' : id===selected ? 'no' : '' : ''}
        onClick={()=>{setSelected(id); if(id===correct) onPoint()}}>
        <span>{id}</span>{texto}
      </button>)}</div>
    {answered && <Feedback success={selected===correct}
      title={selected===correct ? '¡Correcto! +1 punto' : (left ? 'La respuesta era ' : 'Tiempo agotado. Era ')+question.opciones.find(o=>o.id===correct)?.texto}
      action={index+1===total ? 'Ver resultados' : 'Siguiente pregunta'} onNext={onNext}>
      <p>{question.curiosidad}</p>
    </Feedback>}
  </div>
}

export default function QuizGame({userId}) {
  const [questions,setQuestions] = useState(newQuiz)
  const [index,setIndex] = useState(0)
  const [score,setScore] = useState(0)
  if (index===questions.length) return <Results title="Puntuación final" userId={userId} field="quiz_score"
    score={score} unit={' / '+questions.length} onRestart={()=>{setQuestions(newQuiz()); setScore(0); setIndex(0)}}/>
  return <Question key={index} question={questions[index]} index={index} total={questions.length}
    score={score} onNext={()=>setIndex(index+1)} onPoint={()=>setScore(score+1)}/>
}

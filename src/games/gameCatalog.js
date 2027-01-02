import { Dices, Grid2x2, ListOrdered, Puzzle, Search, Aperture } from 'lucide-react'
import { challenges } from './challenges.js'

export const games = {
  ...challenges,
  quiz: { name:'Trivial Quiz', icon:Dices, meta:'20 preguntas', color:'red',
    summary:'Pon a prueba lo que sabes de cine.',
    rules:'Elige una de las cuatro respuestas en 20 segundos. Cada acierto suma un punto. Tras responder verás una curiosidad de la película.' },
  pixel: { name:'Pixelado', icon:Grid2x2, meta:'20 rostros', color:'blue',
    summary:'Reconoce a la estrella antes de que se aclare la foto.',
    rules:'Empiezas con 120 puntos por rostro. Pierdes 3 cada medio segundo. Cuando quedan 60 puedes pedir una pista. Los puntos se acumulan al terminar la partida.' },
  timeline: { name:'Cronología', icon:ListOrdered, meta:'10 rondas', color:'amber',
    summary:'Ordena cinco películas por fecha de estreno.',
    rules:'Coloca primero la película más antigua y al final la más reciente. Arrastra las fichas o usa las flechas. Ganas 100 puntos al primer intento y 60 al segundo.' },
  wordle: { name:'Wordle de Cine', icon:Puzzle, meta:'10 películas', color:'violet',
    summary:'Adivina el título a partir de los fotogramas.',
    rules:'Tienes cuatro intentos por película. Fallar o pasar revela el siguiente fotograma. Puedes ganar 1000, 600 o 200 puntos. El último intento es de práctica.' },
  soup: { name:'Sopa de Letras', icon:Search, meta:'3 niveles', color:'green',
    summary:'Encuentra diez títulos escondidos en la cuadrícula.',
    rules:'Desliza sobre las letras o toca la primera y la última. Busca en horizontal, vertical y diagonal. En difícil también hay palabras al revés. Gana el menor tiempo de cada nivel.' },
  match: { name:'CineMatch', icon:Aperture, meta:'8 parejas', color:'pink',
    summary:'Relaciona cada intérprete con su película.',
    rules:'Selecciona una persona y un cartel en cualquier orden. Acierta para sumar 100 puntos. Cada fallo resta 25 puntos y una de tus tres vidas.' }
}
export const gameIds = Object.keys(games)
const levels = ['easy','normal','hard']
export const scoreFields = ['quiz_score','pixel_score','timeline_score','wordle_score',
  ...levels.flatMap(level => ['sopa_'+level+'_time', 'match_'+level+'_score'])]

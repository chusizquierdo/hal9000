import { Swords, BookOpen, Clapperboard, Drama, ScanSearch, Waypoints } from 'lucide-react'

export const challenges = {
  infiltrado: {
    name:'El infiltrado', icon:ScanSearch, color:'noir', rounds:4,
    summary:'Uno de estos cuatro carteles está fuera de lugar. ¿Cuál es?',
    rules:'Busca la película que rompe la regla de cada ronda. Puede ser por dirección, reparto, década o saga. Sumas 100 puntos por acierto y al final de cada ronda descubrirás el vínculo.'
  },
  taquilla: {
    name:'Duelo de películas', icon:Swords, color:'jade', rounds:10,
    summary:'Enfrenta dos películas en ocho categorías o prueba el modo mixto.',
    rules:'Elige una categoría o juega en modo mixto. En cada una de las diez rondas, toca el cartel que responda a la pregunta. En Estreno gana la película más antigua. En Rentabilidad se divide la recaudación mundial entre el presupuesto. Cada acierto suma 100 puntos y otros 25 por cada acierto anterior de la racha. Un fallo reinicia la racha.'
  },
  reparto: {
    name:'Reparto secreto', icon:Drama, color:'ruby', rounds:5,
    summary:'Descubre el título antes de que aparezca la estrella del reparto.',
    rules:'Adivina la película con una sola cara para ganar 1000 puntos. Cada pista revela a otra persona del reparto y baja el premio a 750, 500 y 250 puntos. La última pista te da la dirección y el año por 100 puntos. Solo tienes un intento por película.'
  },
  'seis-grados': {
    name:'Seis grados de cine', icon:Waypoints, color:'indigo', rounds:3,
    summary:'Conecta a dos intérpretes a través de sus películas en común.',
    rules:'En cada paso elige una película y alguien que comparta reparto con tu intérprete actual. Conecta los dos rostros en seis pasos como máximo, sin repetir películas ni personas. Puedes deshacer pasos. La ruta más corta del tablero vale 1000 puntos. Cada paso de más resta 150. Si revelas la solución, pasas sin sumar.'
  },
  direccion: {
    name:'¿Quién dirige?', icon:Clapperboard, color:'copper', rounds:5,
    summary:'Tres películas, cuatro rostros y una sola persona tras la cámara.',
    rules:'Fíjate en los tres carteles y elige quién dirigió las tres películas. Cada acierto vale 100 puntos.'
  },
  sinopsis: {
    name:'Sinopsis a ciegas', icon:BookOpen, color:'plum', rounds:5,
    summary:'Lee el argumento con los nombres ocultos y adivina la película.',
    rules:'Elige el título que corresponde al argumento. Empiezas con 1000 puntos en juego. Ver el género, el año y el reparto reduce el premio a 750, 500 y 250 puntos. Tienes un intento por ronda.'
  }
}

export const challengeIds = Object.keys(challenges)

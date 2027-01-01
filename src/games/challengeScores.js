import { supabase } from '../services/supabaseClient.js'
import { directory } from '../services/directory.js'
import { challengeIds } from './challenges.js'
import { duelScoreId, modeIds } from './duel.js'

export const scoreIds = [...challengeIds.filter(game=>game!=='taquilla'),...modeIds.map(duelScoreId)]

export const onlineScores = import.meta.env.VITE_CINEMA_GAME_SCORES === 'true'
const key = (userId,game) => 'hal:cinema:'+userId+':'+game

export async function marks(userId,signal) {
  if (!onlineScores) {
    return Object.fromEntries(scoreIds.map(game=>[game,Number(localStorage.getItem(key(userId,game)))]))
  }
  const {data,error} = await supabase.from('cinema_game_scores').select('game,score').eq('user_id',userId).abortSignal(signal)
  if (error) throw error
  return Object.fromEntries(data.map(row=>[row.game,row.score]))
}

export async function recordChallenge(userId,game,score) {
  if (!score) return 'Sin puntos en esta partida.'
  if (onlineScores) {
    const {data,error} = await supabase.from('cinema_game_scores').upsert({user_id:userId,game,score})
      .select('score').single()
    if (error) throw error
    return 'Tu récord es de '+data.score+' puntos.'
  }
  const storageKey = key(userId,game)
  try {
    const previous = Number(localStorage.getItem(storageKey))
    if (previous>=score) return 'Tu récord en este dispositivo es de '+previous+' puntos.'
    localStorage.setItem(storageKey,String(score))
    return 'Nuevo récord guardado en este dispositivo.'
  } catch {
    return 'No se pudo guardar la marca en este dispositivo.'
  }
}

export async function topScores(game,signal) {
  const {data,error} = await supabase.from('cinema_game_scores').select('user_id,score')
    .eq('game',game).order('score',{ascending:false}).order('user_id').limit(10).abortSignal(signal)
  if (error) throw error
  if (!data.length) return []
  const names = await directory(supabase,'id,username',query=>query.in('id',data.map(row=>row.user_id)).abortSignal(signal))
  if (names.error) throw names.error
  return data.map(row=>({...row, name:names.data.find(p=>p.id===row.user_id)?.username || 'Cinéfilo'}))
}

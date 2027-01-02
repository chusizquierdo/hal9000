import { supabase } from '../services/supabaseClient.js'
import { challengeIds } from './challenges.js'
import { duelScoreId, modeIds } from './duel.js'

export const scoreIds = [...challengeIds.filter(game=>game!=='taquilla'),...modeIds.map(duelScoreId)]
export const onlineScores = import.meta.env.VITE_CINEMA_GAME_SCORES === 'true'
const localServer = import.meta.env.LOCAL_GAME_SCORES
export const deviceOnly = !onlineScores && !localServer
const key = (userId,game) => 'hal:cinema:'+userId+':'+game

function deviceMark(userId,game) {
  if (!userId || onlineScores) return 0
  try {
    return Number(localStorage.getItem(key(userId,game))) || 0
  } catch {
    return 0
  }
}

async function localRequest(body,signal) {
  const headers = {'Content-Type':'application/json'}
  if (body.action!=='load' || !body.game) {
    const {data:{session}} = await supabase.auth.getSession()
    if (!session || session.user.is_anonymous) throw new Error('Sesión no disponible')
    headers.Authorization = 'Bearer '+session.access_token
  }
  const response = await fetch('/api/local-scores',{method:'POST',headers,body:JSON.stringify(body),signal})
  if (!response.ok) throw new Error('Clasificación local no disponible')
  return response.json()
}

export async function marks(userId,signal) {
  const scores = Object.fromEntries(scoreIds.map(game=>[game,deviceMark(userId,game)]))
  if (deviceOnly) return scores
  let rows
  if (localServer) {
    rows = await localRequest({action:'load'},signal)
  } else {
    const {data,error} = await supabase.from('cinema_game_scores').select('game,score').eq('user_id',userId).abortSignal(signal)
    if (error) throw error
    rows = data
  }
  for (const {game,score} of rows) scores[game] = Math.max(score,scores[game] || 0)
  return scores
}

export async function recordChallenge(userId,game,score) {
  if (!score) return 'Sin puntos en esta partida.'
  if (localServer) {
    const result = await localRequest({action:'save',game,score})
    return 'Tu récord en la clasificación local es de '+result.score+' puntos.'
  }
  if (onlineScores) {
    const {data,error} = await supabase.from('cinema_game_scores').upsert({user_id:userId,game,score})
      .select('score').single()
    if (error) throw error
    return 'Tu récord es de '+data.score+' puntos.'
  }
  try {
    const previous = deviceMark(userId,game)
    if (previous>=score) return 'Tu récord en este dispositivo es de '+previous+' puntos.'
    localStorage.setItem(key(userId,game),String(score))
    return 'Nuevo récord guardado en este dispositivo.'
  } catch {
    return 'No se pudo guardar la marca en este dispositivo.'
  }
}

// Fetch the entire ranking so search and pagination keep each player's position.
async function sharedScores(game,signal) {
  if (localServer) return localRequest({action:'load',game},signal)
  if (deviceOnly) return []
  const rows = []
  const size = 500
  while (!signal.aborted) {
    const {data,error} = await supabase.from('cinema_game_scores').select('user_id,score')
      .eq('game',game).order('score',{ascending:false}).order('user_id')
      .range(rows.length,rows.length+size-1).abortSignal(signal)
    if (error) throw error
    rows.push(...data)
    if (data.length<size) break
  }
  return rows
}

export async function rankingScores(game,userId,signal) {
  const rows = await sharedScores(game,signal)
  const scores = new Map(rows.map(row=>[row.user_id,row.score]))
  const personal = deviceMark(userId,game)
  // Older device-only marks are private. Never submit them to a shared leaderboard.
  if (deviceOnly && personal) scores.set(userId,personal)
  return {scores,personal:personal>(scores.get(userId) || 0) ? personal : 0}
}

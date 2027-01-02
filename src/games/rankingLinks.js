import { duelScoreId, modeIds } from './duel.js'

export function rankingUrl(game,mode) {
  const id = game==='soup' ? 'sopa' : game
  const params = new URLSearchParams({juego:id})
  if (id==='taquilla' && modeIds.includes(mode)) params.set('modo',mode)
  if (['sopa','match'].includes(id) && ['easy','normal','hard'].includes(mode)) params.set('nivel',mode)
  return '/leaderboard?'+params
}

export function resultRankingUrl(field) {
  const mode = modeIds.find(id=>duelScoreId(id)===field)
  if (mode) return rankingUrl('taquilla',mode)
  const [game,level] = field.split('_')
  return rankingUrl(game,level)
}

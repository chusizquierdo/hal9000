// In-memory sandbox for Vercel Preview. No account data or Supabase writes.
import { existingCandidate, normalizeName } from './debateNames.js'

export const profiles = { '': 'Visitante', ana:'Ana', leo:'Leo', admin:'Administración' }
const people = [
  [525, 'Christopher Nolan', '/xuAIuYSmsUzKlUMBFGVZaWsY3DZ.jpg'],
  [1032, 'Martin Scorsese', '/g3DjfKsgZQWZiw30I20hZVk1oMX.jpg'],
  [488, 'Steven Spielberg', '/tZxcg19YQ3e8fJ0pOs7hjlnmmr6.jpg'],
  [138, 'Quentin Tarantino', '/1gjcpAa99FAOWGnrUvHEXXsRs7o.jpg'],
  [5064, 'Meryl Streep', '/g5cVxQBAQ3AXt3LhdBXtbbN47Uc.jpg'],
  [1813, 'Anne Hathaway', '/s6tflSD20MGz04ZR2R1lZvhmC4Y.jpg'],
].map(([tmdb_id, name, image_path]) => ({tmdb_id, name, image_path}))

export const suggestions = query => people.filter(p => normalizeName(p.name).includes(normalizeName(query)))
const now = () => new Date().toISOString()
const start = new Date(Date.now() - 86400000 * 3).toISOString()
const debates = [
  { id:'directores', topic:'Dirección', title:'¿Quién es el mejor director de la historia?',
    description:'Piensa en una escena que no hayas podido olvidar. ¿Quién estaba detrás de la cámara?',
    created_at:start, candidates:people.slice(0,4).map((person,i) => ({
      ...person, id:String(i), voters:[['ana','leo','admin'],['ana','admin'],['leo'],[]][i]
    })),
    comments:[
      {id:'a', created_at:start, author_id:'ana', candidate_id:'1', body:'El plano secuencia del Copacabana en Uno de los nuestros me sigue pareciendo insuperable.', fans:['leo']},
      {id:'b', created_at:start, author_id:'leo', candidate_id:'1', parent_id:'a', body:'Y cómo usa la música para meternos en la escena.', fans:[]},
    ] },
  { id:'actrices', topic:'Actrices', title:'¿Quién es la mejor actriz?', created_at:start,
    closed_at:now(), comments_locked:true, comments:[],
    candidates:people.slice(4).map((person,i) => ({...person, id:String(i), voters:i ? ['leo'] : ['ana','leo']})) },
]
export function load(id,user) {
  const current = debates.find(d => d.id === id) || debates[0]
  return structuredClone({
    debates, current,
    participants:new Set(current.candidates.flatMap(c => c.voters)).size,
    candidates:current.candidates.map(c => ({...c,votes:c.voters.length,voted:c.voters.includes(user)}))
      .sort((a,b) => b.votes-a.votes),
    comments:current.comments.map(c => ({...c,username:profiles[c.author_id],likes:c.fans.length,liked:c.fans.includes(user)}))
  })
}
function toggle(ids,user) {
  return ids.includes(user) ? ids.filter(id => id !== user) : [...ids,user]
}
export function write(action,data,target,user) {
  const debate = debates.find(d => d.id === target)
  const id = crypto.randomUUID()
  if (!user || (['close','create'].includes(action) && user !== 'admin')) throw new Error()
  if (action === 'create') {
    debates.unshift({...data,id,created_at:now(),candidates:[],comments:[]})
    return {id}
  }
  if ((debate.closed_at && ['propose','vote','close'].includes(action)) ||
      (debate.comments_locked && action === 'comment')) throw new Error()
  const candidate = debate.candidates.find(c => c.id === data.id)
  const comment = debate.comments.find(c => c.id === data.id)
  switch (action) {
    case 'close':
      Object.assign(debate,data,{closed_at:now()})
      break
    case 'propose':
      if (existingCandidate(debate.candidates,data)) throw new Error()
      debate.candidates.push({...data,id,voters:[]})
      break
    case 'vote':
      candidate.voters = toggle(candidate.voters,user)
      break
    case 'comment':
      debate.comments.push({...data,id,created_at:now(),author_id:user,fans:[]})
      break
    case 'like':
      comment.fans = toggle(comment.fans,user)
      break
    case 'edit':
      if (comment.author_id !== user && !(user === 'admin' && data.body === null)) throw new Error()
      Object.assign(comment,data,{edited_at:now()})
  }
}

import { supabase } from './supabaseClient.js'

async function read(request) {
  const { data, error } = await request
  if (error) throw error
  return data
}

export async function load(id) {
  const debates = await read(supabase.from('debates').select('*')
    .order('created_at', {ascending:false}).order('id'))
  const current = debates.find(d => d.id === id) || debates[0]
  const results = current && await read(supabase.rpc('debate_results', {target:current.id}))
  return { debates, current, ...results }
}

// User IDs, timestamps, normalized names and vote totals never come from the form.
export function write(action, data, debate_id) {
  switch (action) {
    case 'create':
      return read(supabase.from('debates').insert(data).select('id').single())
    case 'updateDebate':
      return read(supabase.from('debates').update(data).eq('id',debate_id).select('id').single())
    case 'deleteDebate':
      return read(supabase.from('debates').delete().eq('id',debate_id).select('id').single())
    case 'close':
      return read(supabase.from('debates').update(data).eq('id',debate_id).is('closed_at',null).select('id').single())
    case 'reopen':
      // Match the exact closure so a stale confirmation cannot undo a later one.
      return read(supabase.from('debates').update({closed_at:null})
        .eq('id',debate_id).eq('closed_at',data.closedAt).select('id').single())
    case 'propose':
      return read(supabase.from('debate_candidates').insert({ debate_id, ...data }))
    case 'vote':
      return read(data.voted
        ? supabase.from('debate_votes').delete().eq('candidate_id',data.id)
        : supabase.from('debate_votes').insert({ debate_id, candidate_id:data.id }))
    case 'comment':
      return read(supabase.from('debate_comments').insert({ debate_id, ...data }))
    case 'edit':
      return read(supabase.from('debate_comments').update({body:data.body}).eq('id',data.id).select('id').single())
    case 'like':
      return read(data.liked
        ? supabase.from('debate_comment_likes').delete().eq('comment_id',data.id)
        : supabase.from('debate_comment_likes').insert({ comment_id:data.id }))
    default:
      throw new Error('Acción desconocida')
  }
}

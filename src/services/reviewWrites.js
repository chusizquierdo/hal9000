// Concurrent submissions can both check for an existing review before either inserts.
// The database unique constraint is authoritative, even with multiple devices.
export async function insertReviewOnce(client, payload) {
  const result = await client.from('reviews').insert(payload);
  if (result.error?.code !== '23505') return result;

  const existing = await client.from('reviews')
    .select('comment,rating')
    .eq('user_id', payload.user_id)
    .eq('media_id', payload.media_id)
    .maybeSingle();
  if (existing.error || !existing.data) return result;
  if (existing.data.comment === payload.comment && Number(existing.data.rating) === Number(payload.rating)) {
    return { data: existing.data, error: null };
  }
  return { data: null, error: new Error('Ya tienes una reseña de este título. Tu nuevo texto no se ha guardado. Edítala desde la ficha para sustituirla.') };
}

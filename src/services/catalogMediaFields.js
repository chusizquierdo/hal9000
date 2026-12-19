export function catalogMediaFields(...sources) {
  const fields = {};
  for (const media of sources) {
    if (!media) continue;
    const date = media.release_date || media.first_air_date || '';
    if (fields.feed_release_year === undefined && /^[1-9]\d{3}-/.test(date)) {
      fields.feed_release_year = Number(date.slice(0, 4));
    }
    const ids = media.genres?.map(genre => genre.id) ?? media.genre_ids;
    if (fields.feed_genre_ids === undefined && Array.isArray(ids)) {
      const known = [...new Set(ids.filter(id => Number.isInteger(id) && id > 0 && id <= 2147483647))];
      // Some TMDB search results omit genres. Don't erase metadata already saved.
      if (known.length) fields.feed_genre_ids = known;
    }
  }
  return fields;
}

export async function saveWithCatalogMetadata(save, payload, ...sources) {
  const fields = catalogMediaFields(...sources.filter(source => !source?.id || String(source.id) === String(payload.api_id)));
  const result = await save({ ...payload, ...fields });
  if (Object.keys(fields).length && ['PGRST204', '42703'].includes(result.error?.code)
      && /feed_release_year|feed_genre_ids/.test(result.error?.message || '')) {
    return save(payload);
  }
  return result;
}

export async function ensureCatalogItem(client, payload) {
  const find = async () => {
    const result = await client.from('media_items').select('id,media_type').eq('api_id',payload.api_id).maybeSingle()
    if (result.data && result.data.media_type !== payload.media_type)
      return {error:new Error('El identificador ya corresponde a otro tipo de título.')}
    return result
  }
  const existing = await find()
  if (existing.data || existing.error) return existing
  // Older databases still support direct inserts. Migrated databases require TMDB verification.
  const result = await client.from('media_items').insert(payload).select('id').single()
  if (result.error?.code === '23505') return find()
  if (result.error?.code !== '42501') return result
  return client.functions.invoke('catalog', {body:{id:payload.api_id,type:payload.media_type}})
}

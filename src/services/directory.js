// Compatibility while the migration is pending. Never retry permission errors.
export async function directory(client, fields, customize = q => q) {
  const result = await customize(client.from('hal_public_profiles').select(fields))
  if (!['42P01','PGRST205'].includes(result.error?.code)) return result
  return customize(client.from('profiles').select(fields.replace('review_count','reviews(count)')))
}

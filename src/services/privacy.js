const lifetime = 7 * 86400000
export function purgeDrafts(storage, userId, now = Date.now()) {
  try {
    for (const key of Object.keys(storage)) {
      if (!key.startsWith('hal9000.draft.')) continue
      let stamp
      try {
        const draft = JSON.parse(storage.getItem(key))
        stamp = draft?.savedAt
        if (draft && stamp == null) {
          storage.setItem(key, JSON.stringify({...draft,savedAt:now}))
          stamp = now
        }
      } catch { /* malformed draft */ }
      if ((userId && key.startsWith('hal9000.draft.' + userId + '.')) ||
          !Number.isFinite(stamp) || stamp + lifetime <= now) storage.removeItem(key)
    }
  } catch { /* El cierre de sesión funciona aunque se bloquee el almacenamiento. */ }
}

export async function avatarExtension(file) {
  if (file.size > 2 * 1024 * 1024) throw new Error('Elige una imagen de hasta 2 MB.')
  const bytes = new Uint8Array(await file.slice(0,12).arrayBuffer())
  const starts = (...signature) => signature.every((b,i) => bytes[i] === b)
  if (file.type === 'image/png' && starts(137,80,78,71,13,10,26,10)) return 'png'
  if (file.type === 'image/jpeg' && starts(255,216,255)) return 'jpg'
  if (file.type === 'image/webp' && starts(82,73,70,70) && String.fromCharCode(...bytes.slice(8))==='WEBP') return 'webp'
  throw new Error('Selecciona una imagen JPG, PNG o WebP válida.')
}

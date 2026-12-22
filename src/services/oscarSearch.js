import titles from '../data/oscarTitles.json'

export const normalizeOscarSearch = value => value.replace(/\*/g, ' ').trim().slice(0, 100)

function comparable(text) {
  return (text || '').toLocaleLowerCase('es').normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

// Algunos premios de las primeras galas se concedieron por varias obras a la vez.
export function oscarTitles(row) {
  const ids = row.FilmId?.split('|') || []
  const names = row.Film?.split('|') || []
  const spanish = names.map((name, i) => titles[ids[i]]?.es || name).join(' · ')
  const english = names.map((name, i) => titles[ids[i]]?.en || name).join(' · ')
  return { spanish, english: english !== spanish ? english : '' }
}

function personLabel(row) {
  const category = row.CanonicalCategory || row.Category || ''
  if (/^ACTRESS\b/i.test(category)) return 'Actriz'
  if (/^ACTOR\b/i.test(category)) return 'Actor'
  if (/^DIRECTING\b/i.test(category)) return 'Director/a'
  return 'Persona o entidad premiada'
}

export function searchOscarWinners(rows, { search, ceremony, category }) {
  const term = comparable(search)
  const films = new Map()
  const people = []
  if (!term) return { films: [], people }
  for (const row of rows) {
    if (ceremony && Number(row.Ceremony) !== Number(ceremony)) continue
    if (category && row.CanonicalCategory !== category) continue
    const { spanish, english } = oscarTitles(row)
    const titleMatch = [spanish, english, row.Film].some(title => {
      if (!title) return false
      const normalized = comparable(title)
      return normalized.includes(term) || (term.includes(' ') && (normalized + ' ' + row.Year).endsWith(term))
    })
    if (titleMatch) {
      const key = row.FilmId || JSON.stringify([row.Film, row.Year, row.Ceremony])
      if (!films.has(key)) films.set(key, { key, spanish, english, year: row.Year, awards: [] })
      films.get(key).awards.push(row)
    } else if (comparable(row.Name).includes(term)) {
      people.push({ ...row, match: personLabel(row) })
    }
  }
  return { films: [...films.values()], people }
}

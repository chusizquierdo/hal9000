import { supabase } from './supabaseClient.js'

const FIELDS = 'Ceremony,Year,CanonicalCategory,Category,Film,Name,Detail'
export const OSCAR_PAGE_SIZE = 24

const CATEGORY_LABELS = {
  "ACTOR IN A LEADING ROLE": "Actor protagonista",
  "ACTOR IN A SUPPORTING ROLE": "Actor de reparto",
  "ACTRESS IN A LEADING ROLE": "Actriz protagonista",
  "ACTRESS IN A SUPPORTING ROLE": "Actriz de reparto",
  "ANIMATED FEATURE FILM": "Película de animación",
  "ART DIRECTION": "Dirección artística / Diseño de producción",
  "ART DIRECTION (Black-and-White)": "Dirección artística (blanco y negro)",
  "ART DIRECTION (Color)": "Dirección artística (color)",
  "ASSISTANT DIRECTOR": "Ayudante de dirección",
  "AWARD OF COMMENDATION": "Reconocimiento de la Academia",
  "BEST PICTURE": "Película",
  "CASTING": "Reparto (casting)",
  "CINEMATOGRAPHY": "Fotografía",
  "CINEMATOGRAPHY (Black-and-White)": "Fotografía (blanco y negro)",
  "CINEMATOGRAPHY (Color)": "Fotografía (color)",
  "COSTUME DESIGN": "Vestuario",
  "COSTUME DESIGN (Black-and-White)": "Vestuario (blanco y negro)",
  "COSTUME DESIGN (Color)": "Vestuario (color)",
  "DANCE DIRECTION": "Dirección de baile",
  "DIRECTING": "Dirección",
  "DIRECTING (Comedy Picture)": "Dirección de comedia",
  "DIRECTING (Dramatic Picture)": "Dirección de drama",
  "DOCUMENTARY (Feature)": "Largometraje documental",
  "DOCUMENTARY (Short Subject)": "Cortometraje documental",
  "FILM EDITING": "Montaje",
  "GORDON E. SAWYER AWARD": "Premio Gordon E. Sawyer",
  "HONORARY AWARD": "Premio honorífico",
  "INTERNATIONAL FEATURE FILM": "Película internacional",
  "IRVING G. THALBERG MEMORIAL AWARD": "Premio Irving G. Thalberg",
  "JEAN HERSHOLT HUMANITARIAN AWARD": "Premio humanitario Jean Hersholt",
  "JOHN A. BONNER MEDAL OF COMMENDATION": "Medalla John A. Bonner",
  "MAKEUP AND HAIRSTYLING": "Maquillaje y peluquería",
  "MEDAL OF COMMENDATION": "Medalla de reconocimiento",
  "MUSIC (Original Score)": "Banda sonora original",
  "MUSIC (Original Song Score or Adaptation Score)": "Música adaptada o de canciones",
  "MUSIC (Original Song)": "Canción original",
  "SCIENTIFIC AND TECHNICAL AWARD (Academy Award of Merit)": "Premio científico y técnico (mérito)",
  "SCIENTIFIC AND TECHNICAL AWARD (Scientific and Engineering Award)": "Premio científico y técnico (ciencia e ingeniería)",
  "SCIENTIFIC AND TECHNICAL AWARD (Special Award)": "Premio científico y técnico (especial)",
  "SCIENTIFIC AND TECHNICAL AWARD (Technical Achievement Award)": "Premio científico y técnico (logro técnico)",
  "SCIENTIFIC OR TECHNICAL AWARD (Class I)": "Premio científico o técnico (clase I)",
  "SCIENTIFIC OR TECHNICAL AWARD (Class II)": "Premio científico o técnico (clase II)",
  "SCIENTIFIC OR TECHNICAL AWARD (Class III)": "Premio científico o técnico (clase III)",
  "SHORT FILM (Animated)": "Cortometraje de animación",
  "SHORT FILM (Live Action)": "Cortometraje de acción real",
  "SHORT SUBJECT (Color)": "Cortometraje (color)",
  "SHORT SUBJECT (Comedy)": "Cortometraje (comedia)",
  "SHORT SUBJECT (Novelty)": "Cortometraje (originalidad)",
  "SHORT SUBJECT (One-reel)": "Cortometraje (una bobina)",
  "SHORT SUBJECT (Two-reel)": "Cortometraje (dos bobinas)",
  "SOUND EDITING": "Edición de sonido",
  "SOUND MIXING": "Mezcla de sonido",
  "SOUND RECORDING": "Grabación de sonido",
  "SPECIAL ACHIEVEMENT AWARD": "Premio especial al mérito",
  "SPECIAL ACHIEVEMENT AWARD (Sound Editing)": "Premio especial (edición de sonido)",
  "SPECIAL ACHIEVEMENT AWARD (Sound Effects Editing)": "Premio especial (edición de efectos sonoros)",
  "SPECIAL ACHIEVEMENT AWARD (Sound Effects)": "Premio especial (efectos sonoros)",
  "SPECIAL ACHIEVEMENT AWARD (Visual Effects)": "Premio especial (efectos visuales)",
  "SPECIAL AWARD": "Premio especial",
  "SPECIAL FOREIGN LANGUAGE FILM AWARD": "Premio especial a película en lengua extranjera",
  "UNIQUE AND ARTISTIC PICTURE": "Película única y artística",
  "VISUAL EFFECTS": "Efectos visuales",
  "WRITING (Adapted Screenplay)": "Guion adaptado",
  "WRITING (Original Screenplay)": "Guion original",
  "WRITING (Original Story)": "Historia original",
  "WRITING (Title Writing)": "Rótulos"
}

export const oscarCategoryLabel = (category) => CATEGORY_LABELS[category] || category || 'Premio especial'
export const OSCAR_CATEGORIES = Object.keys(CATEGORY_LABELS).sort((a, b) => oscarCategoryLabel(a).localeCompare(oscarCategoryLabel(b), 'es'))

export function oscarSeason(ceremony, newest) {
  if (ceremony === newest.Ceremony) return newest.Year
  if (ceremony < 7) return `${1926 + ceremony}/${27 + ceremony}`
  return String(Number(newest.Year) - (newest.Ceremony - ceremony))
}

export async function fetchLatestOscarEdition(signal) {
  const { data, error } = await supabase.from('historic_oscars')
    .select('Ceremony,Year')
    .eq('Winner', 'True')
    .not('Ceremony', 'is', null)
    .order('Ceremony', { ascending: false })
    .limit(1)
    .abortSignal(signal)
  if (error) throw error
  return data?.[0] ?? null
}

// Escape SQL LIKE wildcards, then quote the full value for PostgREST's OR grammar.
// Asterisks are an alternate wildcard in PostgREST; treat them as word separators.
export const normalizeOscarSearch = (value) => value.replace(/\*/g, ' ').trim().slice(0, 100)

export function oscarSearchFilter(value) {
  const term = normalizeOscarSearch(value)
  if (!term) return ''
  const literal = term.replace(/[\\%_]/g, '\\$&')
  const pattern = `"${`%${literal}%`.replace(/[\\"]/g, '\\$&')}"`
  return `Film.ilike.${pattern},Name.ilike.${pattern}`
}

export function oscarMatchLabels(row, value) {
  const term = normalizeOscarSearch(value).toLocaleLowerCase('es')
  if (!term) return []
  const labels = []
  const matches = text => typeof text === 'string' && text.toLocaleLowerCase('es').includes(term)
  if (matches(row.Film)) labels.push('Película')
  if (matches(row.Name)) {
    const category = row.CanonicalCategory || row.Category || ''
    if (/^ACTRESS\b/i.test(category)) labels.push('Actriz')
    else if (/^ACTOR\b/i.test(category)) labels.push('Actor')
    else if (/^DIRECTING\b/i.test(category)) labels.push('Director/a')
    else labels.push('Persona o entidad premiada')
  }
  return labels
}

export async function fetchOscarWinners({ ceremony, category, search = '', page, signal }) {
  let query = supabase.from('historic_oscars').select(FIELDS, { count: 'exact' }).eq('Winner', 'True')
  if (ceremony) query = query.eq('Ceremony', ceremony)
  if (category) query = query.eq('CanonicalCategory', category)
  const searchFilter = oscarSearchFilter(search)
  if (searchFilter) query = query.or(searchFilter)
  const offset = page * OSCAR_PAGE_SIZE
  const { data, count, error } = await query
    .order('Ceremony', { ascending: false })
    .order('CanonicalCategory')
    .order('Category')
    .order('Film')
    .order('Name')
    .order('Detail')
    .range(offset, offset + OSCAR_PAGE_SIZE - 1)
    .abortSignal(signal)
  if (error) throw error
  return { winners: data || [], total: count ?? data?.length ?? 0 }
}

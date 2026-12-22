import { expect, test } from './fixture.mjs'

test.use({ member: 'admin' })

const rows = [
  { Ceremony: 98, Year: '2025', CanonicalCategory: 'BEST PICTURE', Category: 'BEST PICTURE', Film: 'Una batalla tras otra', Name: 'Productores', Winner: 'True' },
  { Ceremony: 98, Year: '2025', CanonicalCategory: 'ACTOR IN A LEADING ROLE', Category: 'ACTOR IN A LEADING ROLE', Film: 'Los pecadores', Name: 'Michael B. Jordan', Winner: 'True' },
  { Ceremony: 98, Year: '2025', CanonicalCategory: 'ACTOR IN A LEADING ROLE', Category: 'ACTOR IN A LEADING ROLE', Film: 'Marty Supreme', Name: 'Timothée Chalamet', Winner: null },
  { Ceremony: 97, Year: '2024', CanonicalCategory: 'BEST PICTURE', Category: 'BEST PICTURE', Film: 'Anora', Winner: 'True' },
  { Ceremony: 66, Year: '1993', CanonicalCategory: 'DIRECTING', Category: 'DIRECTING', Film: "Schindler's List", Name: 'Steven Spielberg', Winner: 'True' },
  { Ceremony: 84, Year: '2011', CanonicalCategory: 'ACTRESS IN A LEADING ROLE', Category: 'ACTRESS IN A LEADING ROLE', Film: 'The Iron Lady', Name: 'Meryl Streep', Winner: 'True' },
  ...Array.from({ length: 25 }, (_, i) => ({ Ceremony: 96 - i, Year: String(2023 - i), CanonicalCategory: 'BEST PICTURE', Category: 'BEST PICTURE', Film: 'Película histórica ' + (i + 1), Winner: 'True' })),
]

async function mockArchive(page) {
  const calls = []
  await page.route('https://test.invalid/rest/v1/historic_oscars?**', async route => {
    const params = new URL(route.request().url()).searchParams
    calls.push(Object.fromEntries(params))
    let selected = rows.filter(row => row.Winner === params.get('Winner')?.slice(3))
    if (params.get('Ceremony')?.startsWith('eq.')) selected = selected.filter(row => row.Ceremony === Number(params.get('Ceremony').slice(3)))
    if (params.has('CanonicalCategory')) selected = selected.filter(row => row.CanonicalCategory === params.get('CanonicalCategory').slice(3))
    if (params.has('or')) {
      const filter = params.get('or')
      const match = filter.match(/^\(Film\.ilike\."%(.*?)%",Name\.ilike\."%\1%"\)$/)
      if (!match) throw new Error('Unexpected search filter: ' + filter)
      const term = match[1].toLowerCase()
      selected = selected.filter(row => [row.Film, row.Name].some(value => value?.toLowerCase().includes(term)))
    }
    const offset = Number(params.get('offset')) || 0
    const limit = Number(params.get('limit')) || selected.length
    const pageRows = selected.slice(offset, offset + limit)
    await route.fulfill({ json: pageRows, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', 'content-range': selected.length ? `${offset}-${offset + pageRows.length - 1}/${selected.length}` : '*/0' } })
  })
  return calls
}

test('Óscar: la edición reciente muestra solo premiados al administrador', async ({ page }) => {
  const calls = await mockArchive(page)
  await page.goto('/oscars')
  await expect(page.getByRole('heading', { name: 'Histórico de los Óscar' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Premiados' }).getByRole('listitem')).toHaveCount(2)
  await expect(page.getByText('Michael B. Jordan')).toBeVisible()
  await expect(page.getByText('Marty Supreme')).toHaveCount(0)
  expect(calls.at(-1)).toMatchObject({ Ceremony: 'eq.98', Winner: 'eq.True', limit: '24' })
})

test('Óscar: consulta otra edición y filtra/pagina una categoría histórica', async ({ page }) => {
  const calls = await mockArchive(page)
  await page.goto('/oscars')
  await page.getByLabel('Año de competición').selectOption({ label: '2024 · 97.ª edición' })
  await expect(page.getByRole('heading', { name: 'Anora' })).toBeVisible()
  await page.getByLabel('Categoría').selectOption({ label: 'Actor protagonista' })
  await expect(page.getByText('No hay premiados con esos filtros.')).toBeVisible()
  await page.getByLabel('Año de competición').selectOption({ label: 'Todas las ediciones' })
  await expect(page.getByText('Michael B. Jordan')).toBeVisible()
  await page.getByLabel('Categoría').selectOption({ label: 'Película' })
  await expect(page.getByText('Página 1 de 2')).toBeVisible()
  await page.getByRole('button', { name: 'Siguiente' }).click()
  await expect(page.getByText('Página 2 de 2')).toBeVisible()
  expect(calls.at(-1)).toMatchObject({ CanonicalCategory: 'eq.BEST PICTURE', offset: '24', Winner: 'eq.True' })
})


test('Óscar: buscador único de películas, actores, actrices y directores', async ({ page }) => {
  const calls = await mockArchive(page)
  await page.goto('/oscars')
  const input = page.getByRole('searchbox', { name: 'Buscar película, actor, actriz o director' })
  async function search(term) {
    await input.fill(term)
    await input.press('Enter')
  }
  await search("Schindler's List")
  await expect(page.getByText('Coincide: Película')).toBeVisible()
  await expect(page.getByLabel('Año de competición')).toHaveValue('')
  expect(calls.at(-1)).toMatchObject({ or: `(Film.ilike."%Schindler's List%",Name.ilike."%Schindler's List%")`, Winner: 'eq.True' })
  expect(calls.at(-1)).not.toHaveProperty('Ceremony')
  await search('Spielberg')
  await expect(page.getByText('Coincide: Director/a')).toBeVisible()
  await search('Michael B. Jordan')
  await expect(page.getByText('Coincide: Actor', { exact: true })).toBeVisible()
  await search('Meryl Streep')
  await expect(page.getByText('Coincide: Actriz')).toBeVisible()
  await page.getByLabel('Categoría').selectOption({ label: 'Actor protagonista' })
  await expect(page.getByText('No hay premiados con esos filtros.')).toBeVisible()
  await page.getByLabel('Categoría').selectOption({ label: 'Todas las categorías' })
  await search('Timothée Chalamet')
  await expect(page.getByText('No hay premiados con esos filtros.')).toBeVisible()
  await page.getByRole('button', { name: 'Limpiar' }).click()
  await expect(input).toHaveValue('')
  await expect(page.getByText('Página 1 de 2')).toBeVisible()
  expect(calls.at(-1)).not.toHaveProperty('or')
})

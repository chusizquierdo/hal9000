import { expect, test } from './fixture.mjs'

test.use({ member: false })

const filmWins = (FilmId, Film, Year, count) => Array.from({length:count}, (_, index) => ({
  Ceremony: Number(Year) - 1927, Year, FilmId, Film, Name: 'Equipo ' + index,
  Winner:'True', CanonicalCategory: index === 0 ? 'FILM EDITING' : 'CINEMATOGRAPHY'
}))

const rows = [
  { Ceremony: 98, Year: '2025', CanonicalCategory: 'BEST PICTURE', Category: 'BEST PICTURE', Film: 'Una batalla tras otra', Name: 'Productores', Winner: 'True' },
  { Ceremony: 98, Year: '2025', CanonicalCategory: 'ACTOR IN A LEADING ROLE', Category: 'ACTOR IN A LEADING ROLE', Film: 'Los pecadores', Name: 'Michael B. Jordan', Winner: 'True' },
  { Ceremony: 98, Year: '2025', CanonicalCategory: 'ACTOR IN A LEADING ROLE', Category: 'ACTOR IN A LEADING ROLE', Film: 'Marty Supreme', Name: 'Timothée Chalamet', Winner: null },
  { Ceremony: 97, Year: '2024', CanonicalCategory: 'BEST PICTURE', Category: 'BEST PICTURE', Film: 'Anora', Winner: 'True' },
  { Ceremony: 66, Year: '1993', CanonicalCategory: 'DIRECTING', Category: 'DIRECTING', FilmId:'tt0108052', Film: "Schindler's List", Name: 'Steven Spielberg', Winner: 'True' },
  { Ceremony: 84, Year: '2011', CanonicalCategory: 'ACTRESS IN A LEADING ROLE', Category: 'ACTRESS IN A LEADING ROLE', Film: 'The Iron Lady', Name: 'Meryl Streep', Winner: 'True' },
  ...filmWins('tt0120338', 'Titanic', '1997', 11),
  ...filmWins('tt0046435', 'Titanic', '1953', 1),
  ...filmWins('tt0167260', 'The Lord of the Rings: The Return of the King', '2003', 11),
  ...filmWins('tt0167261', 'The Lord of the Rings: The Two Towers', '2002', 2),
  ...filmWins('tt0120737', 'The Lord of the Rings: The Fellowship of the Ring', '2001', 4),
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
    const offset = Number(params.get('offset')) || 0
    const limit = Math.min(24, Number(params.get('limit')) || selected.length)
    const pageRows = selected.slice(offset, offset + limit)
    await route.fulfill({ json: pageRows, headers: { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'content-range', 'content-range': selected.length ? `${offset}-${offset + pageRows.length - 1}/${selected.length}` : '*/0' } })
  })
  return calls
}

test('Óscar: la edición reciente muestra solo premiados sin iniciar sesión', async ({ page }) => {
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
  // Wait for the first winners before changing year so WebKit finishes the initial request.
  await expect(page.getByText('Michael B. Jordan')).toBeVisible()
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
  await expect(page.locator('summary')).toContainText('La lista de Schindler')
  await expect(page.locator('summary')).toContainText("Schindler's List")
  await expect(page.getByLabel('Año de competición')).toHaveValue('')
  expect(calls.at(-1)).toMatchObject({Winner:'eq.True', offset:'48'})
  expect(calls.at(-1)).not.toHaveProperty('Ceremony')
  const loaded = calls.length
  await search('la lista de schindler')
  await expect(page.locator('summary')).toContainText("Schindler's List")
  await search('Spielberg')
  await expect(page.getByText('Coincide con director/a')).toBeVisible()
  await search('Michael B. Jordan')
  await expect(page.getByText('Coincide con actor', { exact: true })).toBeVisible()
  await search('Meryl Streep')
  await expect(page.getByText('Coincide con actriz')).toBeVisible()
  await page.getByLabel('Categoría').selectOption({ label: 'Actor protagonista' })
  await expect(page.getByText('No hay premiados con esos filtros.')).toBeVisible()
  await page.getByLabel('Categoría').selectOption({ label: 'Todas las categorías' })
  await search('Timothée Chalamet')
  await expect(page.getByText('No hay premiados con esos filtros.')).toBeVisible()
  expect(calls).toHaveLength(loaded)
  await page.getByRole('button', { name: 'Limpiar' }).click()
  await expect(input).toHaveValue('')
  await expect(page.getByText('Página 1 de 3')).toBeVisible()
  expect(calls.at(-1)).toMatchObject({ limit:'24' })
})

test('Óscar: separa las dos Titanic y las tres entregas de El señor de los anillos antes de paginar', async ({page}) => {
  await mockArchive(page)
  await page.goto('/oscars')
  const input = page.getByRole('searchbox')
  const films = page.locator('main summary')
  async function search(term) {
    await input.fill(term)
    await input.press('Enter')
  }
  await search('Titanic')
  await expect(films).toHaveText([/1997Titanic11 premios/, /1953El hundimiento del TitanicTitanic1 premio$/])
  await films.first().click()
  await expect(page.locator('details[open] li')).toHaveCount(11)
  await search('Titanic 1953')
  await expect(films).toHaveText([/1953El hundimiento del Titanic/])
  for (const term of ['el senor de los anillos', 'The Lord of the Rings']) {
    await search(term)
    await expect(films).toHaveText([/2003.*El retorno del rey.*11 premios/i, /2002.*Las dos torres.*2 premios/i, /2001.*La comunidad del anillo.*4 premios/i])
  }
  await page.getByLabel('Categoría').selectOption({label:'Montaje'})
  await expect(films).toHaveText([/2003.*1 premio$/, /2002.*1 premio$/, /2001.*1 premio$/])
  await page.getByLabel('Año de competición').selectOption('75')
  await expect(films).toHaveText([/2002.*1 premio$/])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width)
})

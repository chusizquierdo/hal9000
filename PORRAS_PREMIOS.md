# Porras de premios

La edición de los [41 Premios Goya](https://www.premiosgoya.com/41-edicion/nominaciones/por-categoria/) incluye 28 categorías competitivas y 140 nominaciones. La votación se cierra el [sábado 6 de febrero de 2027](https://www.premiosgoya.com/prensa/notas-de-prensa/la-41-edicion-de-los-premios-goya-se-celebrara-en-navarra/) a las 18:00 en Canarias (19:00 en la Península). La base de datos comprueba la hora y valida los votos.

- Premios es la cuarta opción del menú. Cualquier visitante puede abrir `/porras`, sus tres páginas y el histórico de los Óscar en `/oscars`. Encuestas queda oculta para todos y `/polls` vuelve al inicio.
- Las cuentas registradas pueden guardar y modificar su propio pronóstico parcial hasta el cierre. Los votos son privados durante la votación, también frente a administradores.
- Al cierre desaparecen las preguntas. Las cuentas registradas pueden consultar los pronósticos de los participantes. Solo un administrador puede publicar y corregir los ganadores oficiales. La pantalla en espera comprueba la publicación cada minuto.
- Al publicar los resultados se muestran el ganador, la clasificación y los pronósticos a todos los visitantes. Cada acierto suma un punto y los empates comparten puesto. La función `award_prediction_results` aplica los permisos y las fechas en Supabase sin exponer correos ni identificadores de cuenta.

## Páginas de cada premio

| Premio y origen del logotipo | Página | Identificador de la edición |
| --- | --- | --- |
| [Premios Goya](https://www.premiosgoya.com/41-edicion/) | `/porras/goya` | `goya-2027` |
| [Premios Óscar](https://brand.oscars.org/oscars) | `/porras/oscars` | `oscars-2027` |
| [Premios Emmy](https://www.televisionacademy.com/awards) | `/porras/emmys` | `emmys-2027` |

Cada enlace muestra «Pendiente de nominaciones» hasta que se cargue en `award_prediction_editions` la edición correspondiente con sus categorías y nominaciones oficiales. Al dar de alta una edición, fija `closes_at` a las 18:00 de `Atlantic/Canary` del día de su gala, teniendo en cuenta el horario de verano. Las tres porras tienen pronósticos y clasificaciones independientes.

## Buscador del histórico

La búsqueda agrupa las películas premiadas por su identificador de IMDb antes de paginar. Busca en el título del archivo, el de España y el inglés. El año mostrado es el de competición. El índice local evita pedir traducciones a TMDB durante las búsquedas.

Tras importar otra edición, ejecuta `node scripts/oscar-titles.mjs` con la configuración de desarrollo de Supabase y TMDB. El script consulta [TMDB por identificador](https://developer.themoviedb.org/reference/find-by-id) solo para películas que falten en `src/data/oscarTitles.json`. Usa `--refresh` para regenerarlo entero. Cuando no existe una coincidencia única se conserva el título del histórico.

## Entornos y pruebas

- `npm run dev` muestra la vista previa de solo lectura por defecto.
- `npm run dev:porras` habilita el guardado en el Supabase configurado. Si apunta a producción, se guardan pronósticos reales.
- En Vercel, `VITE_AWARD_PREDICTIONS_LIVE=true` habilita la porra en producción. Las vistas previas se mantienen en modo de lectura.
- `npm run test:awards-live` usa una API simulada. `node --test tests/integration/award-predictions.test.mjs` prueba la actualización y las políticas en PGlite. No adelantes el cierre de la edición real para probar los resultados.

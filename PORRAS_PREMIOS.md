# Porras de premios

La edición de los [41 Premios Goya](https://www.premiosgoya.com/41-edicion/nominaciones/por-categoria/) incluye 28 categorías competitivas y 140 nominaciones. La votación se cierra el [sábado 6 de febrero de 2027](https://www.premiosgoya.com/prensa/notas-de-prensa/la-41-edicion-de-los-premios-goya-se-celebrara-en-navarra/) a las 18:00 en Canarias (19:00 en la Península). La base de datos comprueba la hora y valida los votos.

- Solo los administradores pueden abrir `/porras`, sus tres páginas y el histórico de los Óscar en `/oscars`. Las políticas de la porra también restringen la lectura y el guardado en Supabase.
- Cada cuenta administradora puede guardar y editar su propio pronóstico parcial hasta el cierre.
- Al cierre desaparecen las preguntas. El participante puede consultar su pronóstico guardado. Un administrador introduce los ganadores oficiales y pulsa **Publicar resultados**. Puede corregirlos después. La pantalla en espera comprueba la publicación cada minuto y muestra los resultados en la misma página.
- La clasificación concede un punto por acierto. Los empates comparten puesto. Solo tras el cierre y la publicación, la función `award_prediction_results` permite a administradores ver los nombres de usuario, aciertos y elecciones por categoría. No devuelve identificadores de cuenta ni correos.

## Páginas de cada premio

| Premio y origen del logotipo | Página | Identificador de la edición |
| --- | --- | --- |
| [Premios Goya](https://www.premiosgoya.com/41-edicion/) | `/porras/goya` | `goya-2027` |
| [Premios Óscar](https://brand.oscars.org/oscars) | `/porras/oscars` | `oscars-2027` |
| [Premios Emmy](https://www.televisionacademy.com/awards) | `/porras/emmys` | `emmys-2027` |

Cada enlace muestra «Pendiente de nominaciones» hasta que se cargue en `award_prediction_editions` la edición correspondiente con sus categorías y nominaciones oficiales. Al dar de alta una edición, fija `closes_at` a las 18:00 de `Atlantic/Canary` del día de su gala, teniendo en cuenta el horario de verano. Las tres porras tienen pronósticos y clasificaciones independientes.

## Entornos y pruebas

- `npm run dev` muestra la vista previa de solo lectura por defecto.
- `npm run dev:porras` habilita el guardado en el Supabase configurado. Si apunta a producción, se guardan pronósticos reales.
- En Vercel, `VITE_AWARD_PREDICTIONS_LIVE=true` habilita la porra en producción. Las vistas previas se mantienen en modo de lectura.
- `npm run test:awards-live` usa una API simulada. `node --test tests/integration/award-predictions.test.mjs` prueba la actualización y las políticas en PGlite. No adelantes el cierre de la edición real para probar los resultados.

# Porras de premios

La edición de los [41 Premios Goya](https://www.premiosgoya.com/41-edicion/nominaciones/por-categoria/) incluye 28 categorías competitivas y 140 nominaciones. El cierre está fijado para el 6 de febrero de 2027 a las 18:00 en Canarias. La base de datos comprueba la hora y valida los votos.

- Solo los administradores pueden abrir `/porras` y `/oscars`. Las políticas de la porra también restringen la lectura y el guardado en Supabase.
- Cada cuenta administradora puede guardar y editar su propio pronóstico parcial hasta el cierre. La ampliación mantiene las siete categorías originales con sus claves y conserva los votos anteriores.
- Después del cierre, un administrador selecciona los 28 ganadores oficiales y pulsa **Publicar resultados**. Puede corregirlos después. La pantalla en espera comprueba la publicación cada minuto.
- La clasificación concede un punto por acierto. Los empates comparten puesto. Solo tras el cierre y la publicación, la función `award_prediction_results` permite a administradores ver los nombres de usuario, aciertos y elecciones por categoría. No devuelve identificadores de cuenta ni correos.

## Entornos y pruebas

- `npm run dev` muestra la vista previa de solo lectura por defecto.
- `npm run dev:porras` habilita el guardado en el Supabase configurado. Si apunta a producción, se guardan pronósticos reales.
- En Vercel, `VITE_AWARD_PREDICTIONS_LIVE=true` habilita la porra en producción. Las vistas previas se mantienen en modo de lectura.
- `npm run test:awards-live` usa una API simulada. `node --test tests/integration/award-predictions.test.mjs` prueba la actualización y las políticas en PGlite. No adelantes el cierre de la edición real para probar los resultados.

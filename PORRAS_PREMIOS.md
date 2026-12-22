# Porras de premios
- La primera edición muestra siete categorías y 35 nominaciones de los [41 Premios Goya](https://www.premiosgoya.com/41-edicion/nominaciones/por-categoria/). No llama a ninguna API de premios ni instala dependencias.
- Cierre configurado para el 6 de febrero de 2027 a las 18:00 en Canarias (hora elegida para la porra, no la hora anunciada para la gala). Un pronóstico por cuenta; se puede guardar aunque falten categorías y volver a editar antes del cierre.
- La base de datos aplica el cierre y verifica nominaciones de la edición. Las elecciones individuales solo son legibles por su autor. El ranking no devuelve elecciones, correos ni identificadores. Se publica tras introducir los resultados oficiales, con un punto por acierto y el mismo puesto para quienes empaten.
- Las personas con rol de administración pueden introducir o corregir los ganadores desde la página después del cierre. Solo se publican resultados completos. Los roles existentes de HAL9000 determinan quién puede hacerlo.

## Ver y activar
- Solo las cuentas con rol de administrador ven Premios y pueden abrir `/porras` y `/oscars` en la aplicación. El resto vuelve al inicio. Esta restricción de la interfaz no cambia los permisos de la base de datos.
- `npm run dev` y las previews siguen mostrando las nominaciones de solo lectura por defecto; no consultan ni escriben votos.
- Para probar con tu cuenta de administrador en el Mac, trae esta rama, conserva `.env.local`, ejecuta `npm ci` y `npm run dev:porras`. Abre `/porras`, elige candidatos, guarda y recarga para comprobar que se recupera el pronóstico. Puedes editarlo hasta el cierre. Si tu configuración apunta a producción, tu voto es REAL, no una simulación; no necesitas volver a aplicar la migración ni cambiar tus claves. Usa un Supabase aislado para datos ficticios o simular el final de la porra.
- Tras el cierre, el panel de administración permite seleccionar los ganadores oficiales. Al publicar todos, se muestra la clasificación y tus aciertos. No adelantes el cierre de una edición real para probarlo.
- Para probar el flujo completo, aplica `supabase/migrations/20261222193021_award_predictions.sql` a un Supabase aislado tras las migraciones existentes. Lanza la web con sus credenciales **públicas de pruebas** y `VITE_AWARD_PREDICTIONS_LIVE=true`. No lo actives en previews conectadas a producción.
- La migración ya está aplicada en Supabase de producción (versión `20261222193021`); no vuelvas a ejecutarla allí. Cuando se autorice el lanzamiento, habilita la variable solo en el entorno de producción y comprueba el flujo con una cuenta autorizada. No hace falta pagar una API ni migrar registros existentes. Si se retira la variable y se recompila, la página vuelve a solo lectura sin borrar porras ni votos.
- Se pueden añadir ediciones futuras cargando filas nuevas en `award_prediction_editions` con su slug único por premio y año (por ejemplo, `goya-2028` u `oscars-2027`), su fecha de cierre, categorías y nominados verificados. Los votos y la clasificación quedan asociados a cada edición; no hace falta crear tablas nuevas. El panel de primera versión publica ganadores, no importa datos externos.
- Prueba de base de datos aislada: `node --test tests/integration/award-predictions.test.mjs`.

## Pruebas automáticas
- `npm run test:awards-live` prueba guardar, recargar, editar, cierre y publicación mediante una base de datos simulada (`test.invalid`); nunca escribe en producción.
- `node --test tests/integration/award-predictions.test.mjs` comprueba la lógica SQL y el aislamiento de votos en una base efímera PGlite.

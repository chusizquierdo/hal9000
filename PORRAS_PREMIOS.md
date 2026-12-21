# Porras de premios
- La primera edición muestra siete categorías y 35 nominaciones de los [41 Premios Goya](https://www.premiosgoya.com/41-edicion/nominaciones/por-categoria/). No llama a ninguna API de premios ni instala dependencias.
- Cierre configurado para el 6 de febrero de 2027 a las 18:00 en Canarias (hora elegida para la porra, no la hora anunciada para la gala). Un pronóstico por cuenta; se puede guardar aunque falten categorías y volver a editar antes del cierre.
- La base de datos aplica el cierre y verifica nominaciones de la edición. Las elecciones individuales solo son legibles por su autor. El ranking no devuelve elecciones, correos ni identificadores. Se publica tras introducir los resultados oficiales, con un punto por acierto y el mismo puesto para quienes empaten.
- Las personas con rol de administración pueden introducir o corregir los ganadores desde la página después del cierre. Solo se publican resultados completos. Los roles existentes de HAL9000 determinan quién puede hacerlo.

## Ver y activar
- Solo las cuentas con rol de administrador ven Premios y pueden abrir `/porras` y `/oscars` en la aplicación. El resto vuelve al inicio. Esta restricción de la interfaz no cambia los permisos de la base de datos.
- Sin configurar nada, `/porras` es una vista previa de solo lectura con el listado oficial incluido en el cliente. No hay consultas ni escrituras a Supabase desde esa página en ese modo.
- Para probar el flujo completo, aplica `supabase/migrations/20261220233800_award_predictions.sql` a un Supabase aislado tras las migraciones existentes. Lanza la web con sus credenciales **públicas de pruebas** y `VITE_AWARD_PREDICTIONS_LIVE=true`. No lo actives en previews conectadas a producción.
- Cuando se autorice el lanzamiento, aplica la misma migración al proyecto objetivo y habilita la variable solo en el entorno de producción. No hace falta pagar una API ni migrar registros existentes. Si se retira la variable y se recompila, la página vuelve a solo lectura sin borrar porras ni votos.
- Se pueden añadir ediciones futuras cargando filas nuevas en `award_prediction_editions` con sus categorías y nominados verificados. El panel de primera versión publica ganadores, no importa datos externos.
- Prueba de base de datos aislada: `node --test tests/integration/award-predictions.test.mjs`.

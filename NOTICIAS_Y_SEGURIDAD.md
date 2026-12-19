# Noticias y seguridad de HAL9000

## Cambios de la rama

- Actualidad reúne enlaces de Espinof, Fotogramas y Sensacine a través de RSS2JSON. Permite buscar por tema o medio, consultar un extracto y buscar la ficha en TMDB. El navegador consulta las fuentes al abrir Noticias. Si una falla, se puede reintentar sin perder el acceso a las otras secciones.
- Tendencias, Estrenos y Series usan TMDB. Tráileres reutiliza la sección existente. Mis intereses compara los títulos pendientes con los titulares y resúmenes en el dispositivo.
- La visibilidad de los votos individuales y las videotecas se conserva. El directorio público incluye nombre, avatar, identificador, puntuaciones y número de reseñas. Solo el titular y los administradores conservan acceso al perfil completo.
- El cliente valida la firma básica de la imagen. Storage limita los avatares a 2 MiB y a JPEG, PNG y WebP. La ruta de escritura pertenece al usuario y el avatar continúa siendo público. Las imágenes antiguas se conservan.
- El navegador pide al menos 12 caracteres al crear o cambiar una contraseña. Al cerrar sesión desde la aplicación se eliminan los borradores de esa cuenta. Al abrir la web se descartan los que llevan siete días sin guardarse. Los anteriores a esta versión reciben la fecha de la primera apertura.
- Se desactivan la grabación de sesiones y los registros de Sentry. Se eliminan usuario, petición, contexto adicional y eventos previos del informe de error.
- Las funciones de Vercel limitan las solicitudes por IP y minuto en cada instancia activa. TMDB admite 900 y Android admite 60 partes. El APK mantiene la comprobación de administrador en cada parte.
- La migración acota las puntuaciones de los juegos y los incrementos de Pixel. Los resultados siguen calculándose en el cliente y requieren verificación adicional si se ofrecen premios.

## Orden de despliegue

1. Validar en un proyecto de Supabase de pruebas con el esquema de HAL9000 y las migraciones anteriores. Mantener el esquema hal_private fuera de la API. Revisar propietarios de los avatares existentes y conservar copia de las políticas, permisos y configuración del contenedor antes de migrar.
2. Desplegar catalog. Utiliza la API de HAL9000 si no se configura TMDB_API_KEY en Edge Functions. Usar las credenciales de servidor del entorno de Supabase exclusivamente en la función. Comprobar con una cuenta de prueba que la función devuelve el id de una ficha existente, crea una nueva consultando TMDB y rechaza solicitudes sin sesión.
3. Probar y distribuir los clientes actualizados, incluida una nueva APK. Los clientes anteriores usan escrituras y consultas que se restringen al migrar. Antes de la migración la web sigue admitiendo el esquema anterior y sus permisos. Al denegarse la inserción directa, el cliente solicita el alta verificada a catalog. Un conflicto entre película y serie con idéntico identificador se rechaza para evitar mezclar reseñas.
4. Aplicar 20261219193000_harden_shared_data.sql en pruebas. Verificar alta y baja de cuentas, cambio de avatar, clasificación, perfil, nombres de autores, pendientes y reseñas nuevas y existentes con dos cuentas y un administrador. Confirmar que se conservan los votos y las videotecas compartidos. Repetir antes de autorizar producción. Si el despliegue falla, conservar los clientes compatibles y corregir la función antes de continuar.
5. En Supabase Auth configurar el mínimo de contraseña del servidor, revisar protección contra contraseñas filtradas según el plan y preparar MFA para administradores con recuperación de cuenta. En Vercel revisar los límites agregados del firewall y las alertas de consumo. Las cuotas en memoria se reinician al reciclar la instancia y no son globales.
6. Verificar las cabeceras sobre HTTPS en la vista previa y la descarga protegida con una cuenta administrativa de pruebas. Confirmar que la vista previa dispone de las variables necesarias sin copiar secretos al repositorio.

## Comprobaciones locales

Ejecutar npm ci, npm run lint, npm audit, npm run build y node --test tests/integration/*.test.mjs. Ejecutar npm run test:e2e y npm run test:phones de forma consecutiva porque comparten puerto. Las pruebas usan servicios simulados y PostgreSQL local mediante PGlite. Para verificar los archivos móviles ejecutar npm run mobile:sync y node tests/integration/mobile-build.mjs después de compilar la web.

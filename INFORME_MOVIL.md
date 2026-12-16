# HAL9000 · Informe de avance del 16 de diciembre de 2026

La web conserva su proceso de publicación. La rama local `app-movil`, basada en `27da6b9`, ya genera la interfaz compartida y la copia en los proyectos de iPhone y Android. Aún no hay una aplicación instalable. No se ha publicado ni enviado ningún cambio a GitHub, Vercel o Supabase. El asistente de la rama `hablar-con-hal` sigue separado.

## Qué se ha preparado

- Capacitor 8.7.1, un proyecto Xcode en `ios/` y otro Gradle en `android/`. El identificador provisional es `com.chusizquierdo.hal9000`. Hay que confirmarlo antes de firmar.
- Vite genera la web en `dist/` y la interfaz móvil en `dist-mobile/`. La compilación web funciona sin herramientas de desarrollo nativo.
- La web mantiene la ruta relativa del catálogo. La versión móvil consulta el servidor de [HAL9000](https://hal9000movies.vercel.app) por HTTPS. La clave de TMDB permanece en el servidor. La recuperación de contraseña móvil dirige al usuario a la web hasta implementar la vuelta a la aplicación.
- El servidor local admite lecturas del catálogo desde los orígenes de Capacitor en iOS y Android. La versión publicada todavía no incorpora este cambio. Las consultas desde las aplicaciones podrían quedar bloqueadas hasta desplegarlo y probarlo.

## Comprobaciones locales

Pasaron las 262 pruebas de navegador con perfiles de iPhone 15 y Pixel 7 y servicios simulados. En la primera ejecución falló una prueba de WebKit por solicitudes canceladas al cambiar de filtro. Se ajustó la prueba para esperar la carga de las fichas y comprobar las 16 posiciones tras ordenar por año. La segunda ejecución completa pasó. Quedan pendientes las pruebas nativas en dispositivos.

Pasaron ESLint, las seis pruebas del servicio TMDB y la compilación web. Vite avisó de paquetes JavaScript de más de 500 kB. La sincronización terminó y se comprobó que los 39 archivos de la interfaz móvil coinciden byte a byte en cada plataforma.

Para reproducir las comprobaciones desde la carpeta hal9000-movil con Node 24 y los navegadores de Playwright instalados se pueden ejecutar estos comandos.

```sh
npm ci
npm run lint
node --test tests/integration/tmdb.test.mjs
npm run build
npm run mobile:sync
node tests/integration/mobile-build.mjs
npm run test:phones
```

## Siguiente hito

1. Configurar Xcode completo y Android Studio con su SDK. En este Mac solo se detectaron las herramientas de línea de comandos de Apple y no se encontró el SDK en la ruta habitual.
2. Preparar un entorno de pruebas para Supabase y el catálogo. Validar acceso, sesión, recuperación de contraseña y reseñas sin escribir en producción.
3. Abrir los proyectos con `npm run mobile:ios` y `npm run mobile:android`, compilar y probar navegación, teclado, zonas seguras, botón Atrás, fichas compartidas y desconexión en ambos sistemas.
4. Integrar el asistente cuando esté listo y comprobar las tres plataformas antes de firmar y distribuir.

## Segunda fase · Compartir fichas y conservar el texto durante una desconexión

Se añadió «Compartir ficha» en películas y series. La aplicación usa Capacitor Share 8.0.3 y genera enlaces HTTPS a la web con el tipo y el identificador de TMDB. El navegador permite compartir o copiar el enlace. Si el portapapeles falla se ofrece la dirección para copiar a mano.

Un aviso informa de la desconexión sin recargar la pantalla. Las pruebas verifican que se puede seguir escribiendo una reseña y que el texto sigue presente al recuperar la red. Cerrar o recargar la página puede perder el texto. No hay guardado de borradores sin conexión.

Pasaron ESLint, la compilación web y la sincronización de 41 archivos en cada proyecto. Vite mantiene el aviso de tamaño. En la batería ampliada pasaron 267 de 268 casos, incluidos los seis nuevos. La prueba de perfil en WebKit recargó antes de terminar la actualización. Tras esperar el cambio de inicial en el botón de usuario pasaron las seis repeticiones de ese caso. Falta validar el menú nativo de compartir en dispositivos reales.

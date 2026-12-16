# HAL9000 en iPhone y Android

Estudio de viabilidad y primera validación web · 16 de diciembre de 2026

La adaptación es viable. El primer objetivo propuesto es abrir HAL9000 desde su propio icono, consultar una reseña, buscar dónde ver una película y compartir la ficha desde el teléfono. Esta rama contiene el plan y las pruebas de navegador. La compilación de aplicaciones instalables sigue pendiente.

## Dos formas de distribuir la aplicación

| Objetivo | Opción | Trabajo principal |
| --- | --- | --- |
| Probar desde el navegador sin cuentas de publicación | Aplicación web instalable (PWA) | Preparar iconos, manifiesto, arranque en ventana propia y una respuesta clara cuando falte conexión. Comprobar la instalación en [Safari para iPhone](https://support.apple.com/es-es/guide/iphone/iphea86e5236/27/ios/27) y [Chrome para Android](https://support.google.com/chrome/answer/9658361?hl=es&co=GENIE.Platform%3DAndroid). |
| Distribuir en App Store y Google Play | [Capacitor](https://capacitorjs.com/docs/getting-started) | Empaquetar la salida local de Vite en dos proyectos nativos, conectar funciones del dispositivo y firmar cada aplicación. |

Para publicar en las tiendas recomiendo Capacitor. React, las rutas, los estilos, las reseñas, la videoteca y los juegos pueden seguir compartiendo código con la web. Una nueva versión del código que va dentro de la app requiere actualizar el paquete. Las reseñas y los datos del catálogo seguirán llegando de los servicios en línea.

## Punto de partida

- Rama local `app-movil` en la carpeta `hal9000-movil`, creada desde `main` en `27da6b9`. El trabajo de `hablar-con-hal` permanece en la carpeta original, pendiente de commit.
- El proyecto usa React, Vite, Tailwind, React Router, Supabase y un servidor intermedio para TMDB. Ya tiene navegación móvil y modo oscuro.
- No se ha copiado la configuración local ni se han cambiado servicios remotos. Las pruebas usan datos en memoria y claves ficticias.

## Primer prototipo propuesto

1. **Preparar el entorno.** Para iPhone hace falta [Xcode completo en el Mac](https://capacitorjs.com/docs/ios). Para Android, [Android Studio y el SDK](https://capacitorjs.com/docs/android). En este equipo se detectaron las herramientas de línea de comandos de Apple. Faltan los entornos nativos. Revisar la [compatibilidad de Node y las herramientas de compilación](https://capacitorjs.com/docs/getting-started/environment-setup) antes de fijar la versión de Capacitor. La integración continua de la web usa Node 22.
2. **Empaquetar la interfaz.** Definir el identificador de prueba, configurar `webDir` como `dist`, crear los proyectos iOS y Android y sincronizarlos después de cada compilación web. Arrancar en un simulador de iPhone y un emulador Android. Mantener la compilación web independiente.
3. **Conectar los servicios de pruebas.** En `src/services/tmdb.js`, la ruta relativa `/api/tmdb` apunta al servidor web. En el paquete local hará falta una dirección HTTPS del servidor y comprobar los permisos de origen para las peticiones. Mantener la clave de TMDB exclusivamente en el servidor. Usar Supabase de pruebas para validar inicio, persistencia y cierre de sesión.
4. **Resolver los enlaces.** `src/pages/Auth.jsx` deriva la vuelta de recuperación de contraseña del origen de la ventana. Preparar enlaces que reabran la app y validar el flujo con la app cerrada y abierta. Para compartir fichas, distinguir el identificador interno de la biblioteca del de TMDB y conservar el tipo de contenido. Verificar que la misma ficha se abre también en el navegador.
5. **Adaptar la experiencia al teléfono.** Revisar márgenes de pantalla y cámara, teclado al editar reseñas, botón Atrás de Android, giro, contraste, selección de avatar y apertura de tráileres. Probar compartir una ficha con la hoja del sistema. Después, valorar una copia de pendientes para lectura sin conexión que se borre al cerrar sesión.
6. **Validar antes de distribuir.** Probar en iPhone y Android físicos con red lenta, desconexión y vuelta del segundo plano. Revisar privacidad, permisos, eliminación de cuenta, moderación de reseñas y derechos de uso del contenido. Preparar iconos, capturas, firma y distribución de prueba. [Apple, apartado 4.2](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality), evalúa si la experiencia aporta utilidad propia como aplicación.

El prototipo se considerará listo cuando una instalación limpia en ambos sistemas permita iniciar sesión con una cuenta de prueba, leer y publicar una reseña simulada, abrir la ficha correcta, compartirla y volver a la biblioteca sin perder el contexto. Al perder la conexión, la aplicación deberá explicarlo y ofrecer reintento.

## Validación reproducible de la web

Desde la carpeta `hal9000-movil`, con el puerto local 4173 libre, ejecutar

```sh
npm ci
npx playwright install chromium webkit
npm run lint
npm run test:phones
```

El comando de pruebas compila la web en `dist-e2e` y arranca un servidor de previsualización independiente. La configuración de `tests/browser/playwright.phones.config.mjs` reutiliza las pruebas existentes y añade los dos recorridos de `tests/browser/phones.touch.mjs`. La configuración habitual de escritorio, tableta y móvil se mantiene.

| Última ejecución completa | Superadas | Fallidas | Omitidas |
| --- | ---: | ---: | ---: |
| WebKit con perfil iPhone 15 | 131 | 0 | 0 |
| Chromium con perfil Pixel 7 | 131 | 0 | 0 |
| Total de ejecuciones de 131 casos | 262 | 0 | 0 |

- `npm ci`, `npm run lint` y la compilación web de pruebas finalizaron correctamente. Vite avisó de paquetes JavaScript de más de 500 kB. Conviene medir el arranque en teléfonos modestos.
- La referencia inicial en Chromium móvil fue de 129 pruebas superadas. En la primera pasada de dos motores pasaron 256 de 258. WebKit registró cancelaciones de lecturas al cambiar de filtro o de pantalla. Se reforzaron `account.spec.mjs` y `review-feed.spec.mjs` para comprobar la reseña publicada, el año y la carga de las tarjetas antes de seguir. Las dos pruebas pasaron tres veces por motor. Se conservó la detección de errores de red.
- Los recorridos nuevos usan toques para consultar plataformas de una serie y abrir una reseña desde la portada en modo oscuro. Comprueban la vuelta atrás. Se corrigió una expectativa inicial que confundía el identificador local 5 con el de TMDB 550. Se comprueban ambos y la sinopsis. Los recorridos pasaron dos veces por motor.
- Una ejecución completa posterior registró 16 tiempos de espera agotados coincidiendo con pausas simultáneas prolongadas. Se repitió la batería completa con `caffeinate -i npm run test:phones` en el Mac, sin ampliar los tiempos de espera. La tabla recoge únicamente esa última ejecución de 59,9 segundos.
- Playwright emula perfiles de navegador y simula Supabase, TMDB y recursos externos. Quedan pendientes los servicios de prueba reales, la instalación, la firma, los enlaces del sistema, el teclado nativo y las pruebas en dispositivos físicos.

## Costes de publicación

Se puede desarrollar el prototipo local antes de pagar por las tiendas. [Apple permite probar en dispositivos propios con una cuenta gratuita](https://developer.apple.com/help/account/membership/program-enrollment/). Para distribuir, [Apple Developer Program](https://developer.apple.com/programs/whats-included/) cuesta 99 USD por año o el equivalente local y [Google Play Console](https://support.google.com/googleplay/android-developer/answer/6112435?hl=es-419) cobra 25 USD una vez. Para las cuentas personales de Google creadas después del 13 de noviembre de 2023, [Google solicita una prueba cerrada](https://support.google.com/googleplay/android-developer/answer/14151465?hl=es) con al menos 12 participantes durante 14 días consecutivos antes de solicitar acceso a producción. Estas cuotas excluyen equipos y consumo de servicios.

# Debates de cine

La ruta pública es `/debates`. El selector admite enlaces `/debates?id=<uuid>`. Al abrir
la sección se muestra el debate más reciente. Desde una cuenta con rol de
administración se pueden publicar preguntas con temática libre.

## Debate general

Los participantes proponen películas, series o personas y votan por sus favoritas.

Al crear un debate se elige un catálogo que puede cambiarse hasta la primera candidatura.
La pregunta, la temática y la descripción pueden editarse incluso con el
debate cerrado. La eliminación requiere confirmación en la interfaz y borra
también candidaturas, votos, mensajes, respuestas y «me gusta» de ese debate.
Películas y Series buscan por título y muestran cartel y año de estreno.
Personas permite buscar actores, actrices, directores y otros profesionales.
Cada candidatura de TMDB enlaza a su ficha.

La selección se aplica a las dos búsquedas de TMDB (cabecera y candidaturas).
Puedes combinar géneros, subgéneros y temas de películas o series, o elegir
mujeres, hombres o ambos en Personas. Los destacados incluyen Superhéroes.
El buscador de filtros recorre todos los grupos y admite texto sin tildes. Basta con que coincida una opción. Sin marcas se
muestra el catálogo completo, incluidas las fichas sin género registrado.
La selección queda fija con la primera candidatura. Solo los debates sin filtro
admiten propuestas manuales, que pueden llevar el año entre paréntesis.

La cabecera tiene tres huecos. En Crear o Editar debate, pulsa Elegir para
buscar un cartel o retrato y fijarlo en su hueco sin añadir una candidatura.
Puedes cambiar o quitar estas imágenes incluso después de recibir votos.
La vista previa muestra el resultado. Los huecos libres toman las imágenes
mejor clasificadas sin repetir las fijas, o muestran el icono del catálogo.

El cliente filtra por `genre_ids` o `gender` de TMDB. Los temas usan las
palabras clave de la ficha de cada obra. Solo se consultan si hacen falta,
con hasta cuatro solicitudes simultáneas y caché durante media hora.
Los títulos sin las etiquetas pertinentes en TMDB pueden quedar fuera.
La base comprueba el catálogo y el filtro del debate y exige un ID de TMDB
cuando hay filtro. No vuelve a consultar a TMDB para verificar el ID.

Los temas tienen identificadores negativos para distinguirlos de los géneros.
Si se amplía `src/services/debateTopics.js`, hay que mantener sincronizados
los valores admitidos por la restricción de `candidate_filter`. La prueba de
integración recorre el catálogo completo para verificar esa correspondencia.

Administración puede cerrar un debate y bloquear también nuevos mensajes y
respuestas. Al reabrirlo se habilitan propuestas, votos y comentarios sin perder
el contenido previo. Mientras el debate está cerrado, no se puede retirar el voto.
Se conservan los votos, la edición y eliminación de mensajes propios, la
moderación y los «me gusta». Una propuesta no implica un voto.

## Debates sobre una película o serie concreta

En **Crear debate**, selecciona **Películas** o **Series**, elige **Sobre una película
concreta** o **Sobre una serie concreta** y busca el título en TMDB. Comprueba el año
y selecciona la obra. Su ficha, cartel y fondo, cuando estén disponibles,
aparecerán automáticamente en la cabecera. La temática puede dejarse en blanco
para usar «Cine» o «Series».

- **Solo conversación** permite comentar, responder y dar «Me gusta».
  Al cerrar el debate se bloquean los nuevos mensajes y respuestas.
- **Encuesta y conversación** añade de 2 a 10 opciones escritas por el
  administrador. Cada persona puede votar una, cambiarla o retirar el voto.
  Al cerrar la votación puedes dejar abierta la conversación.

Ninguno de estos formatos admite candidaturas. Al publicar se fijan la obra,
el formato y las opciones. La pregunta, la temática y la descripción siguen
siendo editables. Ambos formatos se pueden reabrir sin perder la participación.

PGlite y Supabase usan la misma migración para los dos formatos.
Al abrir la base local, PGlite la aplica si falta la columna `subject`.
Los debates anteriores conservan sus reglas.

## Desarrollo local

Ejecuta `npm run dev` y abre `http://localhost:5173/debates`. Inicia sesión con
tu cuenta de HAL9000. Si tienes rol de administrador, pulsa **Crear debate**.
La página de inicio muestra una sala vacía hasta que publiques la primera
pregunta. El selector aparece a partir de la segunda.

Vite abre PostgreSQL con PGlite al recibir la primera consulta. Aplica la
migración de debates a la base vacía y conserva las tablas `debates`,
`debate_candidates`, `debate_votes`, `debate_comments` y `debate_comment_likes`
en `~/.local/share/hal9000/<host de Supabase>/debates/postgres`. Los datos
persisten al recargar o reiniciar el servidor. Las sesiones de distintos
navegadores en este equipo comparten esa base. Usa un solo servidor de
desarrollo por base y detenlo antes de hacer una copia del directorio.

La API local de debates solo acepta solicitudes desde el propio equipo.
Comprueba la sesión con Supabase Auth y, al escribir, consulta el perfil
del usuario para guardar localmente su id, nombre, avatar y rol. Las
operaciones se ejecutan con permisos de visitante o usuario registrado y
se aplican las políticas RLS de la migración. No se envían debates a Supabase.
El resto de la aplicación mantiene sus conexiones habituales. La búsqueda
de imágenes y candidaturas utiliza el proxy de TMDB con `TMDB_API_KEY`.

El porcentaje usa participantes distintos con al menos un voto vigente.
Los empates se ordenan por antigüedad de la candidatura y después por ID.

## Pruebas

Las pruebas de integración usan PGlite, sin credenciales ni datos de usuarios.
Playwright simula la API y las sesiones.

```sh
npm run lint
npm run build
node --test --test-concurrency=1 tests/integration/*.test.mjs
npm run test:e2e -- debates.spec.mjs
npm run test:phones -- debates.spec.mjs
```

La prueba adicional de concurrencia requiere un clúster **local, vacío y
desechable** con PostgreSQL 17, el usuario local como administrador y el
cliente Node `pg` instalado aparte. Crea roles, esquemas, tablas y datos en
la base local postgres. No usar con un entorno compartido.

```sh
node tests/integration/debates-concurrency.mjs /ruta/al/socket/privado /ruta/a/node_modules/pg
```

## Activación en un entorno de Supabase

Las compilaciones y vistas previas excluyen Debates por defecto. Solo tras
preparar y autorizar el entorno de destino, configura `VITE_DEBATES_LIVE=true`
para conectar la sección directamente al Supabase de ese entorno. Este ajuste
también desactiva la base local en desarrollo. Los datos locales no se
sincronizan ni se publican automáticamente.

En un entorno nuevo, valida y aplica con autorización
`supabase/migrations/20261231134438_cinema_debates.sql` y después
`supabase/migrations/20261231180901_debate_titles.sql` en la base de destino.
Depende de `profiles`, Supabase Auth y `hal_private.is_admin()`. No carga datos
ni cambia tablas anteriores. Confirmar que solo se expone el esquema público
en la API y crear el primer debate desde una cuenta administradora.

Los permisos de columna y las políticas RLS restringen las escrituras. La
función pública `debate_results` devuelve recuentos agregados y las selecciones
del usuario actual sin publicar listas de votantes. El bloqueo compartido de la
fila del debate serializa propuestas, votos y nuevas intervenciones frente al
cierre. Los mensajes se muestran como texto y su eliminación pone el cuerpo a
NULL de forma irreversible, conservando el hilo. Al eliminar un perfil, las
referencias se desvinculan y una clave de participante seudónima por debate
conserva los totales históricos.

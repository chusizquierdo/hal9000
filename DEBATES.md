# Debates de cine

La ruta pública es `/debates`. El selector admite enlaces `/debates?id=<uuid>`. Al abrir
la sección se muestra el debate más reciente. Desde una cuenta con rol de
administración se pueden publicar preguntas con temática libre y cerrarlas. El
cierre es definitivo y permite bloquear también nuevos mensajes y respuestas.
Se conservan los votos, la edición y eliminación de mensajes propios, la
moderación y los «me gusta». Una propuesta no implica un voto.

## Vista previa y pruebas

En Vercel Preview, o con `npm run dev -- --mode debate-demo` y la configuración
habitual de la app, esta sección usa datos en memoria. Los cambios se conservan
al cambiar de perfil y se reinician al recargar la página. El selector solo
simula roles dentro de Debates. Las demás secciones mantienen su configuración.
El buscador utiliza el proxy TMDB existente. Cuando falta la clave de la preview,
se reutiliza el endpoint GET público de HAL9000 para buscar y consultar personas,
sin enviar credenciales. Si el proxy no está disponible en la demo,
ofrece seis personas de ejemplo y permite altas manuales.

1. Prueba la consulta como Visitante y cambia a Ana o Leo para participar.
2. Propón una persona, busca una variante de su nombre y retira un voto.
   El porcentaje usa participantes distintos con al menos un voto vigente.
   Los empates se ordenan por antigüedad de la candidatura y después por ID.
3. Publica un mensaje, responde con otro perfil y elimina el original.
4. Usa Administración para moderar, crear un debate y probar los dos tipos de cierre.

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

## Activación fuera de la demo

Antes de publicar la app con datos reales, validar y aplicar con autorización
`supabase/migrations/20261228193000_cinema_debates.sql` en la base de destino.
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

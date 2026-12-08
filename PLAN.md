# Plan: Dreambook de escritorio con Tauri, vaults locales y sincronización

**Estado:** Fases 1, 2 y 3 hechas · Fases 4–5 pendientes.

## Contexto

Hoy Dreambook es una PWA que guarda todo en IndexedDB (`src/db.ts`), con los binarios como `Blob` dentro de cada item. Queremos:

1. Una **app de escritorio con Tauri 2** (macOS, Windows, Linux) a partir del mismo frontend React.
2. **Vaults estilo Obsidian**: el usuario elige o crea una carpeta y su contenido queda ahí, en **archivos legibles**. Puede tener varias carpetas. No hay login local.
3. **Sincronización** con un **protocolo propio único**. Habrá un servidor open source para self-hosting, y Dreambook Sync será ese mismo servidor alojado por nosotros más adelante.

Decisiones ya tomadas con el usuario:
- La web y el escritorio comparten código: la PWA sigue existiendo.
- El vault se guarda en archivos legibles.
- La sincronización usa un protocolo propio.
- Los vaults no piden login; la cuenta aparece solo al conectar un servidor.

Principio guía: la UI (`BoardView`, `Detail`, `Home`…) casi no cambia. El trabajo se concentra en una **capa de almacenamiento intercambiable** debajo de la API que ya exporta `db.ts`.

---

## Fase 1 — Capa de almacenamiento intercambiable (solo web, sin Tauri) ✅ Hecha

Objetivo: separar la UI de IndexedDB sin que cambie el comportamiento.

- **`src/store/types.ts`**: interfaz `Store` con las mismas operaciones que hoy exporta `db.ts`: `listBoards`, `getBoard`, `listAllItems`, `boardSummaries`, `createBoard`, `renameBoard`, `deleteBoard`, `listItems`, `addItems`, `restoreItems`, `moveItem`, `updateItem`, `reorder` y `deleteItems`. Se suman:
  - `readBlob(item): Promise<Blob>` para leer el contenido binario bajo demanda.
  - `sourceUrl(item): Promise<string>` para obtener una URL mostrable del contenido.
  - `subscribe(onChange)` para enterarse de cambios externos (watcher de archivos o sync).
- **`src/store/idb.ts`**: el `db.ts` actual movido aquí, tal cual.
- **`src/db.ts`** pasa a ser una fachada: re-exporta las funciones delegando en el store activo (`setStore()`). Así los componentes no se tocan. `position()` se queda como helper puro.
- **Desacoplar el `Blob` del item.** Hoy se lee `item.blob` directamente en:
  - `media.ts`: `useSource`, `isGif`, `pdfPages`, `extension`
  - `actions.ts`: `canCopy`, `copyItem`, `shareItem`
  - `BoardView.tsx`: `!item.blob` para decidir si se puede editar
  - `Detail.tsx`: tamaño y formato

  Se agregan a `Item` los campos opcionales `mime?`, `size?` y `file?` (ruta relativa dentro del vault). Una función `hasContent(item)` reemplaza los chequeos de `item.blob`. `useSource` pasa a pedir la URL a `store.sourceUrl()`. En IDB, `mime` y `size` se derivan del blob al leer, así que no hace falta migración.
- **Campos para la sincronización**, todos opcionales en `Board` e `Item`:
  - `updatedAt`
  - `deletedAt` (lápida): borrar pasa a ser un borrado suave, que de paso sirve como papelera.
  - `rev`: versión del servidor.

  Las consultas filtran `deletedAt`. Se sube `openDB` a la versión 2 con un `upgrade` que no transforma datos.

Verificación: `npm test` y `npm run build` pasan. La PWA se comporta igual (pegar, soltar, reordenar, mover, deshacer, detalle). Se agrega un `store.test.ts` con `fake-indexeddb` que cubre las operaciones de la interfaz y sirve después como suite común para el store del vault.

## Fase 2 — Contenedor Tauri 2 ✅ Hecha

- Correr `npm create tauri-app` / `tauri init` dentro del repo, lo que crea `src-tauri/` (Rust, `tauri.conf.json`, iconos generados desde `public/icon-512.png`). Scripts nuevos: `tauri:dev` y `tauri:build`.
- **`vite.config.ts`**:
  - Desactivar `VitePWA` cuando existe `process.env.TAURI_ENV_PLATFORM`.
  - Usar un puerto fijo y `clearScreen: false`.
- **`src/platform.ts`**: `isTauri()` (de `@tauri-apps/api/core`) y los puntos donde la plataforma cambia el comportamiento.
- **Plugins**:
  - `fs`: con alcance limitado a los vaults, más `persisted-scope`.
  - `dialog`: para elegir carpeta.
  - `store`: configuración de la app y vaults recientes.
  - `http`: vistas previas sin CORS.
  - `opener`: abrir enlaces en el navegador.
  - `clipboard-manager`: respaldo para leer imágenes donde `navigator.clipboard.read` falla, sobre todo en WebKitGTK.
  - `window-state`.
- **Vistas previas de enlaces**: mover `parsePreview` de `api/preview.ts` a `src/shared/preview.ts`, compartido por la función de Vercel y el cliente. En Tauri, `fetchPreview` (`linkPreview.ts`) hace el fetch con `plugin-http` y parsea en el cliente. En la web sigue usando `/api/preview`.
- **Soltar archivos**: poner `dragDropEnabled: false` en la ventana para que sigan llegando los eventos HTML5 `drop` que usa `capture.ts`.
- **Ventana**: barra de título integrada en macOS (`titleBarStyle: Overlay`) y zona de arrastre en las cabeceras (`data-tauri-drag-region`). Ajustar los `safe-area` de `Home` y `BoardHeader`.

Verificación: `npm run tauri:dev` abre la app usando todavía el store de IDB. Probar pegar imagen, texto y GIF, soltar archivos, ver la vista previa de un enlace y abrir un enlace externo en el navegador.

Notas de lo hecho:
- Identificador `app.dreambook.desktop`; crate `dreambook` (lib `dreambook_lib`). Los plugins de npm y los crates deben coincidir en major.minor (`@tauri-apps/plugin-http` fijado a `~2.9`, igual que su crate).
- `--safe-top` (`styles.css`) reemplaza a `env(safe-area-inset-top)`: en macOS con Tauri vale 28 px (clase `titlebar-overlay`) para dejar libres los semáforos. La franja de arrastre es un `div` fijo en `App.tsx`, solo en macOS.
- `setupPlatform()` (`platform.ts`) manda al navegador del sistema los enlaces `target="_blank"` y `http(s)` de otro origen; `openExternal()` reemplaza a `window.open`.
- "Pegar" en Tauri prueba primero `navigator.clipboard` y, si falla o viene vacío, el plugin (`readImage` → PNG vía canvas, o `readText`).
- `api/preview.ts` importa el parser con extensión `.js` porque Vercel ejecuta el ESM compilado sin empaquetar.
- Probado en macOS: ventana con barra integrada, crear tablero, vista previa de enlace vía plugin http y "Abrir" en el navegador. Falta probar a mano: pegar imagen/GIF con el botón, soltar archivos desde Finder, mover la ventana desde la franja superior, Windows y Linux.

## Fase 3 — Vaults en carpeta ✅ Hecha

**Formato en disco** (legible, un archivo por cosa para que la sincronización sea simple):

```
Mi vault/
  .dreambook/
    vault.json           { id, formatVersion, createdAt }
    device.json          (local, no se sincroniza: deviceId, estado de sync)
    trash/               contenido borrado (lápidas)
  Inspiración sala/      ← un tablero = una carpeta (nombre saneado y único)
    .board.json          { id, name, createdAt, updatedAt }
    atardecer.jpg        ← contenido real con nombre legible
    paleta-otoño.md      ← notas como .md, código con su extensión (guessLang)
    .meta/
      <itemId>.json      { id, kind, file?, text?, name?, mime, size, pos, createdAt, updatedAt, preview, rev }
```

Los colores y enlaces viven solo en su `.meta/<id>.json`. Los ids son estables, así que renombrar un tablero solo renombra su carpeta.

- **`src/store/vault.ts`**: `VaultStore` implementa `Store` con `plugin-fs`. Mantiene un índice en memoria, se carga al abrir y se actualiza en cada escritura. `sourceUrl` usa `convertFileSrc()` (protocolo `asset`), que permite reproducir video con búsqueda sin cargar el archivo en memoria. `readBlob` lee el archivo solo cuando hace falta copiar o compartir.
- **Watcher** (`watch` de `plugin-fs`):
  - Un archivo nuevo sin `.meta` (por ejemplo, una imagen arrastrada desde Finder) recibe su metadato automáticamente, con el tipo detectado por `kindFromMime` / `kindFromUrl` (`detect.ts`).
  - Los cambios externos notifican a la UI vía `subscribe` y la vista refresca.
- **Comandos Rust mínimos** (`src-tauri/src/vault.rs`): escritura atómica (archivo temporal y luego `rename`) y hash sha256 de archivos para la sincronización. El resto se hace desde JS.
- **UI**:
  - **`Vaults.tsx`**: pantalla inicial al estilo del lanzador de Obsidian, con vaults recientes, "Crear vault" y "Abrir carpeta". Sigue el diseño vidrio nocturno y reutiliza `Sheet`, `primaryButton` y `fieldBox`.
  - **`App.tsx`**: si no hay vault activo, muestra `Vaults`. Si lo hay, el flujo actual.
  - **Menú de `Home`**: cambiar de vault, mostrar en el explorador, ajustes del vault.
- **De la web al escritorio**:
  - **Web, "Exportar todo"**: genera un `.zip` con el formato del vault. Si hay File System Access API, escribe directo en una carpeta.
  - **Escritorio**: abrir esa carpeta como vault, o "Importar…" a un vault existente.
- **Web (opcional, después)**: en Chromium, `FsAccessVaultStore` con File System Access API reutilizaría el mismo formato. Por defecto la web sigue con IDB como su único vault ("Este navegador").

Verificación:
- La suite de `store.test.ts` corre también contra `VaultStore`, con un fs simulado o una carpeta temporal en Tauri.
- Manual: crear un vault y guardar cada tipo. Abrir la carpeta en Finder y ver los archivos con su nombre. Soltar una imagen en la carpeta desde fuera y comprobar que aparece en el tablero. Renombrar un tablero, reabrir la app y que todo se mantenga. Exportar desde la web, abrir en el escritorio y comparar.

Notas de lo hecho:
- **Archivos**: `store/fs.ts` define `VaultFs` (rutas relativas con "/") y `memoryFs()`; `store/tauriFs.ts` lo implementa con `plugin-fs`; `store/vault.ts` es el `VaultStore`. La suite común vive en `store/suite.ts` y corre contra IDB y contra el vault en memoria (`vault.test.ts`).
- **Formato real**: en `.meta/<id>.json`, `file` es relativo a la carpeta del tablero; en memoria `item.file` es relativo al vault. Las notas y el código guardan su texto en el archivo (`.md` / extensión de `guessLang`) y en memoria no exponen `file`, para que la UI no los trate como binarios. Editar una nota reescribe el archivo sin renombrarlo.
- **Papelera**: borrar mueve el contenido y su `.meta` a `.dreambook/trash/`; deshacer lo devuelve. Un tablero borrado se mueve a `.dreambook/trash/boards/<id>/`. Todavía no se vacía sola.
- **Adopción**: una subcarpeta sin `.board.json` pasa a ser tablero, y un archivo sin `.meta` se suma con su tipo por extensión. Si el archivo de un `.meta` desaparece, el elemento queda como lápida.
- **Watcher**: con espera de 300 ms; ignora las escrituras propias de los últimos 2 s (y los temporales `.*.tmp`) y, si queda algo, recarga el índice entero y avisa con `subscribe`. Las operaciones del store van en fila para que la recarga no se cruce con una escritura.
- **Rust** (`src-tauri/src/vault.rs`): `write_atomic` (cuerpo binario, ruta en el encabezado `path`), `hash_file` y `allow_vault`, que habilita el protocolo `asset` para una carpeta que el alcance de fs ya permite. Los tres rechazan rutas fuera del alcance.
- **Permisos**: `fs:read-all`, `fs:write-all`, `fs:allow-watch/unwatch` sin rutas fijas; las carpetas se habilitan al elegirlas en el diálogo (`recursive: true`) y `persisted-scope` (con la feature `protocol-asset`) las recuerda. `requireLiteralLeadingDot: false` en fs y en el protocolo asset para poder leer `.dreambook` y `.meta`.
- **UI**: `Vaults.tsx` (lanzador), `vaultManager.ts` (recientes en `plugin-store`, abrir, crear), `Library.tsx` (hoja que se abre desde la etiqueta de `Home`: Finder, importar, exportar, cambiar de vault; en la web, "Este navegador" con exportar). Al iniciar se abre el último vault.
- **Exportar/importar** (`transfer.ts`, con `fflate`): se copia el store activo a un vault en memoria y se comprime; importar descomprime a memoria y copia al store activo conservando ids (importar dos veces no duplica). En escritorio se guarda con el diálogo del sistema.
- No hecho: `FsAccessVaultStore` para la web (opcional en el plan) e "Importar…" desde una carpeta (solo .zip).
- Probado en macOS: abrir una carpeta con archivos y adoptarla, ver imágenes vía protocolo asset (también tras reiniciar), archivos y carpetas nuevos desde fuera aparecen solos, crear nota (queda como `.md`), renombrar tablero (renombra la carpeta y sanea `:`), borrar y deshacer. En la web: hoja "Este navegador" y exportar. Falta probar: crear un vault nuevo con el diálogo, importar un .zip en escritorio, Windows y Linux.

## Fase 3.5 — Ajustes, idiomas y bienvenida ✅ Hecha

Se hizo antes de la Fase 4 porque una app que se instala necesita una pantalla de ajustes, los textos en más de un idioma y un primer arranque que explique los permisos en lugar de pedirlos sin aviso.

- **Ajustes guardados** (`settings.ts`): idioma, tema, acento, tamaño de tarjetas, reducir movimiento, qué abrir al iniciar (escritorio), vistas previas de enlaces, estado de la bienvenida y experimentos. `useSettings()` con `useSyncExternalStore`; entre pestañas se sincroniza con el evento `storage`.
  - **Desvío del plan**: se guardan en `localStorage` también en el escritorio (no en `plugin-store`). La lectura es síncrona, así que el tema y el idioma se aplican antes del primer render, sin parpadeo. Los vaults recientes siguen en `vaults.json`.
  - El tema resuelto (`data-theme`) y el acento (`data-accent`) van en `<html>`; los tokens de `styles.css` dependen de eso, ya no de `prefers-color-scheme`. En Tauri, `setTheme` cambia también los semáforos.
- **Idiomas** (`src/i18n/`): i18next + react-i18next. Español incluido; inglés con `import()` al elegirlo. Claves tipadas (`CustomTypeOptions`) y `i18n.test.ts` comprueba que ambos idiomas tengan las mismas claves y variables. Plurales con `_one`/`_other`; `timeAgo` y los tamaños usan `Intl` con el idioma activo; `colorName` arma "Azul claro" / "Light blue" con `colors.withMod`. Al cambiar de idioma `App` vuelve a montar las vistas (`key`).
- **Pantalla de Ajustes** (`SettingsView.tsx` + `settings/*.tsx`): ruta `#ajustes/<sección>` sobre la vista actual; se abre con ⌘, / Ctrl+,, el engranaje del inicio, la hoja del vault o el menú "Ajustes…" de macOS (armado con `Menu.default()` desde JS). `nav.ts` cuenta los pasos en `history.state` para que cerrar vuelva justo a donde estabas. Escritorio: panel con barra lateral; celular: lista que entra a cada sección.
  - Secciones: General, Apariencia, Vault/Almacenamiento, Permisos (`permissions.ts`), Atajos, Sincronización (solo con el experimento), Desarrollador, Reportar un problema y Acerca de.
  - **Desarrollador**: diagnóstico (`diagnostics.ts`, sin contenido de tableros y con rutas en `~`), recargar, inspector web (`open_devtools`, feature `devtools`), carpeta de registros (`tauri-plugin-log` también en producción, con los errores del frontend), exportar diagnóstico, repetir la bienvenida, restablecer ajustes y experimentos.
  - **Reportar**: arma la URL de un issue de GitHub ya lleno (cuerpo recortado a 6.000 caracteres) o copia el reporte. Plantillas en `.github/ISSUE_TEMPLATE/`. El repositorio es privado: solo sus colaboradores pueden abrir issues.
- **Bienvenida** (`Welcome.tsx` + `welcome/*.tsx`): pasos con progreso guardado en `settings.onboarding.step`; termina en el `Onboarding` de siempre (primer tablero).
  - Escritorio: Hola (idioma) → Dónde guardar (Documentos con "Esperando tu permiso…", ayuda si macOS lo niega, otra ubicación o un vault existente) → Cámara (opcional; `camera_status` lee AVFoundation en macOS) → Apariencia → Práctica de pegar.
  - Web: Hola → Todo queda aquí (`storage.persist()`) → Instalar (solo si se puede: `beforeinstallprompt` o guía de iOS) → Apariencia → Práctica.
  - No aparece a quien ya tiene vaults o tableros; `forced` la repite desde Desarrollador.
  - `default_vault` pasó a ser un comando `async`: antes bloqueaba el hilo principal mientras macOS mostraba el aviso de Documentos, y por eso la ventana quedaba negra.
- No hecho: vaciar la papelera del vault desde Ajustes (se deja para la Fase 4, porque las lápidas son parte de la sincronización); probar en Windows y Linux.

## Fase 4 — Protocolo y motor de sincronización (en pausa)

> En pausa mientras se hizo la Fase 3.5. Retomar desde aquí.

**Protocolo v1** (documentado en `docs/sync-protocol.md`). Sincroniza **entidades lógicas, no rutas**, para que el store de IDB y el de la carpeta sincronicen igual:

- Documentos `board` e `item` (el JSON del metadato) con `rev`, que asigna el servidor de forma monótona por vault.
- Blobs con direccionamiento por contenido (sha256): se deduplican y nunca hay conflicto.
- Endpoints:

  | Método y ruta | Para qué |
  |---|---|
  | `POST /v1/auth/login` | Devuelve un token |
  | `GET /v1/vaults` | Lista los vaults |
  | `POST /v1/vaults` | Crea un vault |
  | `GET /v1/vaults/:id/changes?since=<cursor>` | Devuelve documentos cambiados y el nuevo cursor |
  | `POST /v1/vaults/:id/push` | Recibe `[{doc, baseRev}]`; devuelve aceptados o conflicto con la versión del servidor |
  | `HEAD/GET/PUT /v1/vaults/:id/blobs/:sha256` | Consulta, descarga o sube un blob |
  | `GET /v1/vaults/:id/events` | Opcional (SSE): aviso de cambios para sincronizar en vivo |

- **Conflictos**: el último que escribe gana, por campo, usando `updatedAt` más `deviceId`. Si dos dispositivos editan el mismo texto o código, se conservan ambos: la copia se guarda como "(conflicto)". Los borrados son lápidas.
- **Versión del protocolo** en `GET /v1/info`. Así el cliente reconoce un servidor self-hosted o Dreambook Sync y sus capacidades. Más adelante se podrá agregar cifrado de extremo a extremo.

**Cliente** (`src/sync/`):
- `engine.ts`: ciclo pull → aplicar → push. Corre al abrir, al recuperar la red, después de cada escritura (con espera de unos segundos) o al recibir un aviso SSE. Funciona con cualquier `Store`, así que la web también puede sincronizar y el celular accede al vault vía PWA.
- `client.ts`: el cliente HTTP.
- Estado por vault: en el escritorio en `.dreambook/device.json`; en la web en un store de IDB.
- **Token**: en el escritorio va al llavero del sistema (crate `keyring`, comando Rust). En la web, a IDB.
- **UI**: hoja "Sincronización" en los ajustes del vault. Permite poner la URL del servidor ("Dreambook Sync" queda deshabilitado con el texto "Próximamente"), iniciar sesión, elegir o crear el vault remoto y ver el estado (último sync, pendientes, errores). Un indicador discreto en `Home`.

**Servidor de referencia** (`server/`):
- Node con Hono, SQLite para documentos y usuarios, y blobs en disco o S3.
- `Dockerfile` y `docker-compose.yml` para self-hosting.
- CORS configurable para el cliente web.
- Dreambook Sync será este mismo servidor en modo multiusuario, con planes y cuotas, en una etapa posterior.
- Tipos compartidos en `src/shared/sync-types.ts`.

Verificación:
- Tests del motor contra un servidor en memoria: dos clientes simulados, ediciones cruzadas, borrado frente a edición, blob subido una sola vez.
- E2E: levantar `server/` con Docker y conectar el escritorio y la web al mismo vault. Agregar en uno y ver que aparece en el otro. Editar sin conexión en ambos, reconectar y comprobar que la copia "(conflicto)" queda correcta.

## Fase 5 — Distribución ✅ Hecha

- **Workflows**: `release.yml` arma con `tauri-action` macOS (universal), Windows (NSIS y MSI) y Linux (AppImage, deb y rpm) al subir un tag `vX.Y.Z`, y deja un borrador en Releases con `latest.json`. `ci.yml` corre tests, build y `cargo check` en cada PR y en `develop`/`master`.
- **Firma preparada**: macOS (firma y notarización) y Windows (certificado `.pfx`) se activan solos si existen los secretos; sin ellos los instaladores salen sin firmar.
- **Updater**: `plugin-updater` + `plugin-process`, manifiesto en `releases/latest/download/latest.json`, llave pública en `tauri.conf.json` y privada como secreto. La app busca al abrir (ajuste "Buscar al abrir"), avisa con un aviso arriba y nunca instala sin preguntar. Ajustes → Acerca de tiene "Buscar ahora".
- **Versión única** en `package.json` (`tauri.conf.json` la lee de ahí).
- **Ramas**: se trabaja en `develop`; `master` es lo publicado y de donde salen los tags.
- El deploy en Vercel sigue igual para la web.
- Proceso completo y secretos en `docs/releases.md`.

## v0.2.0 — Feature flags y pulido de app ✅ Hecha

- **Feature flags con PostHog** (nube UE): interruptores on/off con clave en inglés, en `src/analytics.ts` y `src/flags.ts`, lista en `KNOWN_FLAGS`, overrides locales en Desarrollador. Guía en `docs/flags.md`.
- **Estadísticas anónimas** activas con aviso (bienvenida o banner único) y un interruptor en Ajustes → General. Eventos en `SECURITY.md`. *(Dic 2026: se quitaron los eventos; PostHog queda solo para flags, como "Funciones remotas".)*
- **Desarrollador** solo con el flag `developer` (apuntado a los ids de tus dispositivos) o en builds de desarrollo. El id anónimo está en Acerca de.
- **Primer flag**: `hide-appearance` (oculta Apariencia en Ajustes y en la bienvenida).
- **Se siente como app**: sin "Inspeccionar" (DevTools solo en debug), sin menú del navegador ni seleccionar toda la interfaz, sin recargar con ⌘R en las versiones publicadas, CSP en Tauri y en Vercel (`vercel.json`).
- Arreglos: clic derecho en un tablero abre la ruleta, el Spotlight oculta sus botones al escribir, "Hecho por @lazymisu" en Acerca de.

---

## Archivos clave

- **Nuevos**:
  - `src/store/{types,idb,vault}.ts`
  - `src/platform.ts`
  - `src/shared/{preview,sync-types}.ts`
  - `src/sync/{engine,client}.ts`
  - `src/Vaults.tsx`
  - `src-tauri/`
  - `server/`
  - `docs/sync-protocol.md`
- **Modificados**:
  - `src/db.ts` (fachada)
  - `src/types.ts` (campos opcionales)
  - `src/media.ts`, `src/actions.ts`, `src/linkPreview.ts`
  - `src/App.tsx` (vault activo)
  - `src/Home.tsx` (menú del vault y estado de sync)
  - `BoardView.tsx` y `Detail.tsx`: solo los chequeos de `item.blob`
  - `api/preview.ts` (usa el parser compartido)
  - `vite.config.ts`, `package.json`
  - `CLAUDE.md`, que se actualiza al cerrar cada fase

## Riesgos que conviene vigilar

- **Linux (WebKitGTK)**: rinde peor con `backdrop-filter`, porque el vidrio usa blur de 24 px, y además tiene límites con el portapapeles. Puede hacer falta un modo de vidrio reducido en Linux.
- **macOS (WKWebView)**: `navigator.clipboard.read()` pide un gesto del usuario. Para el botón "Pegar" se usa el respaldo con `clipboard-manager`.
- **Vaults grandes**: el índice en memoria y el watcher sobre carpetas con miles de archivos. Mientras se carga se muestran solo los metadatos, nunca los blobs.
- **Rutas**: nombres de archivo inválidos en Windows (`: ? *`) y diferencias de mayúsculas y minúsculas. Hay que sanear y comprobar que los nombres sean únicos.

## Pendiente para después (no bloquea este plan)

- Cifrado de extremo a extremo para Dreambook Sync.
- Tauri para iOS y Android, que reutilizaría el `VaultStore`.
- Varias ventanas, una por vault.

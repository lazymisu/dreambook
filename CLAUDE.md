# CLAUDE.md

Guía para trabajar en **Dreambook**: una PWA de tableros de inspiración donde se guarda cualquier cosa que se pueda copiar (imágenes, GIFs, videos, sonidos, colores, código, notas, enlaces y archivos). Pensada primero para el celular (iOS/Android, instalada como app), y también usable en escritorio. El mismo frontend se empaqueta como app de escritorio con Tauri 2 (`src-tauri/`). El plan por fases está en `PLAN.md`.

## Comandos

```bash
npm install
npm run dev      # Vite en local (sin /api: las vistas previas de enlaces fallan en silencio)
npm test         # vitest run: detección, color, vistas previas, stores, idiomas, ajustes y reportes
npm run build    # tsc --noEmit + vite build → dist/ (incluye service worker)
npm run preview  # sirve dist/
npm run tauri:dev    # app de escritorio (Vite en el puerto 1420 + ventana Tauri); requiere Rust
npm run tauri:build  # empaqueta la app (.app/.dmg en macOS) en src-tauri/target/
```

**Ramas**: se trabaja en `develop` (una rama por fase o arreglo, con PR hacia `develop`); `master` es lo publicado, despliega Vercel y de ahí salen los tags `vX.Y.Z` que disparan el workflow de release. Proceso y secretos en `docs/releases.md`.

Antes de dar algo por terminado: `npm test` y `npm run build` deben pasar (el build es el chequeo de tipos). No hay ESLint ni Prettier.

## Stack

- React 19 + TypeScript (estricto) + Vite 8, `vite-plugin-pwa` (autoUpdate, manifiesto en `vite.config.ts`).
- Tailwind v4 vía `@tailwindcss/vite`; tokens y utilidades propias en `src/styles.css`.
- `motion` (Motion para React) para animaciones; `@base-ui/react` Drawer para las hojas inferiores.
- `idb` sobre IndexedDB para guardar todo; `shiki` (carga diferida, motor JS) para colorear código.
- `i18next` + `react-i18next` para los idiomas (español incluido, inglés con carga diferida).
- Fuentes Geist / Geist Mono (`@fontsource-variable`).
- **Escritorio**: Tauri 2 con los plugins `fs`, `persisted-scope`, `dialog`, `store`, `http`, `opener`, `clipboard-manager`, `window-state`, `os`, `log` (registros también en producción), `updater` y `process` (permisos en `src-tauri/capabilities/`). Las versiones de los paquetes `@tauri-apps/plugin-*` deben coincidir en major.minor con sus crates, o `tauri dev` no arranca. Con `TAURI_ENV_PLATFORM` (lo define la CLI de Tauri) `vite.config.ts` quita el service worker y fija el puerto 1420.
- **Distribución** (`.github/workflows/`): `ci.yml` (tests, build y `cargo check` en cada PR) y `release.yml` (`tauri-action` para macOS universal, Windows y Linux, borrador en Releases con `latest.json`; firma de macOS/Windows solo si hay secretos). La versión vive solo en `package.json`. `tauri.release.conf.json` activa los paquetes del updater únicamente en el release, así los builds locales no necesitan la llave privada.
- **Actualizaciones** (`updater.ts`, `UpdateBanner.tsx`): `plugin-updater` lee `latest.json` de los Releases, valida la firma con la llave pública de `tauri.conf.json`, descarga e instala y reinicia con `plugin-process`. Busca al abrir si está el ajuste `autoUpdate`, y desde Ajustes → Acerca de. Nunca instala sin un clic.
- `api/preview.ts`: única función de servidor (Vercel, `GET /api/preview?url=…`), lee Open Graph con protección SSRF; el parser vive en `src/shared/preview.ts` (compartido con el escritorio, que hace el fetch con el plugin http sin pasar por la función). Despliegue en Vercel (`dreambook-tau.vercel.app`).

## Arquitectura

Sin router ni estado global: cada vista carga desde IndexedDB y refresca tras cada escritura.

- **Rutas por hash** (`App.tsx`): `#` = inicio, `#tablero`, `#tablero/elemento` (detalle), `#settings/<sección>` (Ajustes, encima de la vista donde estabas). Así "atrás" cierra el detalle y Ajustes. Para abrir o cerrar Ajustes usa `openSettings()` / `closeSettings()` de `nav.ts`. `App` envuelve todo en `MotionConfig` (respeta "reducir movimiento" del sistema o del ajuste).
- **Datos** (`db.ts`, `store/`, `types.ts`): `db.ts` es una **fachada** con la lógica de la app (orden, borrado suave, deshacer, resúmenes) sobre el `Store` activo (`setStore()`). Un `Store` (`store/types.ts`) solo guarda y lee: `listBoards/getBoard/putBoard`, `listItems/putItems`, `readBlob`, `sourceUrl` y `subscribe`. Hay dos: `store/idb.ts` (IndexedDB, v2, avisa a otras pestañas con BroadcastChannel; es el de la web y se abre recién al usarlo) y `store/vault.ts` (carpeta de vault en escritorio, sobre un `VaultFs` de `store/fs.ts`: `tauriFs` en disco o `memoryFs` en tests y para exportar/importar). La UI importa siempre de `db.ts`, nunca de un store.
  - Un `Draft` es contenido sin tablero; un `Item` le agrega `id`, `boardId`, `createdAt` y `pos` (mayor = más arriba; si falta se usa `createdAt`). `preview: undefined` = no pedida aún, `null` = no hay.
  - Contenido binario: no leas `item.blob` directo. Usa `hasContent`, `mimeOf`, `sizeOf` y `useSource` (`media.ts`) y `readBlob` (`db.ts`): en un vault el binario está en un archivo (`item.file`) y se lee bajo demanda.
  - Borrar es **suave**: queda una lápida (`deletedAt`, sin binario) para sincronizar; deshacer vuelve a guardar el objeto original con `restoreItems`. Cada escritura pone `updatedAt`. Las consultas de la fachada ocultan lápidas.
  - `store/suite.ts` tiene `storeSuite()`, la suite que todo `Store` debe pasar: corre contra IDB (`store.test.ts`, con `fake-indexeddb`) y contra el vault en memoria (`vault.test.ts`). `memoryFs` es tan estricto como el disco (p. ej. `rename` falla si no existe la carpeta de destino).
- **Vaults (escritorio)**: formato en disco documentado al inicio de `store/vault.ts` (un tablero = una carpeta con `.board.json` y `.meta/<id>.json`; contenido con nombre legible; notas `.md` y código con su extensión; papelera en `.dreambook/trash`). `vaultManager.ts` abre, crea y recuerda vaults; `Vaults.tsx` es el lanzador; `App` lo muestra si no hay vault abierto y vuelve a montar las vistas al cambiar de vault. Comandos Rust en `src-tauri/src/vault.rs` (`write_atomic`, `hash_file`, `allow_vault`, `default_vault`) y `system.rs` (`camera_status`, `open_devtools`). Un comando que pueda disparar un aviso de permisos de macOS debe ser `async`, o congela la ventana. Si cambias el formato, sube `FORMAT_VERSION`.
- **Exportar/importar** (`transfer.ts`, `Library.tsx`): un .zip con el formato del vault; `copyStore()` (`db.ts`) copia entre stores conservando ids.
- **Ajustes** (`settings.ts`): preferencias de la app (no del vault) en `localStorage`, también en escritorio, para aplicarlas antes del primer render. `useSettings()` / `updateSettings()`. Un campo nuevo necesita su valor en `DEFAULTS` (`parseSettings` mezcla lo guardado con eso). El tema resuelto va en `<html data-theme>` y el acento en `data-accent`.
- **Idiomas** (`src/i18n/`): `es.ts` es la base y `en.ts` se tipa como `typeof es`, así que una clave faltante no compila; `i18n.test.ts` compara claves y variables. Usa `t()` de `./i18n` (también fuera de React: al cambiar de idioma `App` vuelve a montar las vistas). Plurales con `_one`/`_other` y `{ count }`; tipos de elemento con `kindName()` / `kindCount()` (`kinds.ts`).
- **Pantalla de Ajustes** (`SettingsView.tsx` + `settings/*.tsx`, piezas comunes en `settings/ui.tsx`): General, Apariencia, Vault, Permisos (`permissions.ts`), Atajos, Desarrollador (`diagnostics.ts`; solo visible con `useIsDeveloper()`), Reportar un problema (issue de GitHub ya lleno) y Acerca de. ⌘, / Ctrl+, y, en macOS, el menú "Ajustes…" (armado en `App.tsx`).
- **Bienvenida** (`Welcome.tsx` + `welcome/*.tsx`): primer arranque paso a paso, distinto en escritorio (vault, cámara) y web (almacenamiento, instalar). Se muestra si `onboarding.version < WELCOME_VERSION`; sube esa constante si un cambio necesita volver a mostrarla.
- **Flags y estadísticas** (`flags.ts`, `analytics.ts`, guía en `docs/flags.md`): PostHog (UE) con la clave pública `VITE_POSTHOG_KEY`; sin ella no se envía nada. Los flags son on/off con clave en inglés: uno nuevo va en `KNOWN_FLAGS`, con su texto en `settings.developer.flagInfo`, y se lee con `useFlag()` / `getFlag()`. No usamos experimentos A/B. Eventos con `track()`: **nunca** contenido, nombres ni URLs (solo las propiedades de `cleanProps`), y cada evento nuevo se anota en `SECURITY.md`. Nada sale hasta mostrar el aviso (`analyticsNoticeAt`).
  - **Decisión (dic 2026): PostHog solo para feature flags, sin eventos.** No se agregan eventos nuevos. Los `track()` que hay hoy (`app_opened`, `item_saved`, `board_created`, `settings_opened`, `settings_section`, `welcome_completed`, `appearance_changed`) se van a quitar. Lo único que sale es el id anónimo del dispositivo, usado para pedir los flags. El interruptor y la bienvenida hablan de "Funciones remotas", no de estadísticas (textos en el lienzo de Pudin).
- **Plataforma** (`platform.ts`): `isTauri()`, `isMac()`, `debugBuild`, `openExternal()` (usar en vez de `window.open`) y `setupPlatform()`, que bloquea el menú del navegador, ⌘A sobre la interfaz y (en escritorio publicado) recargar/imprimir; en Tauri manda los enlaces externos al navegador del sistema y activa la barra de título integrada en macOS. La interfaz no se selecciona (`user-select: none` en `body`): el texto copiable lleva `select-text`. DevTools solo en builds de debug (sin la feature `devtools` de `tauri`). Los plugins de Tauri se importan con `import()` dinámico para no pesar en la web.
- **Captura** (`capture.ts`, `detect.ts`): pegar (evento y API asíncrona del portapapeles; en Tauri, respaldo con `clipboard-manager`), soltar, subir y cámara → `Draft[]`. `draftFromText` decide el tipo: color → URL (imagen/video/audio por extensión, si no enlace) → código (heurística de señales) → nota. Cubierto por `detect.test.ts`; amplía los tests al tocar la detección.
- **Vistas**:
  - `Home.tsx`: lista de tableros con portadas, búsqueda global, `Onboarding.tsx` si no hay tableros.
  - `BoardView.tsx` (el archivo más grande): portada/filtros (`BoardHeader.tsx`), masonry propio, pegar/soltar, mantener presionado → `Halo.tsx` (menú radial; deslizar elige acción), mantener más tiempo → arrastrar para reordenar, `Spotlight.tsx` para añadir (⌘K en escritorio), hojas (`Sheet.tsx`) para opciones/renombrar/mover/editar, toasts con deshacer (`Toast.tsx`).
  - `ItemCard.tsx`: tarjeta por tipo (también exporta `Code`, `Wave`, `AudioPlayer`, `LinkPreviewCard` y `ease`).
  - `Detail.tsx`: vista inmersiva con un "stage" por tipo, gestos (deslizar entre elementos, bajar para cerrar), transición compartida con la tarjeta vía `layoutId`.
- **Utilidades**: `media.ts` (`useSource` para object URLs, paleta de una imagen, páginas de PDF, bytes), `color.ts` (formatos, tonos, nombre del color), `highlight.ts` (adivinar lenguaje + shiki), `actions.ts` (copiar/compartir/título), `kinds.ts` (textos por tipo, tiempos, `isLight`), `icons.tsx`, `useColumns.ts`.

## Convenciones

- **Idioma**: código, comentarios, mensajes de commit y tests en español. Los textos de la interfaz viven en `src/i18n/` (español e inglés), nunca escritos directo en los componentes. Tono cercano y breve ("No encontré nada que guardar" / "I didn't find anything to save").
- **Estilo de código**: sin punto y coma, comillas simples, 2 espacios, líneas largas aceptadas. Componentes funcionales con hooks; helpers pequeños en el mismo archivo. Comentarios cortos que explican el *porqué* (p. ej. limitaciones de iOS).
- **Diseño "vidrio nocturno"**: usa los tokens (`bg-bg`, `bg-card`, `text-fg`, `text-muted`, `bg-accent`, `bg-soft`, `ring-line`) y las utilidades `glass`, `press`, `tag`, `no-scrollbar`, `fade-bottom`. Tema claro/oscuro según el ajuste (por defecto, el del sistema) vía `:root[data-theme]`, y cinco acentos con su par oscuro/claro (`.scope-dark` fuerza oscuro). Clases compartidas: `sheetRow`, `primaryButton`, `fieldBox` en `Sheet.tsx`.
- **Movimiento**: curva `ease` = `[0.23, 1, 0.32, 1]` / `--ease-out-strong`; springs cortos (`duration ~0.3`, `bounce ≤ 0.15`); animaciones rápidas; respetar "reducir movimiento".
- **Móvil primero**: zonas seguras (`var(--safe-top)` arriba, que también cubre la barra de título de macOS; `env(safe-area-inset-bottom)` abajo), `dvh`, inputs de 16 px, `touch-action`, `navigator.vibrate` como háptica, `.touch-only` / `.mouse-only`. Las acciones destructivas llevan deshacer en un toast.
- **URLs externas**: antes de ponerlas en un `src`/`href` o abrirlas con `openExternal`, pásalas por `safeUrl()` (`detect.ts`, solo http/https). Un vault o un .zip pueden traer cualquier texto. No interpretes HTML ajeno (portapapeles, páginas) con `innerHTML` ni `DOMParser`: extrae lo que necesites como texto. CodeQL revisa esto en cada push.
- **CSP**: en `tauri.conf.json` (`app.security.csp`) y en `vercel.json` para la web. Si agregas un servicio externo (fetch, imágenes, scripts), súmalo en las dos.
- **Datos locales**: sin cuentas ni sincronización. En escritorio, todo vive en la carpeta del vault: nombres saneados con `safeName()` (válidos en Windows) y únicos sin distinguir mayúsculas. Si cambias la forma de los datos, sube la versión de `openDB` y migra en `upgrade`; los campos nuevos deben ser opcionales para no romper datos existentes.
- **Commits**: un mensaje en español que describe el cambio visible para el usuario (ver `git log`).

## Skills del proyecto

`.claude/skills/` trae skills de diseño e interacción de Emil Kowalski (MIT; ver `SOURCES.md`): `animate`, `choreograph`, `gestures`, `mobile-native`, `apple-design`, `emil-design-eng`, `review-animations`, `break-ui`, `fix-layout-shift`, entre otras. Úsalas al trabajar en UI y animación.

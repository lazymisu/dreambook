# CLAUDE.md

Guía para trabajar en **Dreambook**: una PWA de tableros de inspiración donde se guarda cualquier cosa que se pueda copiar (imágenes, GIFs, videos, sonidos, colores, código, notas, enlaces y archivos). Pensada primero para el celular (iOS/Android, instalada como app), y también usable en escritorio.

## Comandos

```bash
npm install
npm run dev      # Vite en local (sin /api: las vistas previas de enlaces fallan en silencio)
npm test         # vitest run: detección, color, vistas previas y stores
npm run build    # tsc --noEmit + vite build → dist/ (incluye service worker)
npm run preview  # sirve dist/
```

Antes de dar algo por terminado: `npm test` y `npm run build` deben pasar (el build es el chequeo de tipos). No hay ESLint ni Prettier.

## Stack

- React 19 + TypeScript (estricto) + Vite 8, `vite-plugin-pwa` (autoUpdate, manifiesto en `vite.config.ts`).
- Tailwind v4 vía `@tailwindcss/vite`; tokens y utilidades propias en `src/styles.css`.
- `motion` (Motion para React) para animaciones; `@base-ui/react` Drawer para las hojas inferiores.
- `idb` sobre IndexedDB para guardar todo; `shiki` (carga diferida, motor JS) para colorear código.
- Fuentes Geist / Geist Mono (`@fontsource-variable`).
- `api/preview.ts`: única función de servidor (Vercel, `GET /api/preview?url=…`), lee Open Graph con protección SSRF. Despliegue en Vercel (`dreambook-tau.vercel.app`).

## Arquitectura

Sin router ni estado global: cada vista carga desde IndexedDB y refresca tras cada escritura.

- **Rutas por hash** (`App.tsx`): `#` = inicio, `#tablero`, `#tablero/elemento` (detalle). Así "atrás" cierra el detalle. `App` envuelve todo en `MotionConfig reducedMotion="user"`.
- **Datos** (`db.ts`, `store/`, `types.ts`): `db.ts` es una **fachada** con la lógica de la app (orden, borrado suave, deshacer, resúmenes) sobre el `Store` activo (`setStore()`). Un `Store` (`store/types.ts`) solo guarda y lee: `listBoards/getBoard/putBoard`, `listItems/putItems`, `readBlob`, `sourceUrl` y `subscribe`. Hoy existe `store/idb.ts` (IndexedDB, v2, avisa a otras pestañas con BroadcastChannel); el de carpeta de vault vendrá con Tauri. La UI importa siempre de `db.ts`, nunca de un store.
  - Un `Draft` es contenido sin tablero; un `Item` le agrega `id`, `boardId`, `createdAt` y `pos` (mayor = más arriba; si falta se usa `createdAt`). `preview: undefined` = no pedida aún, `null` = no hay.
  - Contenido binario: no leas `item.blob` directo. Usa `hasContent`, `mimeOf`, `sizeOf` y `useSource` (`media.ts`) y `readBlob` (`db.ts`): en un vault el binario está en un archivo (`item.file`) y se lee bajo demanda.
  - Borrar es **suave**: queda una lápida (`deletedAt`, sin binario) para sincronizar; deshacer vuelve a guardar el objeto original con `restoreItems`. Cada escritura pone `updatedAt`. Las consultas de la fachada ocultan lápidas.
  - `store.test.ts` tiene `storeSuite()`, la suite que todo `Store` nuevo debe pasar (corre con `fake-indexeddb`).
- **Captura** (`capture.ts`, `detect.ts`): pegar (evento y API asíncrona del portapapeles), soltar, subir y cámara → `Draft[]`. `draftFromText` decide el tipo: color → URL (imagen/video/audio por extensión, si no enlace) → código (heurística de señales) → nota. Cubierto por `detect.test.ts`; amplía los tests al tocar la detección.
- **Vistas**:
  - `Home.tsx`: lista de tableros con portadas, búsqueda global, `Onboarding.tsx` si no hay tableros.
  - `BoardView.tsx` (el archivo más grande): portada/filtros (`BoardHeader.tsx`), masonry propio, pegar/soltar, mantener presionado → `Halo.tsx` (menú radial; deslizar elige acción), mantener más tiempo → arrastrar para reordenar, `Spotlight.tsx` para añadir (⌘K en escritorio), hojas (`Sheet.tsx`) para opciones/renombrar/mover/editar, toasts con deshacer (`Toast.tsx`).
  - `ItemCard.tsx`: tarjeta por tipo (también exporta `Code`, `Wave`, `AudioPlayer`, `LinkPreviewCard` y `ease`).
  - `Detail.tsx`: vista inmersiva con un "stage" por tipo, gestos (deslizar entre elementos, bajar para cerrar), transición compartida con la tarjeta vía `layoutId`.
- **Utilidades**: `media.ts` (`useSource` para object URLs, paleta de una imagen, páginas de PDF, bytes), `color.ts` (formatos, tonos, nombre del color), `highlight.ts` (adivinar lenguaje + shiki), `actions.ts` (copiar/compartir/título), `kinds.ts` (textos por tipo, tiempos, `isLight`), `icons.tsx`, `useColumns.ts`.

## Convenciones

- **Idioma**: todo en español — UI, comentarios, mensajes de commit, tests. Tono cercano y breve ("No encontré nada que guardar").
- **Estilo de código**: sin punto y coma, comillas simples, 2 espacios, líneas largas aceptadas. Componentes funcionales con hooks; helpers pequeños en el mismo archivo. Comentarios cortos que explican el *porqué* (p. ej. limitaciones de iOS).
- **Diseño "vidrio nocturno"**: usa los tokens (`bg-bg`, `bg-card`, `text-fg`, `text-muted`, `bg-accent`, `bg-soft`, `ring-line`) y las utilidades `glass`, `press`, `tag`, `no-scrollbar`, `fade-bottom`. Tema claro/oscuro según el sistema (`.scope-dark` fuerza oscuro). Clases compartidas: `sheetRow`, `primaryButton`, `fieldBox` en `Sheet.tsx`.
- **Movimiento**: curva `ease` = `[0.23, 1, 0.32, 1]` / `--ease-out-strong`; springs cortos (`duration ~0.3`, `bounce ≤ 0.15`); animaciones rápidas; respetar "reducir movimiento".
- **Móvil primero**: zonas seguras (`env(safe-area-inset-*)`), `dvh`, inputs de 16 px, `touch-action`, `navigator.vibrate` como háptica, `.touch-only` / `.mouse-only`. Las acciones destructivas llevan deshacer en un toast.
- **Datos locales**: sin cuentas ni sincronización. Si cambias la forma de los datos, sube la versión de `openDB` y migra en `upgrade`; los campos nuevos deben ser opcionales para no romper datos existentes.
- **Commits**: un mensaje en español que describe el cambio visible para el usuario (ver `git log`).

## Skills del proyecto

`.claude/skills/` trae skills de diseño e interacción de Emil Kowalski (MIT; ver `SOURCES.md`): `animate`, `choreograph`, `gestures`, `mobile-native`, `apple-design`, `emil-design-eng`, `review-animations`, `break-ui`, `fix-layout-shift`, entre otras. Úsalas al trabajar en UI y animación.

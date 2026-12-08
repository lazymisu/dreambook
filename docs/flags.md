# Feature flags (PostHog)

Dreambook usa [PostHog](https://eu.posthog.com) (nube de la UE) **solo para feature flags**: interruptores que prendes o apagas a demanda, sin publicar una versión. En la app se llaman "Funciones remotas". No se envían eventos ni usamos experimentos A/B. El código vive en `src/analytics.ts` (carga y privacidad) y `src/flags.ts` (lista de flags y hooks).

## Configuración (una vez)

1. Crea un proyecto en **eu.posthog.com**. En *Project settings*:
   - Activa **Discard client IP data** (no guardar la IP).
   - Deja apagado *Session replay*, *Autocapture*, *Surveys* y *Web analytics* (la app no los usa).
2. Copia la **Project API key** (`phc_…`). Es pública por diseño: va dentro de la app.
3. Guárdala como `VITE_POSTHOG_KEY`:
   - Vercel → Project → Settings → Environment Variables (Production y Preview).
   - GitHub → Settings → Secrets and variables → Actions → pestaña **Variables** (no *Secrets*): `gh variable set VITE_POSTHOG_KEY`.
   - En local, si quieres probar: crea `.env.local` con `VITE_POSTHOG_KEY=phc_…` (está en `.gitignore`); Vite lo lee en `npm run dev` y en `npm run tauri:dev`.

Para comprobar que llega: en Network debe verse `eu.i.posthog.com/flags` con 200 (después de tocar "Entendido" en el aviso) y ninguna petición de eventos (`/e/`, `/i/v0/e`). Para ver cómo evalúa un flag para un id:

```bash
curl -s 'https://eu.i.posthog.com/flags/?v=2' -H 'Content-Type: application/json' -d '{"api_key":"phc_…","distinct_id":"<id de Acerca de>"}'
```

Sin la clave, todo es un no-op: los builds locales y los forks no envían nada.

## Privacidad

- Activas por defecto, pero **no se envía nada hasta mostrar el aviso** (último paso de la bienvenida, o un banner único para quien ya usaba la app). Se apagan en Ajustes → General → Funciones remotas; al apagarlas se olvidan los flags remotos.
- Cada dispositivo tiene un id anónimo (`deviceId()`, visible en Acerca de). Nunca se identifica a nadie (`person_profiles: 'identified_only'` y no se llama a `identify`).
- **Sin eventos**: `before_send` devuelve `null`, así que ningún evento sale (tampoco los automáticos de PostHog, como `$opt_in`). Lo único que viaja es la petición de flags con el id del dispositivo. No agregues eventos: es una decisión de privacidad (ver `SECURITY.md`).

## Agregar un flag

Todos los flags son **on/off** (booleanos) y su clave va en inglés, `kebab-case`.

1. Regístralo en `KNOWN_FLAGS` (`src/flags.ts`). Si solo se prende a mano en Desarrollador, márcalo `local: true`.
2. Describe qué hace en `settings.developer.flagInfo` de `src/i18n/es.ts` y `en.ts` (así aparece en Ajustes → Desarrollador).
3. Úsalo con `useFlag('clave')` en componentes o `getFlag('clave')` fuera de React.
4. Créalo en PostHog → *Feature flags* con la misma clave, sin variantes (*Release toggle*). Para prenderlo a todos: condición sin filtros al 100 %. Para apagarlo: desactiva el flag.

Orden de resolución: override local (Desarrollador) → valor de PostHog (se guarda para no parpadear al abrir) → apagado. Con las funciones remotas apagadas (o antes de que la persona vea el aviso), siempre apagado: por eso un flag no cambia la primera bienvenida.

### Flags actuales

| Flag | Qué hace |
|---|---|
| `developer` | Muestra la sección Desarrollador (condición *distinct ID* = tus dispositivos). |
| `hide-appearance` | Oculta Apariencia en Ajustes y su paso en la bienvenida. |
| `sync` | Vista previa de Sincronización (Fase 4). Solo local. |

Para borrar un flag: quítalo de `KNOWN_FLAGS` y de los textos, deja el comportamiento que quedó en el código y archívalo en PostHog.

## Sección Desarrollador

Solo la ve quien desarrolla: siempre en `npm run dev` / `tauri dev`, y en las versiones publicadas cuando el flag `developer` es `true` para ese dispositivo.

Para activarla en tus dispositivos: copia el id de Ajustes → Acerca de → **ID anónimo de este dispositivo** y, en PostHog → *Feature flags* → `developer`, agrega una condición *distinct ID* = ese id (uno por dispositivo). Necesita las funciones remotas activas en ese dispositivo; si las apagas, solo la verás en builds de desarrollo.

El inspector web (DevTools) solo existe en builds de debug (`npm run tauri:build -- --debug`); las versiones publicadas se compilan sin él.

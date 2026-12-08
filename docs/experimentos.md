# Feature flags y experimentos (PostHog)

Dreambook usa [PostHog](https://eu.posthog.com) (nube de la UE) para tres cosas: estadísticas anónimas de uso, feature flags y experimentos A/B. El código vive en `src/analytics.ts` (carga, eventos, privacidad) y `src/flags.ts` (lista de flags y hooks).

## Configuración (una vez)

1. Crea un proyecto en **eu.posthog.com**. En *Project settings*:
   - Activa **Discard client IP data** (no guardar la IP).
   - Deja apagado *Session replay*, *Autocapture* y *Surveys* (la app tampoco los usa).
2. Copia la **Project API key** (`phc_…`). Es pública por diseño: va dentro de la app.
3. Guárdala como `VITE_POSTHOG_KEY`:
   - Vercel → Project → Settings → Environment Variables (Production y Preview).
   - GitHub → Settings → Secrets and variables → Actions → pestaña **Variables** (no *Secrets*): `gh variable set VITE_POSTHOG_KEY`.
   - En local, si quieres probar: crea `.env.local` con `VITE_POSTHOG_KEY=phc_…` (está en `.gitignore`); Vite lo lee en `npm run dev` y en `npm run tauri:dev`.

Para comprobar que llega: en Network deben verse `eu.i.posthog.com/flags` y `/e/` con 200 (después de tocar "Entendido" en el aviso), y en PostHog → Activity los eventos con el id del dispositivo. Para ver cómo evalúa un flag para un id:

```bash
curl -s 'https://eu.i.posthog.com/flags/?v=2' -H 'Content-Type: application/json' -d '{"api_key":"phc_…","distinct_id":"<id de Acerca de>"}'
```

Un experimento tiene que crearse en **Experiments** (no como flag suelto) y estar lanzado; si no, `/flags` responde `has_experiment: false`.

Sin la clave, todo es un no-op: los builds locales y los forks no envían nada.

## Privacidad

- Activas por defecto, pero **no se envía nada hasta mostrar el aviso** (último paso de la bienvenida, o un banner único para quien ya usaba la app). Se apagan en Ajustes → General → Estadísticas anónimas; al apagarlas también se olvidan los flags remotos.
- Cada dispositivo tiene un id anónimo (`deviceId()`, visible en Acerca de). Nunca se identifica a nadie (`person_profiles: 'identified_only'` y no se llama a `identify`).
- Solo salen el nombre del evento y propiedades de una lista cerrada (`cleanProps` en `analytics.ts`). La URL, el referente y el título de la página se borran en `before_send`.
- La lista de eventos está en `SECURITY.md` → "Qué datos se envían". Si agregas un evento, súmalo ahí.

## Agregar un flag

1. Regístralo en `KNOWN_FLAGS` (`src/flags.ts`): clave en `kebab-case`, sus valores (el **primero es el predeterminado**) y una descripción. Así aparece en Ajustes → Desarrollador.
2. Úsalo con `useFlag('clave')` en componentes o `getFlag('clave')` fuera de React.
3. Créalo en PostHog con la misma clave.

Orden de resolución: override local (Desarrollador) → valor de PostHog (se guarda para no parpadear al abrir) → predeterminado. Sin estadísticas, siempre el predeterminado.

## Experimentos A/B

1. En el código: flag con valores `['control', 'test']` y la variante nueva detrás de `useFlag(...) === 'test'`. `useFlag` marca la exposición (`$feature_flag_called`), que es lo que PostHog usa para repartir y medir.
2. En PostHog → *Experiments* → *New experiment*, con la misma clave de flag, 50/50, y una métrica (un evento de la lista).
3. Para ver una variante sin esperar al reparto: Ajustes → Desarrollador → Flags y experimentos → elige `test`.
4. Al cerrar: deja la variante ganadora en el código, borra el flag de `KNOWN_FLAGS` y archívalo en PostHog.

### En curso

| Flag | Qué prueba | Métricas sugeridas |
|---|---|---|
| `ajustes-sin-apariencia` | En `test`, Ajustes no muestra la sección Apariencia (la bienvenida sí la tiene). | `ajustes_seccion`, `apariencia_cambiada`, retención (`app_abierta`) |

## Sección Desarrollador

Solo la ve quien desarrolla: siempre en `npm run dev` / `tauri dev`, y en las versiones publicadas cuando el flag `developer` es `true` para ese dispositivo.

Para activarla en tus dispositivos: copia el id de Ajustes → Acerca de → **ID anónimo de este dispositivo** y, en PostHog → *Feature flags* → `developer`, agrega una condición *distinct ID* = ese id (uno por dispositivo). Necesita las estadísticas activas en ese dispositivo; si las apagas, solo la verás en builds de desarrollo.

El inspector web (DevTools) solo existe en builds de debug (`npm run tauri:build -- --debug`); las versiones publicadas se compilan sin él.

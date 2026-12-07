// Estadísticas anónimas y flags remotos con PostHog (nube UE). Nunca se envía contenido: solo nombres de
// evento y unas pocas propiedades de una lista cerrada (tipo, origen, sección…). Sin clave (builds locales,
// forks), con el ajuste apagado o antes de mostrar el aviso, no se carga nada ni sale nada a la red.
// La lista de eventos está en SECURITY.md ("Qué datos se envían"): si agregas uno, súmalo ahí.
import type { PostHog } from 'posthog-js'
import { isMac, isTauri } from './platform'
import { getSettings } from './settings'

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined
const HOST = 'https://eu.i.posthog.com'
const DEVICE_KEY = 'dreambook:device'
const FLAGS_KEY = 'dreambook:flags'

export type EventName =
  | 'app_abierta'
  | 'tablero_creado'
  | 'elemento_guardado'
  | 'ajustes_abiertos'
  | 'ajustes_seccion'
  | 'apariencia_cambiada'
  | 'bienvenida_completada'

/** Las únicas propiedades que pueden salir. Todo lo demás se descarta. */
const ALLOWED = ['kind', 'source', 'section', 'setting', 'value', 'count'] as const
export type EventProps = Partial<Record<(typeof ALLOWED)[number], string | number | boolean>>

/** Deja solo propiedades permitidas y valores cortos (un tipo, no un texto). */
export function cleanProps(props: Record<string, unknown> = {}): EventProps {
  const out: EventProps = {}
  for (const key of ALLOWED) {
    const v = props[key]
    if (typeof v === 'number' || typeof v === 'boolean') out[key] = v
    else if (typeof v === 'string' && v.length <= 40) out[key] = v
  }
  return out
}

export type FlagValue = boolean | string

let ph: PostHog | undefined
let loading: Promise<void> | undefined
const queue: [EventName, EventProps][] = []
const flagListeners = new Set<() => void>()
/** Flags que la interfaz está usando: al llegar valores nuevos se vuelve a marcar su exposición. */
const watched = new Set<string>()
let remote: Record<string, FlagValue> = readJson(FLAGS_KEY) ?? {}

function readJson<T>(key: string): T | undefined {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : undefined
  } catch {
    return undefined
  }
}

/** Id anónimo y estable de este dispositivo (no identifica a la persona). Se muestra en Acerca de. */
export function deviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY)
    if (!id) {
      id = crypto.randomUUID()
      localStorage.setItem(DEVICE_KEY, id)
    }
    return id
  } catch {
    return 'sin-almacenamiento'
  }
}

export const analyticsConfigured = () => !!KEY

/** Hay clave, el ajuste está activo y la persona ya vio el aviso. */
export function analyticsActive() {
  const s = getSettings()
  return !!KEY && s.analytics && !!s.analyticsNoticeAt
}

const platform = () => (isTauri() ? (isMac() ? 'mac' : /Win/.test(navigator.userAgent) ? 'windows' : 'linux') : 'web')

/** Carga PostHog si corresponde. Se puede llamar varias veces (al arrancar y al activar el ajuste). */
export function initAnalytics(): Promise<void> {
  if (!analyticsActive()) return Promise.resolve()
  if (ph) {
    ph.opt_in_capturing()
    return Promise.resolve()
  }
  loading ??= import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(KEY!, {
        api_host: HOST,
        bootstrap: { distinctID: deviceId(), featureFlags: remote },
        persistence: 'localStorage',
        person_profiles: 'identified_only',
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        capture_exceptions: false,
        capture_heatmaps: false,
        capture_dead_clicks: false,
        rageclick: false,
        disable_session_recording: true,
        disable_surveys: true,
        disable_product_tours: true,
        disable_conversations: true,
        disable_web_experiments: true,
        disable_external_dependency_loading: true,
        save_referrer: false,
        save_campaign_params: false,
        mask_personal_data_properties: true,
        // Ni la URL (lleva ids de tableros) ni el referente salen del equipo.
        before_send: (event) => {
          if (!event) return null
          for (const p of ['$current_url', '$pathname', '$host', '$referrer', '$referring_domain', '$initial_current_url', '$initial_pathname', '$initial_referrer', '$initial_referring_domain', '$title'])
            delete event.properties[p]
          return event
        },
      })
      posthog.register({ plataforma: platform(), version: __APP_VERSION__ })
      posthog.onFeatureFlags((_keys, variants) => {
        remote = { ...variants }
        try {
          localStorage.setItem(FLAGS_KEY, JSON.stringify(remote))
        } catch {
          // Sin almacenamiento: valen solo para esta sesión.
        }
        flagListeners.forEach((l) => l())
        watched.forEach((k) => posthog.getFeatureFlag(k))
      })
      ph = posthog
      for (const [name, props] of queue.splice(0)) posthog.capture(name, props)
    })
    .catch((e) => {
      loading = undefined
      console.error('analítica', e)
    })
  return loading
}

/** Apaga o prende las estadísticas. Al apagar se olvidan los flags remotos: vuelve todo a lo predeterminado. */
export function setAnalyticsEnabled(on: boolean) {
  if (on) return void initAnalytics()
  queue.length = 0
  ph?.opt_out_capturing()
  remote = {}
  try {
    localStorage.removeItem(FLAGS_KEY)
  } catch {
    // Nada que borrar.
  }
  flagListeners.forEach((l) => l())
}

/** Registra un evento. No hace nada si las estadísticas no están activas. */
export function track(name: EventName, props?: EventProps) {
  if (!analyticsActive()) return
  const clean = cleanProps(props)
  if (ph) ph.capture(name, clean)
  else {
    if (queue.length < 50) queue.push([name, clean])
    void initAnalytics()
  }
}

/** Valor remoto de un flag (o `undefined`): el último que llegó, guardado para no parpadear al abrir. */
export function remoteFlag(key: string): FlagValue | undefined {
  if (!analyticsActive()) return undefined
  return remote[key]
}

/** PostHog registra `$feature_flag_called` (lo que usan los experimentos) al leer el flag con su SDK. */
export function reportExposure(key: string) {
  watched.add(key)
  if (analyticsActive()) ph?.getFeatureFlag(key)
}

export function subscribeFlags(listener: () => void) {
  flagListeners.add(listener)
  return () => void flagListeners.delete(listener)
}

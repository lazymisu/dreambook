// Funciones remotas: feature flags con PostHog (nube UE). No se envían eventos: lo único que sale es el id
// anónimo del dispositivo para pedir los flags. Sin clave (builds locales, forks), con el ajuste apagado o
// antes de mostrar el aviso, no se carga nada ni sale nada a la red. Decisión en SECURITY.md.
import type { PostHog } from 'posthog-js'
import { getSettings } from './settings'

const KEY = import.meta.env.VITE_POSTHOG_KEY as string | undefined
const HOST = 'https://eu.i.posthog.com'
const DEVICE_KEY = 'dreambook:device'
const FLAGS_KEY = 'dreambook:flags'

let ph: PostHog | undefined
let loading: Promise<void> | undefined
const flagListeners = new Set<() => void>()
let remote: Record<string, boolean | string> = readJson(FLAGS_KEY) ?? {}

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

/** Carga PostHog si corresponde. Se puede llamar varias veces (al arrancar y al activar el ajuste): si ya está, vuelve a pedir los flags. */
export function initAnalytics(): Promise<void> {
  if (!analyticsActive()) return Promise.resolve()
  if (ph) {
    ph.reloadFeatureFlags()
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
        capture_performance: false,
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
        // Solo flags: ningún evento sale del equipo (ni siquiera los automáticos como $opt_in).
        before_send: () => null,
      })
      posthog.onFeatureFlags((_keys, variants) => {
        remote = { ...variants }
        try {
          localStorage.setItem(FLAGS_KEY, JSON.stringify(remote))
        } catch {
          // Sin almacenamiento: valen solo para esta sesión.
        }
        flagListeners.forEach((l) => l())
      })
      ph = posthog
    })
    .catch((e) => {
      loading = undefined
      console.error('funciones remotas', e)
    })
  return loading
}

/** Apaga o prende las funciones remotas. Al apagar se olvidan los flags remotos: vuelve todo a lo predeterminado. */
export function setAnalyticsEnabled(on: boolean) {
  if (on) return void initAnalytics()
  remote = {}
  try {
    localStorage.removeItem(FLAGS_KEY)
  } catch {
    // Nada que borrar.
  }
  flagListeners.forEach((l) => l())
}

/** Valor remoto de un flag (o `undefined`): el último que llegó, guardado para no parpadear al abrir. */
export function remoteFlag(key: string): boolean | string | undefined {
  if (!analyticsActive()) return undefined
  return remote[key]
}

export function subscribeFlags(listener: () => void) {
  flagListeners.add(listener)
  return () => void flagListeners.delete(listener)
}

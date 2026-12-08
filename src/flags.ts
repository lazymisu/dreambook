// Feature flags: interruptores que se prenden o apagan a demanda desde PostHog, sin publicar una versión.
// Un flag nuevo se registra en KNOWN_FLAGS (así aparece en Desarrollador), se describe en
// `settings.developer.flagInfo` de cada idioma y se crea con la misma clave en PostHog (en inglés, kebab-case).
// Orden: override local (Desarrollador) → PostHog → apagado. Guía en docs/flags.md.
import { useSyncExternalStore } from 'react'
import { remoteFlag, subscribeFlags } from './analytics'
import { getSettings, useSettings } from './settings'

export interface FlagInfo {
  /** Solo local: no existe en PostHog (se prende solo desde Desarrollador). */
  local?: boolean
}

export const KNOWN_FLAGS = {
  developer: {},
  'hide-appearance': {},
  sync: { local: true },
} as const satisfies Record<string, FlagInfo>

export type FlagKey = keyof typeof KNOWN_FLAGS

const isLocal = (key: FlagKey) => !!(KNOWN_FLAGS[key] as FlagInfo).local

/** Valor que mandó PostHog para un flag (o `undefined` si no llegó, es local o no hay funciones remotas). */
export function remoteValue(key: FlagKey): boolean | undefined {
  if (isLocal(key)) return undefined
  const v = remoteFlag(key)
  return typeof v === 'boolean' ? v : undefined
}

/** Valor efectivo de un flag, también fuera de React. */
export function getFlag(key: FlagKey): boolean {
  const override = getSettings().flags[key]
  if (typeof override === 'boolean') return override
  return remoteValue(key) ?? false
}

/** Valor de un flag que se actualiza al llegar los de PostHog o al cambiar un override. */
export function useFlag(key: FlagKey): boolean {
  useSettings()
  return useSyncExternalStore(subscribeFlags, () => getFlag(key))
}

/** Quien desarrolla la app: siempre en builds de desarrollo; en las publicadas, con el flag `developer`. */
export const isDeveloper = () => import.meta.env.DEV || getFlag('developer')

export function useIsDeveloper() {
  const flag = useFlag('developer')
  return import.meta.env.DEV || flag
}

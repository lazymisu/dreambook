// Feature flags y experimentos A/B. Un flag nuevo se registra en KNOWN_FLAGS (así aparece en Desarrollador)
// y se crea con la misma clave en PostHog. Orden: override local (Desarrollador) → PostHog → predeterminado.
// Guía en docs/experimentos.md.
import { useEffect, useSyncExternalStore } from 'react'
import { remoteFlag, reportExposure, subscribeFlags, type FlagValue } from './analytics'
import { getSettings, useSettings } from './settings'

export interface FlagInfo {
  /** El primero es el predeterminado (sin PostHog, sin estadísticas o fuera del experimento). */
  values: readonly FlagValue[]
  /** Qué hace, para la lista de Desarrollador (no se traduce: solo lo ve quien desarrolla). */
  description: string
  /** Solo local: no existe en PostHog. */
  local?: boolean
}

export const KNOWN_FLAGS = {
  developer: { values: [false, true], description: 'Muestra la sección Desarrollador. En PostHog, solo para los ids de tus dispositivos.' },
  'ajustes-sin-apariencia': { values: ['control', 'test'], description: 'Experimento: en "test" Ajustes no muestra la sección Apariencia.' },
  sync: { values: [false, true], description: 'Vista previa de la sección Sincronización (Fase 4).', local: true },
} as const satisfies Record<string, FlagInfo>

export type FlagKey = keyof typeof KNOWN_FLAGS
export type FlagOf<K extends FlagKey> = (typeof KNOWN_FLAGS)[K]['values'][number]

/** Valor efectivo de un flag, también fuera de React. */
export function getFlag<K extends FlagKey>(key: K): FlagOf<K> {
  const info: FlagInfo = KNOWN_FLAGS[key]
  const valid = (v: unknown): v is FlagOf<K> => info.values.includes(v as FlagValue)
  const override = getSettings().flags[key]
  if (valid(override)) return override
  const remote = info.local ? undefined : remoteFlag(key)
  if (valid(remote)) return remote
  return info.values[0] as FlagOf<K>
}

/** Valor de un flag que se actualiza al llegar los de PostHog o al cambiar un override. Marca la exposición. */
export function useFlag<K extends FlagKey>(key: K): FlagOf<K> {
  useSettings()
  const value = useSyncExternalStore(subscribeFlags, () => getFlag(key))
  useEffect(() => {
    if (!(KNOWN_FLAGS[key] as FlagInfo).local) reportExposure(key)
  }, [key])
  return value
}

/** Quien desarrolla la app: siempre en builds de desarrollo; en las publicadas, con el flag `developer`. */
export const isDeveloper = () => import.meta.env.DEV || getFlag('developer') === true

export function useIsDeveloper() {
  const flag = useFlag('developer')
  return import.meta.env.DEV || flag === true
}

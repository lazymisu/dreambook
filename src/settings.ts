// Ajustes de la app (no del vault). Se guardan en localStorage también en el escritorio: la lectura es
// síncrona, así el tema y el idioma se aplican antes del primer render, sin parpadeo.
import { useSyncExternalStore } from 'react'

export type Theme = 'system' | 'light' | 'dark'
export type Accent = 'violeta' | 'azul' | 'verde' | 'ambar' | 'rosa'
export type CardSize = 'compacto' | 'normal' | 'grande'
export type Language = 'system' | 'es' | 'en'

export interface Settings {
  language: Language
  theme: Theme
  accent: Accent
  cardSize: CardSize
  reduceMotion: 'system' | 'always'
  /** Escritorio: al abrir, el último vault o el lanzador. */
  startup: 'last' | 'launcher'
  /** Pedir título e imagen de los enlaces a internet. */
  linkPreviews: boolean
  confirmDelete: boolean
  /** Escritorio: buscar actualizaciones al abrir. */
  autoUpdate: boolean
  /** Versión de la bienvenida que ya se completó (0 = nunca) y el paso donde quedó. */
  onboarding: { version: number; step?: number; doneAt?: number; forced?: boolean }
  /** Funciones remotas: flags de PostHog con un id anónimo, sin eventos. Activas por defecto, pero no salen hasta mostrar el aviso. */
  analytics: boolean
  /** Cuándo se mostró el aviso de funciones remotas (bienvenida o banner). */
  analyticsNoticeAt?: number
  /** Overrides locales de feature flags (sección Desarrollador); ver flags.ts. */
  flags: Record<string, boolean>
}

export const ACCENTS: Accent[] = ['violeta', 'azul', 'verde', 'ambar', 'rosa']

export const DEFAULTS: Settings = {
  language: 'system',
  theme: 'system',
  accent: 'violeta',
  cardSize: 'normal',
  reduceMotion: 'system',
  startup: 'last',
  linkPreviews: true,
  confirmDelete: true,
  autoUpdate: true,
  onboarding: { version: 0 },
  analytics: true,
  flags: {},
}

const KEY = 'dreambook:settings'
const listeners = new Set<() => void>()

/** Mezcla lo guardado con los valores por defecto: un archivo viejo o roto nunca rompe la app. */
export function parseSettings(raw: string | null | undefined): Settings {
  let saved: Partial<Settings> = {}
  try {
    const value = raw ? JSON.parse(raw) : {}
    if (value && typeof value === 'object' && !Array.isArray(value)) saved = value
  } catch {
    // JSON inválido: se ignora.
  }
  return { ...DEFAULTS, ...saved, onboarding: { ...DEFAULTS.onboarding, ...saved.onboarding }, flags: Object.fromEntries(Object.entries(saved.flags ?? {}).filter(([, v]) => typeof v === 'boolean')) }
}

const read = () => {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

let current = parseSettings(read())

export const getSettings = () => current

export function updateSettings(patch: Partial<Settings>) {
  current = { ...current, ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    // Sin almacenamiento (modo privado): vale solo para esta sesión.
  }
  listeners.forEach((l) => l())
}

export function resetSettings() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nada que borrar.
  }
  current = parseSettings(null)
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  // Otra pestaña cambió los ajustes.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return
    current = parseSettings(e.newValue)
    listener()
  }
  addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    removeEventListener('storage', onStorage)
  }
}

export const useSettings = () => useSyncExternalStore(subscribe, getSettings, getSettings)

/** Tema efectivo (resuelve "sistema"). */
export const resolvedTheme = (theme: Theme): 'light' | 'dark' =>
  theme === 'system' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : theme

/** Pone el tema (ya resuelto) y el acento en <html>, y el color de la barra del navegador. */
export function applyAppearance(s: Settings) {
  const root = document.documentElement
  const theme = resolvedTheme(s.theme)
  root.dataset.theme = theme
  root.dataset.accent = s.accent
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => (m.content = theme === 'light' ? '#F6F5F2' : '#09090C'))
}

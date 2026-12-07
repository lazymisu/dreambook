// Actualizaciones del escritorio con plugin-updater: busca latest.json en los Releases de GitHub,
// descarga e instala (la firma la valida el plugin con la llave pública de tauri.conf.json) y reinicia.
// En la web no hace nada: el service worker ya se actualiza solo.
import { useSyncExternalStore } from 'react'
import { isTauri } from './platform'
import { getSettings } from './settings'

export type UpdateState =
  | { status: 'idle' | 'checking' | 'none' }
  | { status: 'available' | 'downloading' | 'ready'; version: string; notes?: string; progress?: number }
  | { status: 'error'; error: string }

type Update = Awaited<ReturnType<typeof import('@tauri-apps/plugin-updater').check>>

let state: UpdateState = { status: 'idle' }
let pending: Update = null
const listeners = new Set<() => void>()

const set = (next: UpdateState) => {
  state = next
  listeners.forEach((l) => l())
}

export const updatesSupported = () => isTauri()

export const useUpdate = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )

/** Busca una versión nueva. `quiet`: al arrancar, un error (p. ej. sin conexión) no se muestra. */
export async function checkForUpdates({ quiet = false } = {}) {
  if (!updatesSupported() || state.status === 'checking' || state.status === 'downloading') return
  set({ status: 'checking' })
  try {
    const { check } = await import('@tauri-apps/plugin-updater')
    pending = await check()
    set(pending ? { status: 'available', version: pending.version, notes: pending.body } : { status: 'none' })
  } catch (e) {
    set(quiet ? { status: 'idle' } : { status: 'error', error: String(e) })
  }
}

/** Descarga, instala y reinicia la app. */
export async function installUpdate() {
  if (!pending || state.status !== 'available') return
  const { version, notes } = state
  let total = 0
  let done = 0
  set({ status: 'downloading', version, notes, progress: 0 })
  try {
    await pending.downloadAndInstall((event) => {
      if (event.event === 'Started') total = event.data.contentLength ?? 0
      else if (event.event === 'Progress') {
        done += event.data.chunkLength
        set({ status: 'downloading', version, notes, progress: total ? done / total : undefined })
      }
    })
    set({ status: 'ready', version, notes })
    const { relaunch } = await import('@tauri-apps/plugin-process')
    await relaunch()
  } catch (e) {
    set({ status: 'error', error: String(e) })
  }
}

/** Al arrancar: en builds de producción y si el ajuste está activo, busca en silencio. */
export function checkOnStartup() {
  if (!updatesSupported() || import.meta.env.DEV || !getSettings().autoUpdate) return
  // Un poco después del arranque, para no competir con la carga del vault.
  setTimeout(() => void checkForUpdates({ quiet: true }), 4000)
}

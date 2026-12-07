// Vaults en el escritorio: abrir, crear y recordar carpetas. Solo se usa dentro de Tauri.
import { invoke } from '@tauri-apps/api/core'
import { t } from './i18n'
import { join } from '@tauri-apps/api/path'
import { open } from '@tauri-apps/plugin-dialog'
import { exists, mkdir, readDir } from '@tauri-apps/plugin-fs'
import { revealItemInDir } from '@tauri-apps/plugin-opener'
import { load } from '@tauri-apps/plugin-store'
import { setStore } from './db'
import { tauriFs } from './store/tauriFs'
import { safeName, vaultStore, type VaultStore } from './store/vault'

export interface VaultRef {
  path: string
  name: string
  openedAt: number
}

interface Settings {
  recent: VaultRef[]
  last?: string
}

// Configuración de la app (no del vault): vaults recientes y el último abierto.
const settings = () => load('vaults.json', { autoSave: 200, defaults: { recent: [] } })

export const vaultName = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path

export async function recentVaults(): Promise<VaultRef[]> {
  const s = await settings()
  return ((await s.get<Settings['recent']>('recent')) ?? []).sort((a, b) => b.openedAt - a.openedAt)
}

export async function lastVault() {
  return (await settings()).get<string>('last')
}

async function remember(path: string) {
  const s = await settings()
  const recent = ((await s.get<VaultRef[]>('recent')) ?? []).filter((v) => v.path !== path)
  await s.set('recent', [{ path, name: vaultName(path), openedAt: Date.now() }, ...recent].slice(0, 20))
  await s.set('last', path)
}

export async function forgetVault(path: string) {
  const s = await settings()
  await s.set('recent', ((await s.get<VaultRef[]>('recent')) ?? []).filter((v) => v.path !== path))
  if ((await s.get<string>('last')) === path) await s.delete('last')
}

/** Deja de abrir el último vault al iniciar (al volver al lanzador). */
export async function clearLastVault() {
  await (await settings()).delete('last')
}

/** Diálogo para elegir una carpeta. Le da a la app permiso sobre ella (y lo recuerda entre sesiones). */
export async function pickFolder(title: string) {
  const path = await open({ directory: true, recursive: true, title })
  return typeof path === 'string' ? path : null
}

/** Si la carpeta ya es un vault de Dreambook. */
export const isVault = async (path: string) => exists(await join(path, '.dreambook', 'vault.json'))

/** Si la carpeta tiene algo que no sea de Dreambook (para avisar antes de convertirla en vault). */
export async function hasOtherFiles(path: string) {
  return (await readDir(path)).some((e) => !e.name.startsWith('.'))
}

/** Crea la carpeta de un vault nuevo dentro de `parent`. */
export async function createVaultFolder(parent: string, name: string) {
  const path = await join(parent, safeName(name, 'Dreambook'))
  if (await exists(path)) throw new Error(t('errors.folderExists'))
  await mkdir(path, { recursive: true })
  return path
}

let current: { path: string; store: VaultStore } | undefined

/** Abre un vault y lo deja como store activo. Lanza si la carpeta no se puede leer. */
export async function openVault(path: string) {
  if (!(await exists(path))) throw new Error(t('errors.folderMissing'))
  // Las imágenes y videos se muestran con el protocolo asset: se asegura su permiso para esta carpeta.
  await invoke('allow_vault', { path })
  const store = vaultStore(tauriFs(path))
  await store.info()
  setStore(store)
  current = { path, store }
  await remember(path)
  return store
}

/** Primer uso: crea `Documentos/Dreambook Vault` y lo abre. */
export async function openDefaultVault() {
  const path = await invoke<string>('default_vault')
  await openVault(path)
  return path
}

export const currentVault = () => current?.path
/** Datos del vault abierto (para el diagnóstico). */
export const currentVaultInfo = () => current?.store.info()

export const revealVault = (path: string) => revealItemInDir(path)

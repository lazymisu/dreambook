// VaultFs sobre el disco, con los plugins de Tauri. Solo se carga en escritorio.
import { convertFileSrc, invoke } from '@tauri-apps/api/core'
import { exists, mkdir, readDir, readFile, readTextFile, remove, rename, watch } from '@tauri-apps/plugin-fs'
import { toBytes, type VaultFs } from './fs'

/** `root` es la ruta absoluta de la carpeta del vault. */
export function tauriFs(root: string): VaultFs {
  const base = root.replace(/[\\/]+$/, '')
  const abs = (path: string) => (path ? `${base}/${path}` : base)
  // El watcher entrega rutas absolutas (en Windows con "\"); el vault trabaja con relativas y "/".
  const rel = (path: string) => {
    const p = path.replace(/\\/g, '/')
    const b = base.replace(/\\/g, '/')
    return p.startsWith(`${b}/`) ? p.slice(b.length + 1) : p === b ? '' : p
  }
  return {
    readText: (path) => readTextFile(abs(path)),
    readBytes: (path) => readFile(abs(path)),
    // Escritura atómica (temporal + rename) con un comando propio: ver src-tauri/src/vault.rs.
    write: (path, data) => invoke('write_atomic', toBytes(data), { headers: { path: encodeURIComponent(abs(path)) } }),
    exists: (path) => exists(abs(path)),
    mkdir: (path) => mkdir(abs(path), { recursive: true }),
    async readDir(path) {
      try {
        return (await readDir(abs(path))).map((e) => ({ name: e.name, isDir: e.isDirectory }))
      } catch {
        return []
      }
    },
    rename: (from, to) => rename(abs(from), abs(to)),
    remove: (path) => remove(abs(path), { recursive: true }),
    // Protocolo asset: el webview lee el archivo directo, con búsqueda en videos y sin pasar por memoria.
    url: (path) => convertFileSrc(abs(path)),
    watch: (onChange) => watch(base, (event) => onChange(event.paths.map(rel)), { recursive: true, delayMs: 300 }),
  }
}

/** sha256 de un archivo del vault (para la sincronización). */
export const hashFile = (root: string, path: string) => invoke<string>('hash_file', { path: `${root.replace(/[\\/]+$/, '')}/${path}` })

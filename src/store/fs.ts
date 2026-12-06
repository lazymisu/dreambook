// Sistema de archivos mínimo que necesita un vault. Las rutas son relativas a la raíz del vault y usan "/".
// Hay dos implementaciones: la de Tauri (store/tauriFs.ts) y una en memoria (tests, exportar e importar .zip).

export interface DirEntry {
  name: string
  isDir: boolean
}

export interface VaultFs {
  readText(path: string): Promise<string>
  readBytes(path: string): Promise<Uint8Array>
  /** Escribe el archivo entero (creando las carpetas que falten). En disco es atómico. */
  write(path: string, data: Uint8Array | string): Promise<void>
  exists(path: string): Promise<boolean>
  mkdir(path: string): Promise<void>
  /** Entradas de una carpeta; vacío si no existe. */
  readDir(path: string): Promise<DirEntry[]>
  rename(from: string, to: string): Promise<void>
  /** Borra un archivo o una carpeta con su contenido. */
  remove(path: string): Promise<void>
  /** URL para mostrar el archivo sin cargarlo en memoria. Si no hay, se usa un object URL. */
  url?(path: string): string
  /** Avisa de cambios en el disco (rutas relativas). Devuelve cómo dejar de escuchar. */
  watch?(onChange: (paths: string[]) => void): Promise<() => void>
}

export const join = (...parts: string[]) => parts.filter(Boolean).join('/')
export const dirname = (path: string) => path.slice(0, Math.max(0, path.lastIndexOf('/')))
export const basename = (path: string) => path.slice(path.lastIndexOf('/') + 1)

const encoder = new TextEncoder()
export const toBytes = (data: Uint8Array | string) => (typeof data === 'string' ? encoder.encode(data) : data)

/** Vault en memoria: un mapa de rutas a bytes. Las carpetas existen si se crearon o si contienen algo. */
export function memoryFs(files = new Map<string, Uint8Array>()): VaultFs & { files: Map<string, Uint8Array> } {
  const dirs = new Set<string>([''])
  const addParents = (path: string) => {
    for (let d = dirname(path); d && !dirs.has(d); d = dirname(d)) dirs.add(d)
  }
  for (const path of files.keys()) addParents(path)
  const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`)
  const missing = (path: string) => Object.assign(new Error(`no existe: ${path}`), { code: 'ENOENT' })

  return {
    files,
    async readText(path) {
      return new TextDecoder().decode(await this.readBytes(path))
    },
    async readBytes(path) {
      const data = files.get(path)
      if (!data) throw missing(path)
      return data
    },
    async write(path, data) {
      addParents(path)
      files.set(path, toBytes(data))
    },
    async exists(path) {
      return files.has(path) || dirs.has(path)
    },
    async mkdir(path) {
      dirs.add(path)
      addParents(path)
    },
    async readDir(path) {
      const prefix = path ? `${path}/` : ''
      const out = new Map<string, boolean>()
      for (const p of [...files.keys(), ...dirs]) {
        if (!p || !p.startsWith(prefix) || p === path) continue
        const rest = p.slice(prefix.length)
        const name = rest.split('/')[0]
        out.set(name, (out.get(name) ?? false) || rest.includes('/') || dirs.has(p))
      }
      return [...out].map(([name, isDir]) => ({ name, isDir }))
    },
    async rename(from, to) {
      if (!files.has(from) && !dirs.has(from)) throw missing(from)
      // Como en disco: la carpeta de destino tiene que existir.
      if (!dirs.has(dirname(to))) throw missing(dirname(to))
      for (const [p, data] of [...files]) {
        if (!under(p, from)) continue
        files.delete(p)
        files.set(to + p.slice(from.length), data)
      }
      for (const d of [...dirs]) {
        if (!under(d, from)) continue
        dirs.delete(d)
        dirs.add(to + d.slice(from.length))
      }
    },
    async remove(path) {
      for (const p of [...files.keys()]) if (under(p, path)) files.delete(p)
      for (const d of [...dirs]) if (d && under(d, path)) dirs.delete(d)
    },
  }
}

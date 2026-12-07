// Store de un vault en carpeta, con archivos legibles:
//
//   Mi vault/
//     .dreambook/vault.json        { id, formatVersion, createdAt }
//     .dreambook/device.json       local, no se sincroniza
//     .dreambook/trash/            contenido borrado (y sus .meta) para deshacer y sincronizar
//     .dreambook/trash/boards/<id> tableros borrados
//     Inspiración sala/            un tablero = una carpeta
//       .board.json                { id, name, createdAt, updatedAt, pos? }
//       atardecer.jpg              el contenido con su nombre
//       paleta otoño.md            notas como .md, código con su extensión
//       .meta/<itemId>.json        el elemento sin el binario; `file` es relativo a la carpeta
//
// Al abrir se arma un índice en memoria; cada escritura lo actualiza. Los colores y enlaces viven solo en su .meta.
// En memoria, `item.file` es la ruta del binario relativa al vault; las notas y el código traen el texto
// leído del archivo y no exponen `file` (para la UI no son contenido binario).
import { guessLang, type Lang } from '../highlight'
import { t } from '../i18n'
import { kindFromMime } from '../detect'
import type { Board, Item, ItemKind } from '../types'
import { basename, dirname, join, type VaultFs } from './fs'
import type { Store } from './types'

export const FORMAT_VERSION = 1
const SYS = '.dreambook'
const TRASH = `${SYS}/trash`
const TRASH_BOARDS = `${TRASH}/boards`
const META = '.meta'
const BOARD_FILE = '.board.json'
/** Escrituras propias recientes: el watcher las ignora durante este tiempo. */
const OWN_WRITE_MS = 2000

export interface VaultInfo {
  id: string
  formatVersion: number
  createdAt: number
}

/** El elemento tal como se guarda en `.meta/<id>.json`. */
type StoredItem = Omit<Item, 'blob'>

interface BoardEntry {
  board: Board
  dir: string
}
interface ItemEntry {
  item: Item
  dir: string
  /** Archivo con el contenido (binario, nota o código), relativo al vault. */
  content?: string
}

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
const isTextKind = (kind: ItemKind) => kind === 'text' || kind === 'code'
const isTrash = (dir: string) => dir === TRASH || dir.startsWith(`${TRASH}/`)

// ——— Nombres de archivo ———

const RESERVED = /^(con|prn|aux|nul|com\d|lpt\d)$/i

/** Nombre válido en macOS, Windows y Linux: sin `/ \ : * ? " < > |`, sin punto inicial y de largo razonable. */
export function safeName(input: string, fallback = t('item.defaultName')) {
  let name = input
    .replace(/[\\/:*?"<>|\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, '')
  if (name.length > 80) name = name.slice(0, 80).trim()
  if (!name) name = fallback
  return RESERVED.test(name.split('.')[0]) ? `${name}-` : name
}

const splitExt = (name: string) => {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, '']
}

const MIME_BY_EXT: Record<string, string> = {
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif',
  svg: 'image/svg+xml', heic: 'image/heic', bmp: 'image/bmp', ico: 'image/x-icon',
  mp4: 'video/mp4', m4v: 'video/x-m4v', webm: 'video/webm', mov: 'video/quicktime',
  mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac',
  pdf: 'application/pdf', zip: 'application/zip', txt: 'text/plain', md: 'text/markdown',
}
const EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'video/quicktime': 'mov', 'video/x-m4v': 'm4v',
  'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'text/plain': 'txt', 'text/markdown': 'md',
}
const CODE_EXT: Record<Lang, string> = {
  tsx: 'ts', css: 'css', html: 'html', json: 'json', python: 'py', sql: 'sql', shellscript: 'sh', swift: 'swift', php: 'php',
}
const CODE_FILES = /\.(m?[jt]sx?|css|scss|html?|json|py|sql|sh|zsh|swift|php|rs|go|java|kt|c|h|cpp|rb|ya?ml|toml|xml|vue|svelte)$/i

export const mimeFromName = (name: string) => MIME_BY_EXT[splitExt(name)[1].slice(1).toLowerCase()] ?? ''
const extFromMime = (mime: string) => EXT_BY_MIME[mime] ?? (mime.split('/')[1]?.replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'bin')

/** Tipo de un archivo que apareció en la carpeta sin metadato. */
function kindFromFile(name: string): ItemKind {
  if (/\.(md|markdown|txt)$/i.test(name)) return 'text'
  if (CODE_FILES.test(name)) return 'code'
  return kindFromMime(mimeFromName(name))
}

const KIND_FILE: Partial<Record<ItemKind, string>> = { image: 'imagen', video: 'video', audio: 'audio', file: 'archivo' }
const stamp = (t: number) => new Date(t).toISOString().slice(0, 19).replace('T', ' ').replace(/:/g, '.')

/** Nombre legible para el archivo nuevo de un elemento. */
function fileNameFor(item: Item) {
  if (item.kind === 'text') return `${safeName(item.text?.split('\n')[0].slice(0, 40) ?? '', t('item.note'))}.md`
  if (item.kind === 'code') return `${safeName(item.name ? splitExt(item.name)[0] : '', t('item.code'))}.${CODE_EXT[guessLang(item.text ?? '')]}`
  const mime = item.mime ?? item.blob?.type ?? ''
  if (item.name) {
    const name = safeName(item.name)
    return splitExt(name)[1] ? name : `${name}.${extFromMime(mime)}`
  }
  return `${KIND_FILE[item.kind] ?? 'archivo'} ${stamp(item.createdAt)}.${extFromMime(mime)}`
}

// ——— Store ———

export interface VaultStore extends Store {
  /** Datos del vault (`.dreambook/vault.json`). */
  info(): Promise<VaultInfo>
}

/** Store sobre una carpeta. Si la carpeta todavía no es un vault, la inicializa. */
export function vaultStore(fs: VaultFs): VaultStore {
  const boards = new Map<string, BoardEntry>()
  const items = new Map<string, ItemEntry>()
  const listeners = new Set<() => void>()
  const ownWrites = new Map<string, { at: number; tree: boolean }>()
  let info: VaultInfo
  let stopWatching: (() => void) | undefined
  let closed = false

  // Todas las operaciones van en fila: así una recarga del watcher nunca se cruza con una escritura.
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <T>(fn: () => Promise<T>): Promise<T> => {
    const next = queue.then(fn)
    queue = next.catch(() => {})
    return next
  }

  // ——— Escrituras propias (el watcher las ignora) ———
  // `tree`: también lo que hay dentro (al mover o borrar una carpeta el sistema avisa por cada archivo).
  const mark = (path: string, tree = false) => ownWrites.set(path, { at: Date.now(), tree })
  const write = (path: string, data: Uint8Array | string) => (mark(path), fs.write(path, data))
  const writeJson = (path: string, value: unknown) => write(path, `${JSON.stringify(value, null, 2)}\n`)
  const rename = async (from: string, to: string) => {
    mark(from, true)
    mark(to, true)
    if (dirname(to)) await fs.mkdir(dirname(to))
    await fs.rename(from, to)
  }
  const remove = (path: string) => (mark(path, true), fs.remove(path))
  const mkdir = (path: string) => (mark(path), fs.mkdir(path))
  const readJson = async <T>(path: string): Promise<T | undefined> => {
    try {
      return JSON.parse(await fs.readText(path)) as T
    } catch {
      return undefined
    }
  }

  // ——— Carga del índice ———

  async function load() {
    boards.clear()
    items.clear()
    const now = Date.now()
    info = (await readJson<VaultInfo>(join(SYS, 'vault.json'))) ?? { id: newId(), formatVersion: FORMAT_VERSION, createdAt: now }
    if (!(await fs.exists(join(SYS, 'vault.json')))) await writeJson(join(SYS, 'vault.json'), info)
    if (info.formatVersion > FORMAT_VERSION) throw new Error(t('errors.vaultTooNew'))
    if (!(await fs.exists(join(SYS, 'device.json')))) await writeJson(join(SYS, 'device.json'), { deviceId: newId() })

    for (const e of await fs.readDir('')) if (e.isDir && !e.name.startsWith('.')) await loadBoard(e.name, true)
    for (const e of await fs.readDir(TRASH_BOARDS)) if (e.isDir) await loadBoard(join(TRASH_BOARDS, e.name), false)
    await loadItems(TRASH)
  }

  async function loadBoard(dir: string, adopt: boolean) {
    let board = await readJson<Board>(join(dir, BOARD_FILE))
    if (!board?.id) {
      // Una carpeta creada a mano en el vault pasa a ser un tablero.
      if (!adopt) return
      const now = Date.now()
      board = { id: newId(), name: basename(dir), createdAt: now, updatedAt: now }
      await writeJson(join(dir, BOARD_FILE), board)
    }
    boards.set(board.id, { board, dir })
    await loadItems(dir, board.id, adopt)
  }

  async function loadItems(dir: string, boardId?: string, adopt = false) {
    const entries = await fs.readDir(dir)
    const present = new Set(entries.filter((e) => !e.isDir).map((e) => e.name))
    const used = new Set<string>()
    for (const m of await fs.readDir(join(dir, META))) {
      if (m.isDir || !m.name.endsWith('.json')) continue
      const stored = await readJson<StoredItem>(join(dir, META, m.name))
      if (!stored?.id) continue
      let item: Item = { ...stored, boardId: boardId ?? stored.boardId }
      let content = stored.file ? join(dir, stored.file) : undefined
      if (stored.file) used.add(stored.file)
      if (content && !present.has(stored.file!)) {
        // Se borró el archivo desde fuera: el elemento pasa a ser una lápida.
        content = undefined
        if (!item.deletedAt) {
          const now = Date.now()
          item = { ...item, deletedAt: now, updatedAt: now }
          await writeJson(join(dir, META, m.name), toStored(item, undefined))
        }
      } else if (content && isTextKind(item.kind)) {
        item.text = await fs.readText(content)
      }
      items.set(item.id, { item: inMemory(item, content), dir, content })
    }
    if (!adopt || !boardId) return
    // Archivos que llegaron sin metadato (p. ej. arrastrados desde el Finder): se suman al tablero.
    for (const name of present) {
      if (used.has(name) || name.startsWith('.')) continue
      const content = join(dir, name)
      const now = Date.now()
      const kind = kindFromFile(name)
      const item: Item = isTextKind(kind)
        ? { id: newId(), boardId, kind, name, text: await fs.readText(content), createdAt: now, updatedAt: now }
        : { id: newId(), boardId, kind, name, mime: mimeFromName(name), createdAt: now, updatedAt: now }
      await writeJson(join(dir, META, `${item.id}.json`), toStored(item, content))
      items.set(item.id, { item: inMemory(item, content), dir, content })
    }
  }

  /** Lo que se guarda en `.meta`: sin binario, con el archivo relativo a su carpeta y sin el texto si está en un archivo. */
  function toStored(item: Item, content: string | undefined): StoredItem {
    const { blob: _, file: __, ...rest } = item
    const stored: StoredItem = { ...rest }
    if (content) {
      stored.file = basename(content)
      if (isTextKind(item.kind)) delete stored.text
    }
    return stored
  }

  function inMemory(item: Item, content: string | undefined): Item {
    const { blob: _, file: __, ...rest } = item
    return content && !isTextKind(item.kind) ? { ...rest, file: content } : rest
  }

  // ——— Ubicaciones únicas ———

  async function uniqueFile(dir: string, name: string, except?: string) {
    const taken = new Set((await fs.readDir(dir)).map((e) => e.name.toLowerCase()))
    if (except) taken.delete(basename(except).toLowerCase())
    const [base, ext] = splitExt(name)
    let candidate = name
    for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${base} ${n}${ext}`
    return join(dir, candidate)
  }

  async function boardDir(board: Board, prev?: BoardEntry) {
    if (board.deletedAt) return prev && isTrash(prev.dir) ? prev.dir : join(TRASH_BOARDS, board.id)
    if (prev && !isTrash(prev.dir) && prev.board.name === board.name) return prev.dir
    const wanted = safeName(board.name, t('item.board'))
    // Mismo nombre salvo mayúsculas: se renombra la carpeta tal cual.
    if (prev && !isTrash(prev.dir) && prev.dir.toLowerCase() === wanted.toLowerCase()) return wanted
    return uniqueFile('', wanted, prev && !isTrash(prev.dir) ? prev.dir : undefined)
  }

  // ——— Escritura ———

  async function putBoard(board: Board) {
    const prev = boards.get(board.id)
    const dir = await boardDir(board, prev)
    if (prev && prev.dir !== dir) {
      await rename(prev.dir, dir)
      // Los elementos de la carpeta se mueven con ella.
      for (const entry of items.values()) {
        if (entry.dir !== prev.dir) continue
        entry.dir = dir
        if (entry.content) {
          entry.content = join(dir, basename(entry.content))
          entry.item = inMemory(entry.item, entry.content)
        }
      }
    } else if (!prev) {
      await mkdir(dir)
    }
    await writeJson(join(dir, BOARD_FILE), board)
    boards.set(board.id, { board, dir })
  }

  async function putItem(item: Item) {
    const prev = items.get(item.id)
    const board = boards.get(item.boardId)
    const dir = item.deletedAt || !board ? TRASH : board.dir
    let content = prev?.content
    const textKind = isTextKind(item.kind)

    if (item.blob) {
      // Contenido nuevo (o reemplazado).
      if (content) await remove(content)
      content = await uniqueFile(dir, fileNameFor(item))
      await write(content, new Uint8Array(await item.blob.arrayBuffer()))
    } else if (content && prev && isTextKind(prev.item.kind) !== textKind) {
      // Cambió de nota/código a otro tipo (o al revés): el archivo anterior ya no corresponde.
      await remove(content)
      content = undefined
    }
    if (textKind) {
      if (!content) content = await uniqueFile(dir, fileNameFor(item))
      else if (dirname(content) !== dir) {
        const to = await uniqueFile(dir, basename(content))
        await rename(content, to)
        content = to
      }
      if (!prev || prev.content !== content || prev.item.text !== item.text) await write(content, item.text ?? '')
    } else if (content && dirname(content) !== dir) {
      const to = await uniqueFile(dir, basename(content))
      await rename(content, to)
      content = to
    }

    if (prev && prev.dir !== dir) await remove(join(prev.dir, META, `${item.id}.json`))
    await writeJson(join(dir, META, `${item.id}.json`), toStored(item, content))
    const mem = inMemory(item, content)
    items.set(item.id, { item: mem, dir, content })
  }

  // ——— Watcher ———

  let reloadTimer: ReturnType<typeof setTimeout> | undefined
  function onDiskChange(paths: string[]) {
    const now = Date.now()
    for (const [p, w] of ownWrites) if (now - w.at > OWN_WRITE_MS) ownWrites.delete(p)
    const mine = (path: string) => {
      const name = basename(path)
      if (name.startsWith('.') && name.endsWith('.tmp')) return true
      if (path === join(SYS, 'device.json') || name === '.DS_Store') return true
      // Algunos sistemas avisan por la carpeta que contiene el archivo escrito.
      for (const [p, w] of ownWrites) if (path === p || p.startsWith(`${path}/`) || (w.tree && path.startsWith(`${p}/`))) return true
      return false
    }
    if (paths.every(mine)) return
    clearTimeout(reloadTimer)
    reloadTimer = setTimeout(() => {
      void serial(load).then(() => !closed && listeners.forEach((l) => l()))
    }, 150)
  }

  const ready = serial(async () => {
    await load()
    if (fs.watch) stopWatching = await fs.watch(onDiskChange)
  })
  const run = <T>(fn: () => Promise<T>) => ready.then(() => serial(fn))
  const copy = <T extends object>(x: T): T => ({ ...x })

  return {
    async info() {
      await ready
      return { ...info }
    },
    listBoards: () => run(async () => [...boards.values()].map((b) => copy(b.board))),
    getBoard: (id) => run(async () => {
      const b = boards.get(id)?.board
      return b && copy(b)
    }),
    putBoard: (board) => run(() => putBoard(board)),
    listItems: (boardId) =>
      run(async () => [...items.values()].filter((e) => boardId === undefined || e.item.boardId === boardId).map((e) => copy(e.item))),
    putItems: (list) =>
      run(async () => {
        for (const item of list) await putItem(item)
      }),
    async readBlob(item) {
      if (item.blob) return item.blob
      const entry = await run(async () => items.get(item.id))
      if (!entry?.content || isTextKind(entry.item.kind)) return undefined
      const bytes = await fs.readBytes(entry.content)
      return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: entry.item.mime || mimeFromName(entry.content) })
    },
    async sourceUrl(item) {
      const entry = await run(async () => items.get(item.id))
      if (!entry?.content || isTextKind(entry.item.kind)) return undefined
      // En disco se sirve el archivo directo (permite adelantar videos sin cargarlos enteros).
      if (fs.url) return { url: fs.url(entry.content) }
      const blob = await this.readBlob(item)
      if (!blob) return undefined
      const url = URL.createObjectURL(blob)
      return { url, release: () => URL.revokeObjectURL(url) }
    },
    subscribe(onChange) {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    close() {
      closed = true
      clearTimeout(reloadTimer)
      stopWatching?.()
    },
  }
}

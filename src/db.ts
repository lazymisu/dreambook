// Fachada de datos: la lógica de la app (orden, borrado suave, deshacer) sobre el store activo.
// El store guarda y lee; aquí se decide qué se guarda. Así IndexedDB y la carpeta de un vault se comportan igual.
import { idbStore } from './store/idb'
import type { Source, Store } from './store/types'
import type { Board, Draft, Item } from './types'

// IndexedDB se abre recién al usarlo: en escritorio el store es el de la carpeta del vault.
let active: Store | undefined
const store = () => (active ??= idbStore())

/** Cambia el store activo (p. ej. al abrir un vault en escritorio). Las vistas se vuelven a montar (ver App). */
export function setStore(next: Store) {
  if (next === active) return
  active?.close?.()
  active = next
}

const id = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
const newestFirst = (a: { createdAt: number }, b: { createdAt: number }) => b.createdAt - a.createdAt
export const position = (i: Item) => i.pos ?? i.createdAt
const byPosition = (a: Item, b: Item) => position(b) - position(a)
const alive = <T extends { deletedAt?: number }>(x: T) => !x.deletedAt

/** Versión sin lápida y con la fecha de cambio al día. */
function touched<T extends { deletedAt?: number; updatedAt?: number }>(x: T): T {
  const { deletedAt: _, ...rest } = x
  return { ...rest, updatedAt: Date.now() } as T
}

/** Lápida de un elemento: sin el binario, para no ocupar espacio. El objeto original sirve para deshacer. */
function tombstone(item: Item, at: number): Item {
  const { blob: _, ...rest } = item
  return { ...rest, deletedAt: at, updatedAt: at }
}

export interface BoardSummary extends Board {
  count: number
  cover: Item[]
  updatedAt: number
}

export async function listBoards() {
  return (await store().listBoards()).filter(alive).sort(newestFirst)
}

export async function getBoard(boardId: string) {
  const board = await store().getBoard(boardId)
  return board && alive(board) ? board : undefined
}

export async function listAllItems() {
  return (await store().listItems()).filter(alive).sort(newestFirst)
}

/** Tableros con su cantidad y los 4 elementos más recientes, ordenados por actividad. */
export async function boardSummaries(): Promise<BoardSummary[]> {
  const [boards, items] = await Promise.all([listBoards(), listAllItems()])
  return boards
    .map((b) => {
      const own = items.filter((i) => i.boardId === b.id).sort(byPosition)
      return { ...b, count: own.length, cover: own.slice(0, 4), updatedAt: Math.max(b.createdAt, ...own.map((i) => i.createdAt)) }
    })
    .sort((a, b) => boardPosition(b) - boardPosition(a))
}

/** Lugar del tablero en el inicio: el orden manual o, si nunca se movió, su última actividad. */
const boardPosition = (b: BoardSummary) => b.pos ?? b.updatedAt

/** Guarda el orden de los tableros reutilizando las posiciones que ya ocupaban. */
export async function reorderBoards(ordered: BoardSummary[]) {
  const slots = ordered.map(boardPosition).sort((a, b) => b - a)
  // Todos quedan con `pos`: así la actividad de uno ya no lo saca del lugar que eligió el usuario.
  const changed = ordered.filter((b, k) => b.pos !== slots[k])
  await Promise.all(
    changed.map(async (b) => {
      const board = await store().getBoard(b.id)
      if (board) await store().putBoard(touched({ ...board, pos: slots[ordered.indexOf(b)] }))
    }),
  )
}

export async function createBoard(name: string) {
  const now = Date.now()
  const board: Board = { id: id(), name, createdAt: now, updatedAt: now }
  await store().putBoard(board)
  return board
}

export async function renameBoard(board: Board, name: string) {
  const current = (await store().getBoard(board.id)) ?? board
  await store().putBoard(touched({ ...current, name }))
}

export async function deleteBoard(boardId: string) {
  const board = await store().getBoard(boardId)
  if (!board) return
  const now = Date.now()
  const items = (await store().listItems(boardId)).filter(alive)
  await store().putItems(items.map((i) => tombstone(i, now)))
  await store().putBoard({ ...board, deletedAt: now, updatedAt: now })
}

export async function listItems(boardId: string) {
  return (await store().listItems(boardId)).filter(alive).sort(byPosition)
}

export async function addItems(boardId: string, drafts: Draft[]) {
  const now = Date.now()
  const top = Math.max(now, ...(await listItems(boardId)).map((i) => position(i) + 1))
  // El primero queda arriba del todo.
  const items: Item[] = drafts.map((d, i) => ({
    ...d,
    ...(d.blob ? { mime: d.blob.type, size: d.blob.size } : {}),
    id: id(),
    boardId,
    createdAt: now - i,
    updatedAt: now,
    pos: top + drafts.length - i,
  }))
  await store().putItems(items)
  // Pide al navegador no desalojar los datos si falta espacio.
  void navigator.storage?.persist?.()
  return items
}

/** Vuelve a guardar elementos tal como estaban (deshacer un borrado). */
export async function restoreItems(items: Item[]) {
  await store().putItems(items.map(touched))
}

export async function moveItem(item: Item, boardId: string) {
  await store().putItems([touched({ ...item, boardId })])
}

export async function updateItem(item: Item) {
  await store().putItems([touched(item)])
}

/** Guarda un nuevo orden reutilizando las posiciones que ya ocupaban esos elementos. */
export async function reorder(ordered: Item[]) {
  const slots = ordered.map(position).sort((a, b) => b - a)
  const changed = ordered.filter((it, k) => position(it) !== slots[k]).map((it) => touched({ ...it, pos: slots[ordered.indexOf(it)] }))
  await store().putItems(changed)
}

export async function deleteItems(ids: string[]) {
  const wanted = new Set(ids)
  const now = Date.now()
  const items = (await store().listItems()).filter((i) => wanted.has(i.id) && alive(i))
  await store().putItems(items.map((i) => tombstone(i, now)))
}

export const readBlob = (item: Item) => store().readBlob(item)
export const sourceUrl = (item: Item): Promise<Source | undefined> => store().sourceUrl(item)
export const subscribe = (onChange: () => void) => store().subscribe(onChange)

/**
 * Copia todo lo vivo de un store a otro (exportar e importar), conservando ids: importar dos veces la misma
 * copia actualiza en vez de duplicar. Si `into` falta, copia al store activo.
 */
export async function copyStore(from: Store, into: Store = store()) {
  const boards = (await from.listBoards()).filter(alive)
  const ids = new Set(boards.map((b) => b.id))
  for (const board of boards) await into.putBoard(board)
  let count = 0
  for (const item of (await from.listItems()).filter((i) => alive(i) && ids.has(i.boardId))) {
    const blob = hasBinary(item) ? await from.readBlob(item) : undefined
    const { file: _, ...rest } = item
    await into.putItems([blob ? { ...rest, blob } : rest])
    count++
  }
  return { boards: boards.length, items: count }
}

/** El store activo (para exportarlo). */
export const activeStore = () => store()

const hasBinary = (item: Item) => !!(item.blob || item.file)

import { openDB, type DBSchema } from 'idb'
import type { Board, Draft, Item } from './types'

interface Schema extends DBSchema {
  boards: { key: string; value: Board }
  items: { key: string; value: Item; indexes: { boardId: string } }
}

const db = openDB<Schema>('dreambook', 1, {
  upgrade(d) {
    d.createObjectStore('boards', { keyPath: 'id' })
    d.createObjectStore('items', { keyPath: 'id' }).createIndex('boardId', 'boardId')
  },
})

const id = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
const newestFirst = (a: { createdAt: number }, b: { createdAt: number }) => b.createdAt - a.createdAt
export const position = (i: Item) => i.pos ?? i.createdAt
const byPosition = (a: Item, b: Item) => position(b) - position(a)

export interface BoardSummary extends Board {
  count: number
  cover: Item[]
  updatedAt: number
}

export async function listBoards() {
  return (await (await db).getAll('boards')).sort(newestFirst)
}

export async function getBoard(boardId: string) {
  return (await db).get('boards', boardId)
}

export async function listAllItems() {
  return (await (await db).getAll('items')).sort(newestFirst)
}

/** Tableros con su cantidad y los 4 elementos más recientes, ordenados por actividad. */
export async function boardSummaries(): Promise<BoardSummary[]> {
  const [boards, items] = await Promise.all([listBoards(), listAllItems()])
  return boards
    .map((b) => {
      const own = items.filter((i) => i.boardId === b.id).sort(byPosition)
      return { ...b, count: own.length, cover: own.slice(0, 4), updatedAt: Math.max(b.createdAt, ...own.map((i) => i.createdAt)) }
    })
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function createBoard(name: string) {
  const board: Board = { id: id(), name, createdAt: Date.now() }
  await (await db).add('boards', board)
  return board
}

export async function renameBoard(board: Board, name: string) {
  await (await db).put('boards', { id: board.id, createdAt: board.createdAt, name })
}

export async function deleteBoard(boardId: string) {
  const tx = (await db).transaction(['boards', 'items'], 'readwrite')
  const keys = await tx.objectStore('items').index('boardId').getAllKeys(boardId)
  await Promise.all([...keys.map((k) => tx.objectStore('items').delete(k)), tx.objectStore('boards').delete(boardId), tx.done])
}

export async function listItems(boardId: string) {
  return (await (await db).getAllFromIndex('items', 'boardId', boardId)).sort(byPosition)
}

export async function addItems(boardId: string, drafts: Draft[]) {
  const now = Date.now()
  const top = Math.max(now, ...(await listItems(boardId)).map((i) => position(i) + 1))
  // El primero queda arriba del todo.
  const items: Item[] = drafts.map((d, i) => ({ ...d, id: id(), boardId, createdAt: now - i, pos: top + drafts.length - i }))
  const tx = (await db).transaction('items', 'readwrite')
  await Promise.all([...items.map((item) => tx.store.add(item)), tx.done])
  // Pide al navegador no desalojar los datos si falta espacio.
  void navigator.storage?.persist?.()
  return items
}

export async function restoreItems(items: Item[]) {
  const tx = (await db).transaction('items', 'readwrite')
  await Promise.all([...items.map((item) => tx.store.put(item)), tx.done])
}

export async function moveItem(item: Item, boardId: string) {
  await (await db).put('items', { ...item, boardId })
}

export async function updateItem(item: Item) {
  await (await db).put('items', item)
}

/** Guarda un nuevo orden reutilizando las posiciones que ya ocupaban esos elementos. */
export async function reorder(ordered: Item[]) {
  const slots = ordered.map(position).sort((a, b) => b - a)
  const changed = ordered.filter((it, k) => position(it) !== slots[k]).map((it) => ({ ...it, pos: slots[ordered.indexOf(it)] }))
  await restoreItems(changed)
}

export async function deleteItems(ids: string[]) {
  const tx = (await db).transaction('items', 'readwrite')
  await Promise.all([...ids.map((k) => tx.store.delete(k)), tx.done])
}

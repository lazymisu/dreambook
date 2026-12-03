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

export async function listBoards() {
  return (await (await db).getAll('boards')).sort((a, b) => b.createdAt - a.createdAt)
}

export async function createBoard(name: string) {
  const board: Board = { id: id(), name, createdAt: Date.now() }
  await (await db).add('boards', board)
  return board
}

export async function renameBoard(board: Board, name: string) {
  await (await db).put('boards', { ...board, name })
}

export async function deleteBoard(boardId: string) {
  const tx = (await db).transaction(['boards', 'items'], 'readwrite')
  const keys = await tx.objectStore('items').index('boardId').getAllKeys(boardId)
  await Promise.all([
    ...keys.map((k) => tx.objectStore('items').delete(k)),
    tx.objectStore('boards').delete(boardId),
    tx.done,
  ])
}

export async function listItems(boardId: string) {
  const items = await (await db).getAllFromIndex('items', 'boardId', boardId)
  return items.sort((a, b) => b.createdAt - a.createdAt)
}

export async function addItems(boardId: string, drafts: Draft[]) {
  const tx = (await db).transaction('items', 'readwrite')
  const now = Date.now()
  await Promise.all([
    ...drafts.map((d, i) => tx.store.add({ ...d, id: id(), boardId, createdAt: now + i })),
    tx.done,
  ])
  // Pide al navegador no desalojar los datos si falta espacio.
  void navigator.storage?.persist?.()
}

export async function deleteItem(itemId: string) {
  await (await db).delete('items', itemId)
}

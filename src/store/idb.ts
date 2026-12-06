import { openDB, type DBSchema } from 'idb'
import type { Board, Item } from '../types'
import type { Store } from './types'

interface Schema extends DBSchema {
  boards: { key: string; value: Board }
  items: { key: string; value: Item; indexes: { boardId: string } }
}

/** Store del navegador: todo en IndexedDB, los binarios como Blob dentro de cada elemento. */
export function idbStore(name = 'dreambook'): Store {
  const db = openDB<Schema>(name, 2, {
    upgrade(d, oldVersion) {
      if (oldVersion < 1) {
        d.createObjectStore('boards', { keyPath: 'id' })
        d.createObjectStore('items', { keyPath: 'id' }).createIndex('boardId', 'boardId')
      }
      // v2: campos opcionales de sincronización (updatedAt, deletedAt, rev); no hace falta transformar datos.
    },
  })
  // Otras pestañas abiertas se enteran de los cambios.
  const channel = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel(`${name}-changes`)
  const changed = () => channel?.postMessage('changed')

  return {
    async listBoards() {
      return (await db).getAll('boards')
    },
    async getBoard(id) {
      return (await db).get('boards', id)
    },
    async putBoard(board) {
      await (await db).put('boards', board)
      changed()
    },
    async listItems(boardId) {
      const d = await db
      return boardId === undefined ? d.getAll('items') : d.getAllFromIndex('items', 'boardId', boardId)
    },
    async putItems(items) {
      if (!items.length) return
      const tx = (await db).transaction('items', 'readwrite')
      await Promise.all([...items.map((item) => tx.store.put(item)), tx.done])
      changed()
    },
    async readBlob(item) {
      return item.blob
    },
    async sourceUrl(item) {
      if (!item.blob) return undefined
      const url = URL.createObjectURL(item.blob)
      return { url, release: () => URL.revokeObjectURL(url) }
    },
    subscribe(onChange) {
      if (!channel) return () => {}
      const listener = () => onChange()
      channel.addEventListener('message', listener)
      return () => channel.removeEventListener('message', listener)
    },
  }
}

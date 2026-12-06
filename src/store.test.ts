import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import * as db from './db'
import { idbStore } from './store/idb'
import { storeSuite } from './store/suite'

let n = 0
storeSuite('store IndexedDB', () => idbStore(`test-${n++}`))

describe('migración desde la versión 1', () => {
  it('lee los datos guardados por la versión anterior', async () => {
    const { openDB } = await import('idb')
    const old = await openDB('legacy', 1, {
      upgrade(d) {
        d.createObjectStore('boards', { keyPath: 'id' })
        d.createObjectStore('items', { keyPath: 'id' }).createIndex('boardId', 'boardId')
      },
    })
    await old.put('boards', { id: 'b', name: 'Viejo', createdAt: 1 })
    await old.put('items', { id: 'i', boardId: 'b', kind: 'image', blob: new Blob(['png'], { type: 'image/png' }), createdAt: 2 })
    old.close()
    db.setStore(idbStore('legacy'))
    expect((await db.listBoards())[0].name).toBe('Viejo')
    const [item] = await db.listItems('b')
    expect(item.blob?.type).toBe('image/png')
    expect(await (await db.readBlob(item))?.text()).toBe('png')
  })
})

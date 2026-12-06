import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import * as db from './db'
import { idbStore } from './store/idb'
import type { Store } from './store/types'

/** Suite común: cualquier Store (IndexedDB, carpeta de vault…) debe pasarla a través de la fachada. */
export function storeSuite(name: string, make: () => Store) {
  describe(name, () => {
    let store: Store
    beforeEach(() => {
      store = make()
      db.setStore(store)
    })

    it('crea, renombra y lista tableros', async () => {
      const a = await db.createBoard('Sala')
      await db.createBoard('Cocina')
      await db.renameBoard(a, 'Living')
      const boards = await db.listBoards()
      expect(boards.map((b) => b.name).sort()).toEqual(['Cocina', 'Living'])
      expect((await db.getBoard(a.id))?.updatedAt).toBeTypeOf('number')
    })

    it('agrega elementos con el primero arriba y guarda tipo y tamaño del binario', async () => {
      const b = await db.createBoard('Ideas')
      await db.addItems(b.id, [{ kind: 'text', text: 'viejo' }])
      const blob = new Blob(['hola'], { type: 'text/plain' })
      await db.addItems(b.id, [{ kind: 'color', text: '#fff' }, { kind: 'file', blob, name: 'a.txt' }])
      const items = await db.listItems(b.id)
      expect(items.map((i) => i.text ?? i.name)).toEqual(['#fff', 'a.txt', 'viejo'])
      const file = items[1]
      expect(file.mime).toBe('text/plain')
      expect(file.size).toBe(4)
      expect(await (await db.readBlob(file))?.text()).toBe('hola')
    })

    it('reordena reutilizando posiciones', async () => {
      const b = await db.createBoard('Orden')
      await db.addItems(b.id, [{ kind: 'text', text: '1' }, { kind: 'text', text: '2' }, { kind: 'text', text: '3' }])
      const [x, y, z] = await db.listItems(b.id)
      await db.reorder([z, x, y])
      expect((await db.listItems(b.id)).map((i) => i.text)).toEqual(['3', '1', '2'])
    })

    it('borrar deja una lápida sin binario y deshacer la restaura', async () => {
      const b = await db.createBoard('Borrar')
      const [item] = await db.addItems(b.id, [{ kind: 'image', blob: new Blob(['x'], { type: 'image/png' }) }])
      await db.deleteItems([item.id])
      expect(await db.listItems(b.id)).toEqual([])
      const stone = (await store.listItems(b.id)).find((i) => i.id === item.id)
      expect(stone?.deletedAt).toBeTypeOf('number')
      expect(stone?.blob).toBeUndefined()
      await db.restoreItems([item])
      const [back] = await db.listItems(b.id)
      expect(back.id).toBe(item.id)
      expect(back.deletedAt).toBeUndefined()
      expect(await (await db.readBlob(back))?.text()).toBe('x')
    })

    it('mueve entre tableros', async () => {
      const a = await db.createBoard('A')
      const c = await db.createBoard('C')
      const [item] = await db.addItems(a.id, [{ kind: 'text', text: 'viaja' }])
      await db.moveItem(item, c.id)
      expect(await db.listItems(a.id)).toEqual([])
      expect((await db.listItems(c.id))[0].text).toBe('viaja')
    })

    it('borrar un tablero oculta el tablero y sus elementos', async () => {
      const a = await db.createBoard('Se va')
      await db.addItems(a.id, [{ kind: 'text', text: 'x' }])
      await db.deleteBoard(a.id)
      expect(await db.getBoard(a.id)).toBeUndefined()
      expect(await db.listBoards()).toEqual([])
      expect(await db.listAllItems()).toEqual([])
      expect((await store.listItems(a.id)).every((i) => i.deletedAt)).toBe(true)
    })

    it('resumen de tableros con portada y cantidad', async () => {
      const a = await db.createBoard('Resumen')
      await db.addItems(a.id, ['1', '2', '3', '4', '5'].map((text) => ({ kind: 'text' as const, text })))
      const [s] = await db.boardSummaries()
      expect(s.count).toBe(5)
      expect(s.cover).toHaveLength(4)
    })
  })
}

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

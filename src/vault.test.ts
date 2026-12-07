import { describe, expect, it } from 'vitest'
import * as db from './db'
import { memoryFs } from './store/fs'
import { storeSuite } from './store/suite'
import { safeName, vaultStore } from './store/vault'

storeSuite('store de vault (en memoria)', () => vaultStore(memoryFs()))

const paths = (fs: ReturnType<typeof memoryFs>) => [...fs.files.keys()].sort()
const text = (fs: ReturnType<typeof memoryFs>, path: string) => new TextDecoder().decode(fs.files.get(path))

async function fresh() {
  const fs = memoryFs()
  const store = vaultStore(fs)
  db.setStore(store)
  return { fs, store }
}

describe('vault en carpeta', () => {
  it('guarda cada cosa en archivos legibles', async () => {
    const { fs, store } = await fresh()
    const b = await db.createBoard('Inspiración sala')
    await db.addItems(b.id, [
      { kind: 'image', blob: new Blob(['png'], { type: 'image/png' }), name: 'atardecer.png' },
      { kind: 'text', text: 'Paleta otoño\ncon terracota' },
      { kind: 'code', text: 'const a = 1\nexport function f() { return a }' },
      { kind: 'color', text: '#c9b8ff' },
    ])
    const info = await store.info()
    const files = paths(fs)
    expect(files).toContain('.dreambook/vault.json')
    expect(files).toContain('Inspiración sala/.board.json')
    expect(files).toContain('Inspiración sala/atardecer.png')
    expect(text(fs, 'Inspiración sala/Paleta otoño.md')).toBe('Paleta otoño\ncon terracota')
    expect(files).toContain('Inspiración sala/Código.ts')
    // El color vive solo en su .meta.
    expect(files.filter((f) => f.startsWith('Inspiración sala/.meta/'))).toHaveLength(4)
    expect(JSON.parse(text(fs, '.dreambook/vault.json')).id).toBe(info.id)
  })

  it('las notas no exponen archivo y las imágenes sí', async () => {
    await fresh()
    const b = await db.createBoard('Tipos')
    await db.addItems(b.id, [{ kind: 'text', text: 'hola' }, { kind: 'image', blob: new Blob(['x'], { type: 'image/gif' }) }])
    const [note, img] = await db.listItems(b.id)
    expect(note.file).toBeUndefined()
    expect(note.text).toBe('hola')
    expect(img.file).toMatch(/^Tipos\/imagen .+\.gif$/)
    expect(img.blob).toBeUndefined()
  })

  it('vuelve a abrir el vault con los mismos datos', async () => {
    const { fs } = await fresh()
    const b = await db.createBoard('Persistente')
    await db.addItems(b.id, [{ kind: 'text', text: 'nota' }, { kind: 'file', blob: new Blob(['pdf'], { type: 'application/pdf' }), name: 'plan.pdf' }])
    const before = await db.listItems(b.id)
    db.setStore(vaultStore(fs))
    const after = await db.listItems(b.id)
    expect(after).toEqual(before)
    expect(await (await db.readBlob(after.find((i) => i.kind === 'file')!))?.text()).toBe('pdf')
  })

  it('renombrar un tablero renombra su carpeta y mueve el contenido', async () => {
    const { fs } = await fresh()
    const b = await db.createBoard('Sala')
    await db.addItems(b.id, [{ kind: 'image', blob: new Blob(['x'], { type: 'image/png' }), name: 'foto.png' }])
    await db.renameBoard(b, 'Living / comedor')
    expect(paths(fs)).toContain('Living comedor/foto.png')
    expect(paths(fs).some((p) => p.startsWith('Sala/'))).toBe(false)
    const [item] = await db.listItems(b.id)
    expect(item.file).toBe('Living comedor/foto.png')
    expect(await (await db.readBlob(item))?.text()).toBe('x')
  })

  it('nombres repetidos reciben un número', async () => {
    const { fs } = await fresh()
    await db.createBoard('Ideas')
    const b = await db.createBoard('ideas')
    await db.addItems(b.id, [
      { kind: 'image', blob: new Blob(['1'], { type: 'image/png' }), name: 'a.png' },
      { kind: 'image', blob: new Blob(['2'], { type: 'image/png' }), name: 'a.png' },
    ])
    expect(paths(fs)).toContain('ideas 2/a.png')
    expect(paths(fs)).toContain('ideas 2/a 2.png')
  })

  it('borrar manda el archivo a la papelera y deshacer lo devuelve', async () => {
    const { fs } = await fresh()
    const b = await db.createBoard('Papelera')
    const [item] = await db.addItems(b.id, [{ kind: 'image', blob: new Blob(['x'], { type: 'image/png' }), name: 'x.png' }])
    await db.deleteItems([item.id])
    expect(paths(fs)).toContain('.dreambook/trash/x.png')
    expect(paths(fs)).toContain(`.dreambook/trash/.meta/${item.id}.json`)
    expect(paths(fs).some((p) => p.startsWith('Papelera/x'))).toBe(false)
    const [stored] = await db.listItems(b.id).then(() => [item])
    await db.restoreItems([stored])
    expect(paths(fs)).toContain('Papelera/x.png')
    expect(await (await db.readBlob((await db.listItems(b.id))[0]))?.text()).toBe('x')
  })

  it('borrar un tablero mueve su carpeta a la papelera', async () => {
    const { fs } = await fresh()
    const b = await db.createBoard('Adiós')
    await db.addItems(b.id, [{ kind: 'text', text: 'chau' }])
    await db.deleteBoard(b.id)
    expect(paths(fs).some((p) => p.startsWith('Adiós/'))).toBe(false)
    expect(paths(fs)).toContain(`.dreambook/trash/boards/${b.id}/.board.json`)
    expect(paths(fs)).toContain('.dreambook/trash/chau.md')
    expect(await db.listBoards()).toEqual([])
  })

  it('el orden manual de los tableros se guarda y sobrevive a reabrir', async () => {
    const { fs } = await fresh()
    await db.createBoard('A')
    await new Promise((r) => setTimeout(r, 2))
    const b = await db.createBoard('B')
    await new Promise((r) => setTimeout(r, 2))
    await db.createBoard('C')
    const names = async () => (await db.boardSummaries()).map((x) => x.name)
    expect(await names()).toEqual(['C', 'B', 'A'])
    const [sc, sb, sa] = await db.boardSummaries()
    await db.reorderBoards([sa, sc, sb])
    expect(await names()).toEqual(['A', 'C', 'B'])
    // La actividad ya no reordena un tablero que se movió a mano.
    await db.addItems(b.id, [{ kind: 'color', text: '#ffffff' }])
    expect(await names()).toEqual(['A', 'C', 'B'])
    db.setStore(vaultStore(fs))
    expect(await names()).toEqual(['A', 'C', 'B'])
  })

  it('editar una nota reescribe su archivo sin cambiarle el nombre', async () => {
    const { fs } = await fresh()
    const b = await db.createBoard('Notas')
    const [note] = await db.addItems(b.id, [{ kind: 'text', text: 'Primera idea' }])
    await db.updateItem({ ...(await db.listItems(b.id))[0], text: 'Otra cosa' })
    expect(text(fs, 'Notas/Primera idea.md')).toBe('Otra cosa')
    expect((await db.listItems(b.id))[0].id).toBe(note.id)
  })

  it('mover entre tableros mueve archivo y metadato', async () => {
    const { fs } = await fresh()
    const a = await db.createBoard('A')
    const c = await db.createBoard('C')
    const [item] = await db.addItems(a.id, [{ kind: 'audio', blob: new Blob(['mp3'], { type: 'audio/mpeg' }), name: 'tema.mp3' }])
    await db.moveItem((await db.listItems(a.id))[0], c.id)
    expect(paths(fs)).toContain('C/tema.mp3')
    expect(paths(fs)).toContain(`C/.meta/${item.id}.json`)
    expect(paths(fs).some((p) => p.startsWith('A/.meta/'))).toBe(false)
  })

  it('adopta carpetas y archivos que llegaron desde fuera', async () => {
    const fs = memoryFs()
    await fs.write('Referencias/foto.JPG', 'jpg')
    await fs.write('Referencias/idea.md', '# Idea')
    await fs.write('Referencias/script.py', 'print(1)')
    await fs.write('Referencias/.DS_Store', 'x')
    db.setStore(vaultStore(fs))
    const [board] = await db.listBoards()
    expect(board.name).toBe('Referencias')
    const items = await db.listItems(board.id)
    const byName = Object.fromEntries(items.map((i) => [i.name, i]))
    expect(Object.keys(byName).sort()).toEqual(['foto.JPG', 'idea.md', 'script.py'])
    expect(byName['foto.JPG']).toMatchObject({ kind: 'image', mime: 'image/jpeg', file: 'Referencias/foto.JPG' })
    expect(byName['idea.md']).toMatchObject({ kind: 'text', text: '# Idea' })
    expect(byName['script.py']).toMatchObject({ kind: 'code', text: 'print(1)' })
    expect(fs.files.has('Referencias/.board.json')).toBe(true)
  })

  it('un archivo borrado desde fuera deja de aparecer', async () => {
    const { fs } = await fresh()
    const b = await db.createBoard('Fuera')
    await db.addItems(b.id, [{ kind: 'image', blob: new Blob(['x'], { type: 'image/png' }), name: 'x.png' }])
    fs.files.delete('Fuera/x.png')
    db.setStore(vaultStore(fs))
    expect(await db.listItems(b.id)).toEqual([])
  })

  it('avisa de cambios externos e ignora los propios', async () => {
    const fs = memoryFs()
    let emit: (paths: string[]) => void = () => {}
    const watched = Object.assign(fs, { watch: async (cb: (p: string[]) => void) => ((emit = cb), () => {}) })
    const store = vaultStore(watched)
    db.setStore(store)
    const b = await db.createBoard('Vivo')
    let calls = 0
    store.subscribe(() => calls++)
    emit(['Vivo/.board.json'])
    await new Promise((r) => setTimeout(r, 250))
    expect(calls).toBe(0)
    await fs.write('Vivo/nueva.png', 'png')
    emit(['Vivo/nueva.png'])
    await new Promise((r) => setTimeout(r, 250))
    expect(calls).toBe(1)
    expect((await db.listItems(b.id)).map((i) => i.name)).toEqual(['nueva.png'])
  })
})

describe('nombres seguros', () => {
  it('quita caracteres inválidos en Windows y puntos iniciales', () => {
    expect(safeName('a/b:c*d?"e<f>g|h')).toBe('a b c d e f g h')
    expect(safeName('..oculto')).toBe('oculto')
    expect(safeName('CON')).toBe('CON-')
    expect(safeName('   ')).toBe('Sin título')
  })
})

describe('exportar e importar', () => {
  it('lo exportado desde un store se importa igual en otro', async () => {
    const { exportZip, importZip } = await import('./transfer')
    const origin = vaultStore(memoryFs())
    db.setStore(origin)
    const b = await db.createBoard('Viaje')
    await db.addItems(b.id, [
      { kind: 'image', blob: new Blob(['img'], { type: 'image/png' }), name: 'mapa.png' },
      { kind: 'text', text: 'Llevar abrigo' },
      { kind: 'link', text: 'https://ejemplo.com' },
    ])
    const [gone] = await db.addItems(b.id, [{ kind: 'text', text: 'borrado' }])
    await db.deleteItems([gone.id])
    const zip = await exportZip()
    expect(zip.items).toBe(3)

    const target = memoryFs()
    db.setStore(vaultStore(target))
    const result = await importZip(new Uint8Array(await zip.blob.arrayBuffer()))
    expect(result).toEqual({ boards: 1, items: 3 })
    const items = await db.listItems(b.id)
    expect(items.map((i) => i.text ?? i.name)).toEqual(['mapa.png', 'Llevar abrigo', 'https://ejemplo.com'])
    expect(await (await db.readBlob(items[0]))?.text()).toBe('img')
    expect(target.files.has('Viaje/mapa.png')).toBe(true)
    // Importar otra vez no duplica.
    await importZip(new Uint8Array(await zip.blob.arrayBuffer()))
    expect(await db.listItems(b.id)).toHaveLength(3)
  })

  it('rechaza un zip que no es de Dreambook', async () => {
    const { importZip } = await import('./transfer')
    const { zipSync } = await import('fflate')
    await expect(importZip(zipSync({ 'hola.txt': new TextEncoder().encode('x') }))).rejects.toThrow('no es una copia')
  })
})

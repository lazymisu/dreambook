import { useCallback, useEffect, useRef, useState } from 'react'
import { draftsFromClipboard, draftsFromTransfer } from './capture'
import { addItems, deleteItem, listItems } from './db'
import { draftFromBlob, draftFromText } from './detect'
import { Detail } from './Detail'
import { copyItem, ItemCard } from './ItemCard'
import { Sheet } from './Sheet'
import type { Board, Draft, Item } from './types'

interface Props {
  board: Board
  itemId?: string
  onBack: () => void
  onRename: () => void
  onDelete: () => void
}

const isEditable = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea')

export function BoardView({ board, itemId, onBack, onRename, onDelete }: Props) {
  const [items, setItems] = useState<Item[]>([])
  const [dragging, setDragging] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number }>()
  const [toast, setToast] = useState('')
  const [note, setNote] = useState('')
  const [sheet, setSheet] = useState<'add' | 'board'>()
  const openedHere = useRef(false)
  const openItem = items.find((i) => i.id === itemId)
  const overlayOpen = !!sheet || !!openItem

  const open = (item: Item) => {
    openedHere.current = true
    location.hash = `${board.id}/${item.id}`
  }
  const close = () => {
    if (openedHere.current) history.back()
    else location.replace(`#${board.id}`)
    openedHere.current = false
  }
  const fileInput = useRef<HTMLInputElement>(null)
  // Arrastrar una tarjeta dentro de la página no debe duplicarla.
  const internalDrag = useRef(false)

  const refresh = useCallback(() => listItems(board.id).then(setItems), [board.id])
  useEffect(() => void refresh(), [refresh])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 2500)
    return () => clearTimeout(t)
  }, [toast])

  const save = useCallback(
    async (drafts: Draft[]) => {
      if (!drafts.length) return setToast('No encontré nada que guardar')
      try {
        await addItems(board.id, drafts)
        await refresh()
        setToast(drafts.length === 1 ? 'Guardado' : `${drafts.length} elementos guardados`)
      } catch {
        setToast('No se pudo guardar. ¿Queda espacio en el dispositivo?')
      }
    },
    [board.id, refresh],
  )

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (overlayOpen || isEditable(e.target) || !e.clipboardData) return
      e.preventDefault()
      void save(draftsFromTransfer(e.clipboardData))
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [save, overlayOpen])

  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(undefined)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('click', close)
    window.addEventListener('scroll', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('scroll', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [menu])

  const pasteFromClipboard = async () => {
    setSheet(undefined)
    try {
      await save(await draftsFromClipboard())
    } catch {
      setToast('El navegador no permitió leer el portapapeles. Prueba con Ctrl+V')
    }
  }

  const copy = (item: Item) =>
    copyItem(item).then(
      () => setToast('Copiado'),
      () => setToast('No se pudo copiar'),
    )

  const remove = async (item: Item) => {
    if (!confirm('¿Borrar este elemento?')) return
    await deleteItem(item.id)
    close()
    await refresh()
  }

  return (
    <>
    <main
      className="board"
      onDragStart={() => (internalDrag.current = true)}
      onDragEnd={() => (internalDrag.current = false)}
      onDragOver={(e) => {
        e.preventDefault()
        if (!internalDrag.current) setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        if (internalDrag.current) return
        void save(draftsFromTransfer(e.dataTransfer))
      }}
      onContextMenu={(e) => {
        // Sobre tarjetas, enlaces y campos se respeta el menú nativo.
        if ((e.target as HTMLElement).closest('.card, input, textarea, header, .dock')) return
        e.preventDefault()
        setMenu({
          x: Math.min(e.clientX, window.innerWidth - 190),
          y: Math.min(e.clientY, window.innerHeight - 110),
        })
      }}
    >
      <header className="board-header">
        <button className="icon" aria-label="Volver a los tableros" onClick={onBack}>←</button>
        <h1>{board.name}</h1>
        <button className="icon" aria-label="Opciones del tablero" onClick={() => setSheet('board')}>⋯</button>
      </header>

      <input
        ref={fileInput}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length) void save(files.map((f) => draftFromBlob(f, f.name)))
        }}
      />

      {items.length ? (
        <div className="masonry">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} onOpen={() => open(item)} />
          ))}
        </div>
      ) : (
        <p className="empty">
          <span className="touch-only">Copia algo y toca “Pegar”, o toca + para escribir o subir un archivo.</span>
          <span className="mouse-only">Pega con Ctrl+V, arrastra archivos aquí o haz clic derecho.</span>
        </p>
      )}

      <div className="dock">
        <button className="primary" onClick={pasteFromClipboard}>Pegar</button>
        <button aria-label="Añadir" onClick={() => setSheet('add')}>+</button>
      </div>

      {menu && (
        <div className="menu" style={{ left: menu.x, top: menu.y }}>
          <button onClick={pasteFromClipboard}>Pegar</button>
          <button onClick={() => fileInput.current?.click()}>Subir archivo</button>
        </div>
      )}
      {dragging && <div className="dropzone">Suelta para guardar</div>}
      {toast && !openItem && <div className="toast" role="status">{toast}</div>}
    </main>

    <Sheet open={sheet === 'add'} onClose={() => setSheet(undefined)} title="Añadir">
      <form
        className="sheet-form"
        onSubmit={(e) => {
          e.preventDefault()
          const draft = draftFromText(note)
          if (!draft) return
          setSheet(undefined)
          void save([draft]).then(() => setNote(''))
        }}
      >
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Idea, color o enlace…" />
        <button type="submit" className="primary" disabled={!note.trim()}>Guardar</button>
      </form>
      <button
        className="row"
        onClick={() => {
          fileInput.current?.click()
          setSheet(undefined)
        }}
      >
        Subir archivo
      </button>
    </Sheet>

    <Sheet open={sheet === 'board'} onClose={() => setSheet(undefined)} title={board.name}>
      <button className="row" onClick={() => { setSheet(undefined); onRename() }}>Renombrar</button>
      <button className="row" onClick={() => { setSheet(undefined); onDelete() }}>Eliminar tablero</button>
    </Sheet>

    <Detail item={openItem} onClose={close} onCopy={copy} onDelete={remove} toast={toast} />
    </>
  )
}

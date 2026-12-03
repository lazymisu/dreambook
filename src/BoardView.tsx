import { useCallback, useEffect, useRef, useState } from 'react'
import { draftsFromClipboard, draftsFromTransfer } from './capture'
import { addItems, deleteItem, listItems } from './db'
import { draftFromBlob, draftFromText } from './detect'
import { copyItem, ItemCard } from './ItemCard'
import type { Board, Draft, Item } from './types'

interface Props {
  board: Board
  onBack: () => void
  onRename: () => void
  onDelete: () => void
}

const isEditable = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea')

export function BoardView({ board, onBack, onRename, onDelete }: Props) {
  const [items, setItems] = useState<Item[]>([])
  const [dragging, setDragging] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number }>()
  const [toast, setToast] = useState('')
  const [note, setNote] = useState('')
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
      if (isEditable(e.target) || !e.clipboardData) return
      e.preventDefault()
      void save(draftsFromTransfer(e.clipboardData))
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [save])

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
    await refresh()
  }

  return (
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
        if ((e.target as HTMLElement).closest('.card, input, textarea, header, form')) return
        e.preventDefault()
        setMenu({
          x: Math.min(e.clientX, window.innerWidth - 190),
          y: Math.min(e.clientY, window.innerHeight - 110),
        })
      }}
    >
      <header>
        <button onClick={onBack}>← Tableros</button>
        <h1>{board.name}</h1>
        <button onClick={onRename}>Renombrar</button>
        <button onClick={onDelete}>Eliminar</button>
      </header>

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault()
          const draft = draftFromText(note)
          if (draft) void save([draft]).then(() => setNote(''))
        }}
      >
        <textarea
          rows={1}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Idea, color o enlace…"
        />
        <button type="submit" disabled={!note.trim()}>Añadir</button>
        <button type="button" className="primary" onClick={pasteFromClipboard}>Pegar</button>
        <button type="button" onClick={() => fileInput.current?.click()}>Subir archivo</button>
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
      </form>

      {items.length ? (
        <div className="masonry">
          {items.map((item) => (
            <ItemCard key={item.id} item={item} onCopy={() => copy(item)} onDelete={() => remove(item)} />
          ))}
        </div>
      ) : (
        <p className="empty">Pega con Ctrl+V, arrastra archivos aquí o haz clic derecho.</p>
      )}

      {menu && (
        <div className="menu" style={{ left: menu.x, top: menu.y }}>
          <button onClick={pasteFromClipboard}>Pegar</button>
          <button onClick={() => fileInput.current?.click()}>Subir archivo</button>
        </div>
      )}
      {dragging && <div className="dropzone">Suelta para guardar</div>}
      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  )
}

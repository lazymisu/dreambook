import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AddSheet } from './AddSheet'
import { copyItem, shareItem } from './actions'
import { draftsFromClipboard, draftsFromTransfer } from './capture'
import { addItems, deleteBoard, deleteItems, getBoard, listBoards, listItems, moveItem, renameBoard, restoreItems } from './db'
import { draftFromBlob } from './detect'
import { Detail } from './Detail'
import { IconBack, IconClipboard, IconMore, IconMove, IconPencil, IconPlus, IconTrash } from './icons'
import { ItemCard } from './ItemCard'
import { KIND, KIND_ORDER, plural } from './kinds'
import { fieldBox, primaryButton, Sheet, sheetRow } from './Sheet'
import { Toast, useToast } from './Toast'
import type { Board, Draft, Item, ItemKind } from './types'
import { useColumns } from './useColumns'

type Panel = 'add' | 'options' | 'rename' | 'delete' | 'move'

const isEditable = (t: EventTarget | null) => t instanceof HTMLElement && !!t.closest('input, textarea')

export function BoardView({ boardId, itemId }: { boardId: string; itemId?: string }) {
  const [board, setBoard] = useState<Board>()
  const [items, setItems] = useState<Item[]>()
  const [filter, setFilter] = useState<ItemKind | 'all'>('all')
  const [panel, setPanel] = useState<Panel>()
  const [fresh, setFresh] = useState<Set<string>>(() => new Set())
  const [entered, setEntered] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number }>()
  const [others, setOthers] = useState<Board[]>([])
  const [moving, setMoving] = useState<Item>()
  const [name, setName] = useState('')
  const { toast, show, hide } = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const internalDrag = useRef(false)
  const openedHere = useRef(false)
  const cols = useColumns()

  const refresh = useCallback(() => listItems(boardId).then(setItems), [boardId])
  useEffect(() => {
    getBoard(boardId).then((b) => (b ? setBoard(b) : (location.hash = '')))
    void refresh()
  }, [boardId, refresh])

  // La entrada escalonada solo ocurre la primera vez que se pintan las tarjetas.
  useEffect(() => {
    if (!items || entered) return
    const raf = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(raf)
  }, [items, entered])

  const kinds = useMemo(() => KIND_ORDER.filter((k) => items?.some((i) => i.kind === k)), [items])
  const visible = useMemo(() => (items ?? []).filter((i) => filter === 'all' || i.kind === filter), [items, filter])
  useEffect(() => {
    if (filter !== 'all' && items && !kinds.includes(filter)) setFilter('all')
  }, [kinds, filter, items])

  const openItem = items?.find((i) => i.id === itemId)
  useEffect(() => {
    if (panel) hide()
  }, [panel, hide])
  const overlay = !!panel || !!openItem

  const save = useCallback(
    async (drafts: Draft[]) => {
      setPanel(undefined)
      if (!drafts.length) return show({ text: 'No encontré nada que guardar' })
      try {
        const added = await addItems(boardId, drafts)
        await refresh()
        setFilter('all')
        setFresh(new Set(added.map((i) => i.id)))
        window.setTimeout(() => setFresh(new Set()), 2200)
        const first = added[0]
        show({
          text: added.length === 1 ? KIND[first.kind].saved : `${added.length} elementos guardados`,
          swatch: first.kind === 'color' ? first.text : undefined,
          action: {
            label: 'Deshacer',
            run: () => void deleteItems(added.map((i) => i.id)).then(refresh),
          },
        })
      } catch {
        show({ text: 'No se pudo guardar. ¿Queda espacio en el dispositivo?' })
      }
    },
    [boardId, refresh, show],
  )

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (overlay || isEditable(e.target) || !e.clipboardData) return
      e.preventDefault()
      void save(draftsFromTransfer(e.clipboardData))
    }
    addEventListener('paste', onPaste)
    return () => removeEventListener('paste', onPaste)
  }, [save, overlay])

  useEffect(() => {
    if (!menu) return
    const close = () => setMenu(undefined)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    addEventListener('click', close)
    addEventListener('scroll', close)
    addEventListener('keydown', onKey)
    return () => {
      removeEventListener('click', close)
      removeEventListener('scroll', close)
      removeEventListener('keydown', onKey)
    }
  }, [menu])

  const pasteFromClipboard = async () => {
    setPanel(undefined)
    try {
      await save(await draftsFromClipboard())
    } catch {
      show({ text: 'El navegador no permitió leer el portapapeles' })
    }
  }

  const open = (item: Item) => {
    openedHere.current = true
    location.hash = `${boardId}/${item.id}`
  }
  const close = () => {
    if (openedHere.current) history.back()
    else location.replace(`#${boardId}`)
    openedHere.current = false
  }

  const remove = async (item: Item) => {
    await deleteItems([item.id])
    if (item.id === itemId) close()
    await refresh()
    show({
      text: 'Elemento borrado',
      swatch: item.kind === 'color' ? item.text : undefined,
      action: { label: 'Deshacer', run: () => void restoreItems([item]).then(refresh) },
    })
  }

  const startMove = async (item: Item) => {
    setMoving(item)
    setOthers((await listBoards()).filter((b) => b.id !== boardId))
    setPanel('move')
  }
  const finishMove = async (target: Board) => {
    const item = moving!
    setPanel(undefined)
    await moveItem(item, target.id)
    if (item.id === itemId) close()
    await refresh()
    show({ text: `Movido a ${target.name}`, action: { label: 'Deshacer', run: () => void moveItem(item, boardId).then(refresh) } })
  }

  const pickFiles = (input: HTMLInputElement | null) => {
    setPanel(undefined)
    input?.click()
  }
  const onFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length) void save(files.map((f) => draftFromBlob(f, f.name)))
  }

  const columns = Array.from({ length: cols }, (_, c) => visible.filter((_, i) => i % cols === c))
  const count = items?.length ?? 0

  return (
    <>
      <main
        className="min-h-dvh pb-[calc(140px+env(safe-area-inset-bottom))]"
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
          if (!internalDrag.current) void save(draftsFromTransfer(e.dataTransfer))
        }}
        onContextMenu={(e) => {
          if ((e.target as HTMLElement).closest('article, input, textarea, header, nav')) return
          e.preventDefault()
          setMenu({ x: Math.min(e.clientX, innerWidth - 220), y: Math.min(e.clientY, innerHeight - 120) })
        }}
      >
        <header className="glass sticky top-0 z-20 rounded-none border-x-0 border-t-0 px-3.5 pb-3 pt-[max(14px,env(safe-area-inset-top))] shadow-none">
          <div className="mx-auto flex max-w-6xl items-center gap-2.5">
            <a href="#" aria-label="Volver a los tableros" className="press grid size-11 flex-none place-items-center rounded-full bg-soft text-fg">
              <IconBack size={18} />
            </a>
            <div className="min-w-0 flex-1">
              <h1 className="m-0 truncate text-[19px] font-semibold tracking-[-0.02em]">{board?.name ?? ''}</h1>
              <div className="text-xs text-muted">{plural(count, 'referencia', 'referencias')}</div>
            </div>
            <button aria-label="Opciones del tablero" className="press grid size-11 flex-none place-items-center rounded-full border-0 bg-soft p-0" onClick={() => setPanel('options')}>
              <IconMore size={18} />
            </button>
          </div>
          {kinds.length > 1 && (
            <nav aria-label="Filtrar por tipo" className="no-scrollbar -mx-3.5 mt-3 flex gap-1.5 overflow-x-auto px-3.5">
              <div className="mx-auto flex w-full max-w-6xl gap-1.5">
                {(['all', ...kinds] as const).map((k) => (
                  <button
                    key={k}
                    aria-pressed={filter === k}
                    onClick={() => setFilter(k)}
                    className={`press relative flex-none rounded-full border-0 px-3.5 py-2 text-[13px] ${filter === k ? 'font-semibold text-bg' : 'bg-soft text-fg'}`}
                  >
                    {filter === k && <motion.span layoutId="chip" className="absolute inset-0 rounded-full bg-fg" transition={{ type: 'spring', duration: 0.35, bounce: 0.15 }} />}
                    <span className="relative">{k === 'all' ? 'Todo' : KIND[k].many}</span>
                  </button>
                ))}
              </div>
            </nav>
          )}
        </header>

        {items && count === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.23, 1, 0.32, 1] }}
            className="mx-auto flex max-w-sm flex-col items-center px-8 pt-[18vh] text-center"
          >
            <div className="grid size-16 place-items-center rounded-3xl bg-accent/15 text-accent">
              <IconClipboard size={26} />
            </div>
            <h2 className="mb-0 mt-6 text-[26px] font-semibold leading-tight tracking-[-0.03em]">Pega tu primera referencia</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">
              <span className="touch-only">Copia una imagen, un color o un enlace y toca “Pegar”. Con + puedes escribir o subir archivos.</span>
              <span className="mouse-only">Pega con Ctrl+V, arrastra archivos aquí o haz clic derecho. Imágenes, colores, código, enlaces, sonidos: todo vale.</span>
            </p>
          </motion.div>
        )}

        <div className="mx-auto flex max-w-6xl gap-2.5 px-3.5 pt-3">
          {columns.map((col, c) => (
            <div key={c} className="flex min-w-0 flex-1 flex-col gap-2.5">
              <AnimatePresence mode="popLayout">
                {col.map((item) => (
                  <ItemCard key={item.id} item={item} index={visible.indexOf(item)} entered={entered} fresh={fresh.has(item.id)} onOpen={() => open(item)} />
                ))}
              </AnimatePresence>
            </div>
          ))}
        </div>

        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-40 bg-gradient-to-t from-bg/90 to-transparent" aria-hidden />
        <motion.div
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', duration: 0.6, bounce: 0.2, delay: 0.15 }}
          className="glass fixed bottom-[calc(22px+env(safe-area-inset-bottom))] left-1/2 z-30 -ml-[100px] flex w-[200px] gap-1.5 rounded-full p-1.5"
        >
          <button className="press flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full border-0 bg-accent text-base font-semibold text-on-accent" onClick={pasteFromClipboard}>
            <IconClipboard size={18} />
            Pegar
          </button>
          <button aria-label="Añadir" className="press grid size-[52px] flex-none place-items-center rounded-full border-0 bg-soft p-0" onClick={() => setPanel('add')}>
            <IconPlus />
          </button>
        </motion.div>

        <input ref={fileInput} type="file" multiple hidden onChange={onFiles} />
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={onFiles} />

        <AnimatePresence>
          {menu && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}
              style={{ left: menu.x, top: menu.y, transformOrigin: 'top left' }}
              className="glass fixed z-40 flex w-52 flex-col rounded-2xl p-1.5"
            >
              <button className="rounded-xl border-0 bg-transparent px-3 py-2.5 text-left text-sm hover:bg-soft" onClick={pasteFromClipboard}>Pegar</button>
              <button className="rounded-xl border-0 bg-transparent px-3 py-2.5 text-left text-sm hover:bg-soft" onClick={() => setPanel('add')}>Escribir…</button>
              <button className="rounded-xl border-0 bg-transparent px-3 py-2.5 text-left text-sm hover:bg-soft" onClick={() => pickFiles(fileInput.current)}>Subir archivo</button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {dragging && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="pointer-events-none fixed inset-3 z-40 grid place-items-center rounded-[28px] border-2 border-dashed border-accent bg-bg/70 text-xl font-semibold backdrop-blur-md"
            >
              Suelta para guardar
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <AddSheet
        open={panel === 'add'}
        onClose={() => setPanel(undefined)}
        boardName={board?.name ?? ''}
        onSave={(d) => void save([d])}
        onPaste={pasteFromClipboard}
        onUpload={() => pickFiles(fileInput.current)}
        onCamera={() => pickFiles(cameraInput.current)}
      />

      <Sheet open={panel === 'options'} onClose={() => setPanel(undefined)} title={board?.name ?? ''}>
        <div className="flex flex-col gap-2">
          <button
            className={sheetRow}
            onClick={() => {
              setName(board?.name ?? '')
              setPanel('rename')
            }}
          >
            <IconPencil /> Renombrar
          </button>
          <button className={`${sheetRow} text-[#ff6b6b]`} onClick={() => setPanel('delete')}>
            <IconTrash /> Eliminar tablero
          </button>
        </div>
      </Sheet>

      <Sheet open={panel === 'rename'} onClose={() => setPanel(undefined)} title="Renombrar">
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!board || !name.trim()) return
            await renameBoard(board, name.trim())
            setBoard({ ...board, name: name.trim() })
            setPanel(undefined)
          }}
        >
          <label htmlFor="board-name" className="sr-only">Nombre del tablero</label>
          <input id="board-name" className={fieldBox} value={name} onChange={(e) => setName(e.target.value)} enterKeyHint="done" autoComplete="off" />
          <button className={primaryButton} disabled={!name.trim()}>Guardar</button>
        </form>
      </Sheet>

      <Sheet open={panel === 'delete'} onClose={() => setPanel(undefined)} title="¿Eliminar tablero?">
        <p className="mb-5 mt-0 text-[15px] leading-relaxed text-muted">
          Se borrarán “{board?.name}” y sus {plural(count, 'referencia', 'referencias')}. No se puede deshacer.
        </p>
        <button
          className="press h-14 w-full rounded-2xl border-0 bg-[#e5484d] text-[17px] font-semibold text-white"
          onClick={async () => {
            await deleteBoard(boardId)
            setPanel(undefined)
            location.hash = ''
          }}
        >
          Eliminar
        </button>
        <button className="press mt-2 h-14 w-full rounded-2xl border-0 bg-soft text-[17px] font-medium" onClick={() => setPanel(undefined)}>Cancelar</button>
      </Sheet>

      <Sheet open={panel === 'move'} onClose={() => setPanel(undefined)} title="Mover a…">
        {others.length ? (
          <div className="flex flex-col gap-2">
            {others.map((b) => (
              <button key={b.id} className={sheetRow} onClick={() => void finishMove(b)}>
                <IconMove /> <span className="min-w-0 truncate">{b.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-0 text-[15px] text-muted">No tienes otros tableros todavía.</p>
        )}
      </Sheet>

      <AnimatePresence>
        {openItem && (
          <Detail
            key="detail"
            item={openItem}
            items={visible.some((i) => i.id === openItem.id) ? visible : (items ?? [])}
            boardName={board?.name ?? ''}
            blocked={!!panel}
            onClose={close}
            onNavigate={(i) => location.replace(`#${boardId}/${i.id}`)}
            onCopy={(i) =>
              copyItem(i).then(
                () => show({ text: 'Copiado' }),
                () => show({ text: 'No se pudo copiar' }),
              )
            }
            onShare={(i) => shareItem(i).catch((e: Error) => e.name !== 'AbortError' && show({ text: 'No se pudo compartir' }))}
            onDelete={(i) => void remove(i)}
            onMove={(i) => void startMove(i)}
            onSaveColor={(c) => void save([{ kind: 'color', text: c }])}
          />
        )}
      </AnimatePresence>

      <Toast toast={toast} onHide={hide} top={!!openItem} />
    </>
  )
}

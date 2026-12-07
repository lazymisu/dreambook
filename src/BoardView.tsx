import { animate, AnimatePresence, motion, useMotionValue } from 'motion/react'
import { track } from './analytics'
import { t } from './i18n'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { canCopy, canShare, copyItem, shareItem } from './actions'
import { draftsFromClipboard, draftsFromTransfer } from './capture'
import { addItems, deleteBoard, deleteItems, getBoard, listBoards, listItems, moveItem, renameBoard, reorder, restoreItems, subscribe, updateItem } from './db'
import { draftFromBlob, draftFromText } from './detect'
import { BoardHeader } from './BoardHeader'
import { Camera, canUseWebcam } from './Camera'
import { Detail } from './Detail'
import { IconClipboard, IconCopy, IconExpand, IconMove, IconPencil, IconPlus, IconShare, IconTrash } from './icons'
import { Halo, haloLayout, type HaloAction, type HaloState } from './Halo'
import { ItemCard } from './ItemCard'
import { hasContent } from './media'
import { fetchPreview } from './linkPreview'
import { kindName, KIND_ORDER } from './kinds'
import { fieldBox, primaryButton, Sheet, sheetRow } from './Sheet'
import { Spotlight, type SpotlightHandle } from './Spotlight'
import { isMac } from './platform'
import { Toast, useToast } from './Toast'
import type { Board, Draft, Item, ItemKind } from './types'
import { useColumns } from './useColumns'

type SaveSource = 'pegar' | 'subir' | 'soltar' | 'spotlight' | 'camara' | 'color'

type Panel = 'options' | 'rename' | 'delete' | 'move' | 'edit'

interface Press {
  id: string
  el: HTMLElement
  x0: number
  y0: number
  x: number
  y: number
  grabX: number
  grabY: number
  timer: number
  active: boolean
  dragging: boolean
  over?: string
  movedAt: number
  mode?: 'select' | 'drag'
  armTimer?: number
}

/** Lleva `a` al lugar de `b` y corre el resto, como al ordenar apps en el iPhone. */
const moveTo = (ids: string[], a: string, b: string) => {
  const from = ids.indexOf(a)
  const to = ids.indexOf(b)
  if (from < 0 || to < 0 || from === to) return ids
  const out = [...ids]
  out.splice(from, 1)
  out.splice(to, 0, a)
  return out
}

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
  const [editing, setEditing] = useState<Item>()
  const [editText, setEditText] = useState('')
  const [menuFor, setMenuFor] = useState<HaloState>()
  const [hot, setHot] = useState<string>()
  const [fan, setFan] = useState(false)
  const spotlight = useRef<SpotlightHandle>(null)
  const [armed, setArmed] = useState<string>()
  const menuRef = useRef<HaloState>(undefined)
  const hotRef = useRef<string>(undefined)
  menuRef.current = menuFor
  hotRef.current = hot
  const [dragId, setDragId] = useState<string>()
  const [order, setOrder] = useState<string[]>()
  const press = useRef<Press>(undefined)
  const suppressClick = useRef(false)
  const dragX = useMotionValue(0)
  const dragY = useMotionValue(0)
  const previewing = useRef(new Set<string>())
  const { toast, show, hide } = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)
  const [camera, setCamera] = useState(false)
  const internalDrag = useRef(false)
  const openedHere = useRef(false)
  const cols = useColumns()

  const refresh = useCallback(() => listItems(boardId).then(setItems), [boardId])
  useEffect(() => {
    getBoard(boardId).then((b) => (b ? setBoard(b) : (location.hash = '')))
    void refresh()
    // Cambios hechos fuera de esta vista (otra pestaña, watcher o sincronización).
    return subscribe(() => {
      getBoard(boardId).then((b) => (b ? setBoard(b) : (location.hash = '')))
      void refresh()
    })
  }, [boardId, refresh])

  // Vista previa de enlaces: se pide una vez y se guarda con el elemento.
  useEffect(() => {
    const pending = (items ?? []).filter((i) => i.kind === 'link' && i.preview === undefined && !previewing.current.has(i.id))
    if (!pending.length || !navigator.onLine) return
    pending.forEach((i) => previewing.current.add(i.id))
    void (async () => {
      for (const item of pending) {
        try {
          await updateItem({ ...item, preview: await fetchPreview(item.text!) })
        } catch {
          // Sin red: se reintentará la próxima vez que se abra el tablero.
        }
      }
      await refresh()
    })()
  }, [items, refresh])

  // La entrada escalonada solo ocurre la primera vez que se pintan las tarjetas.
  useEffect(() => {
    if (!items || entered) return
    const raf = requestAnimationFrame(() => setEntered(true))
    return () => cancelAnimationFrame(raf)
  }, [items, entered])

  const kinds = useMemo(() => KIND_ORDER.filter((k) => items?.some((i) => i.kind === k)), [items])
  const filtered = useMemo(() => (items ?? []).filter((i) => filter === 'all' || i.kind === filter), [items, filter])
  // Durante un arrastre se muestra el orden provisional.
  const visible = useMemo(() => {
    if (!order) return filtered
    const byId = new Map(filtered.map((i) => [i.id, i]))
    return order.map((id) => byId.get(id)).filter((i): i is Item => !!i)
  }, [filtered, order])
  useEffect(() => {
    if (filter !== 'all' && items && !kinds.includes(filter)) setFilter('all')
  }, [kinds, filter, items])

  const openItem = items?.find((i) => i.id === itemId)
  useEffect(() => {
    if (panel || menuFor || fan) hide()
  }, [panel, menuFor, fan, hide])
  const overlay = !!panel || !!openItem || !!menuFor || fan || camera
  // ⌘K / Ctrl+K abre el Spotlight en escritorio.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !panel && !openItem) {
        e.preventDefault()
        setMenuFor(undefined)
        setFan(true)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    if (!menuFor && !fan) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenuFor(undefined)
      setFan(false)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [menuFor, fan])

  const save = useCallback(
    async (drafts: Draft[], source: SaveSource) => {
      setPanel(undefined)
      if (!drafts.length) return show({ text: t('board.nothingToSave') })
      try {
        const added = await addItems(boardId, drafts)
        // Un evento por tipo: cuántos y de dónde vinieron, nunca qué.
        const kinds = new Map<string, number>()
        for (const i of added) kinds.set(i.kind, (kinds.get(i.kind) ?? 0) + 1)
        kinds.forEach((count, kind) => track('elemento_guardado', { kind, source, count }))
        await refresh()
        setFilter('all')
        setFresh(new Set(added.map((i) => i.id)))
        window.setTimeout(() => setFresh(new Set()), 2200)
        const first = added[0]
        show({
          text: added.length === 1 ? kindName(first.kind, 'saved') : t('board.savedMany', { count: added.length }),
          swatch: first.kind === 'color' ? first.text : undefined,
          action: {
            label: t('common.undo'),
            run: () => void deleteItems(added.map((i) => i.id)).then(refresh),
          },
        })
      } catch {
        show({ text: t('board.saveFailed') })
      }
    },
    [boardId, refresh, show],
  )

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (overlay || isEditable(e.target) || !e.clipboardData) return
      e.preventDefault()
      void save(draftsFromTransfer(e.clipboardData), 'pegar')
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
      await save(await draftsFromClipboard(), 'pegar')
    } catch {
      show({ text: t('board.clipboardDenied') })
    }
  }

  const open = (item: Item) => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    setMenuFor(undefined)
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
      text: t('board.deleted'),
      swatch: item.kind === 'color' ? item.text : undefined,
      action: { label: t('common.undo'), run: () => void restoreItems([item]).then(refresh) },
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
    show({ text: t('board.movedTo', { name: target.name }), action: { label: t('common.undo'), run: () => void moveItem(item, boardId).then(refresh) } })
  }

  // Mantener presionado: menú flotante. Mantener y arrastrar: reordenar intercambiando lugares.
  const followPointer = useCallback(() => {
    const p = press.current
    if (!p?.dragging) return
    // El <article> no lleva la traslación del arrastre: su caja es el punto de partida real.
    const base = document.querySelector(`[data-card="${p.id}"]`)?.getBoundingClientRect()
    if (!base) return
    dragX.set(p.x - p.grabX - base.left)
    dragY.set(p.y - p.grabY - base.top)
  }, [dragX, dragY])
  useLayoutEffect(followPointer, [order, followPointer])

  const endPress = useCallback(async () => {
    const p = press.current
    press.current = undefined
    if (!p) return
    window.clearTimeout(p.timer)
    window.clearTimeout(p.armTimer)
    setArmed(undefined)
    if (p.mode === 'select') {
      const action = menuRef.current?.actions.find((a) => a.key === hotRef.current)
      setHot(undefined)
      if (action) {
        setMenuFor(undefined)
        suppressClick.current = false
        action.run()
      }
      return
    }
    if (!p.dragging) return
    const final = visible
    await Promise.all([
      animate(dragX, 0, { type: 'spring', duration: 0.3, bounce: 0.15 }),
      animate(dragY, 0, { type: 'spring', duration: 0.3, bounce: 0.15 }),
    ])
    setDragId(undefined)
    if (order && order.join() !== filtered.map((i) => i.id).join()) await reorder(final)
    await refresh()
    setOrder(undefined)
  }, [visible, order, filtered, dragX, dragY, refresh])

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = press.current
      if (!p) return
      p.x = e.clientX
      p.y = e.clientY
      const dist = Math.hypot(p.x - p.x0, p.y - p.y0)
      if (!p.active) {
        if (dist > 8) {
          window.clearTimeout(p.timer)
          press.current = undefined
        }
        return
      }
      // Moverse con el halo abierto elige una acción; seguir quieto un momento más habilita el arrastre.
      if (!p.mode) {
        if (dist < 12) return
        window.clearTimeout(p.armTimer)
        p.mode = 'select'
      }
      if (p.mode === 'drag' && !p.dragging) {
        if (dist < 6) return
        p.dragging = true
        setArmed(undefined)
        setDragId(p.id)
        setOrder(filtered.map((i) => i.id))
      }
      if (p.mode === 'select') {
        const m = menuRef.current
        let best: string | undefined
        let bestD = 46
        m?.points.forEach((pt, i) => {
          const d = Math.hypot(pt.x - p.x, pt.y - p.y)
          if (d < bestD) {
            bestD = d
            best = m.actions[i].key
          }
        })
        if (best !== hotRef.current) {
          if (best) navigator.vibrate?.(5)
          setHot(best)
        }
        return
      }
      followPointer()
      // Solo cuenta el centro de la otra tarjeta y como mucho un cambio cada 160 ms, para que no tiemble.
      const el = document
        .elementsFromPoint(p.x, p.y)
        .map((n) => n.closest<HTMLElement>('[data-card]'))
        .find((n) => n && n.dataset.card !== p.id)
      const r = el?.getBoundingClientRect()
      const centered = r && Math.abs(p.x - (r.left + r.width / 2)) < r.width * 0.35 && Math.abs(p.y - (r.top + r.height / 2)) < r.height * 0.35
      const target = centered ? el!.dataset.card : undefined
      if (target && target !== p.over && performance.now() - p.movedAt > 160) {
        p.movedAt = performance.now()
        setOrder((o) => (o ? moveTo(o, p.id, target) : o))
      }
      p.over = target ?? (el ? p.over : undefined)
    }
    const up = () => void endPress()
    // Mientras hay una tarjeta levantada, el dedo no debe desplazar la página.
    const block = (e: TouchEvent) => press.current?.active && e.cancelable && e.preventDefault()
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    addEventListener('touchmove', block, { passive: false })
    return () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      removeEventListener('touchmove', block)
    }
  }, [filtered, followPointer, endPress])

  const actionsFor = (item: Item): HaloAction[] => [
    { key: 'open', label: t('common.open'), icon: <IconExpand />, run: () => open(item) },
    ...(canCopy(item) ? [{ key: 'copy', label: t('common.copy'), icon: <IconCopy />, run: () => void copyItem(item).then(() => show({ text: t('common.copied') }), () => show({ text: t('common.copyFailed') })) }] : []),
    ...(canShare ? [{ key: 'share', label: t('common.share'), icon: <IconShare />, run: () => void shareItem(item).catch(() => {}) }] : []),
    ...(!hasContent(item) ? [{ key: 'edit', label: t('common.edit'), icon: <IconPencil />, run: () => startEdit(item) }] : []),
    { key: 'move', label: t('common.moveToBoard'), icon: <IconMove />, run: () => void startMove(item) },
    { key: 'delete', label: t('common.remove'), icon: <IconTrash />, run: () => void remove(item), danger: true },
  ]
  const showMenu = (item: Item, el: HTMLElement) => {
    suppressClick.current = true
    const rect = el.getBoundingClientRect()
    const actions = actionsFor(item)
    const state = { itemId: item.id, rect, actions, ...haloLayout(rect, actions.length) }
    menuRef.current = state
    setMenuFor(state)
  }

  const openSpotlight = () => {
    spotlight.current?.focus()
    setFan(true)
  }
  const pressStart = (item: Item) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || overlay) return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    press.current = {
      id: item.id, el, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY,
      grabX: e.clientX - r.left, grabY: e.clientY - r.top, active: false, dragging: false, movedAt: 0,
      timer: window.setTimeout(() => {
        const p = press.current
        if (!p || p.id !== item.id) return
        p.active = true
        navigator.vibrate?.(8)
        showMenu(item, el)
        p.armTimer = window.setTimeout(() => {
          const q = press.current
          if (!q || q.id !== item.id || q.mode) return
          q.mode = 'drag'
          setMenuFor(undefined)
          setHot(undefined)
          setArmed(item.id)
          navigator.vibrate?.(14)
        }, 480)
      }, 380),
    }
  }

  const startEdit = (item: Item) => {
    setEditing(item)
    setEditText(item.text ?? '')
    setPanel('edit')
  }
  const saveEdit = async () => {
    const item = editing
    const draft = draftFromText(editText)
    if (!item || !draft) return
    setPanel(undefined)
    await updateItem({ ...item, kind: draft.kind, text: draft.text, preview: draft.text === item.text ? item.preview : undefined })
    await refresh()
    show({ text: t('board.changesSaved') })
  }

  const pickFiles = (input: HTMLInputElement | null) => {
    setPanel(undefined)
    input?.click()
  }
  const onFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (files.length) void save(files.map((f) => draftFromBlob(f, f.name)), 'subir')
  }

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
          if (!internalDrag.current) void save(draftsFromTransfer(e.dataTransfer), 'soltar')
        }}
        onContextMenu={(e) => {
          if ((e.target as HTMLElement).closest('article, input, textarea, header, nav, a, button')) return
          e.preventDefault()
          setMenu({ x: Math.min(e.clientX, innerWidth - 220), y: Math.min(e.clientY, innerHeight - 120) })
        }}
      >
        <BoardHeader name={board?.name ?? ''} items={items ?? []} filter={filter} onFilter={setFilter} onOptions={() => setPanel('options')} />

        {items && count === 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
            // `relative`: sin posición, el fondo de la portada (absoluto, más alto que el encabezado) se pintaba encima del ícono.
            className="relative mx-auto flex max-w-sm flex-col items-center px-8 pt-[8vh] text-center"
          >
            <div className="grid size-16 place-items-center rounded-3xl bg-accent/15 text-accent">
              <IconClipboard size={26} />
            </div>
            <h2 className="mb-0 mt-6 text-[26px] font-semibold leading-tight tracking-[-0.03em]">{t('board.emptyTitle')}</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">
              <span className="touch-only">{t('board.emptyTouch')}</span>
              <span className="mouse-only">{t('board.emptyMouse', { paste: isMac() ? '⌘V' : 'Ctrl+V' })}</span>
            </p>
          </motion.div>
        )}

        <Masonry items={visible} cols={cols}>
          {(item, style, ref) => (
            <ItemCard
              key={item.id}
              item={item}
              index={visible.indexOf(item)}
              entered={entered}
              fresh={fresh.has(item.id)}
              lifted={dragId === item.id || armed === item.id || menuFor?.itemId === item.id}
              drag={dragId === item.id ? { x: dragX, y: dragY } : undefined}
              onOpen={() => open(item)}
              onPressStart={pressStart(item)}
              onMenu={(el) => showMenu(item, el)}
              cardRef={ref}
              style={style}
            />
          )}
        </Masonry>

        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-40 bg-gradient-to-t from-bg/90 to-transparent" aria-hidden />
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: dragId || fan ? 120 : 0, opacity: dragId || fan ? 0 : 1 }}
          transition={{ type: 'spring', duration: 0.4, bounce: 0.2 }}
          className={`pointer-events-none fixed inset-x-0 bottom-[calc(22px+env(safe-area-inset-bottom))] flex justify-center ${fan ? 'z-[46]' : 'z-30'}`}
        >
          <div className="pointer-events-auto relative">
            <div className="pointer-events-none absolute inset-x-6 -bottom-2 top-3 rounded-full bg-accent/45 blur-2xl" aria-hidden />
            <motion.div layout transition={{ type: 'spring', duration: 0.32, bounce: 0.15 }} className="glass relative flex gap-1.5 rounded-full p-1.5">
              <AnimatePresence initial={false} mode="popLayout">
                {!fan && (
                  <motion.button
                    key="paste"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.1 } }}
                    className="press flex h-[52px] w-[142px] items-center justify-center gap-2 rounded-full border-0 bg-fg text-base font-semibold text-bg shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)]"
                    onClick={pasteFromClipboard}
                  >
                    <IconClipboard size={18} />
                    {t('common.paste')}
                  </motion.button>
                )}
              </AnimatePresence>
              <motion.button
                layout="position"
                aria-label={t('common.add')}
                aria-expanded={fan}
                className="press grid size-[52px] flex-none place-items-center rounded-full border-0 bg-fg/10 p-0 text-fg"
                onClick={openSpotlight}
              >
                <motion.span className="grid" animate={{ rotate: fan ? 135 : 0 }} transition={{ type: 'spring', duration: 0.35, bounce: 0.2 }}>
                  <IconPlus />
                </motion.span>
              </motion.button>
            </motion.div>
          </div>
        </motion.div>

        <Spotlight
          ref={spotlight}
          open={fan}
          boardName={board?.name ?? ''}
          onClose={() => setFan(false)}
          onSave={(d) => void save([d], 'spotlight')}
          onPaste={() => void pasteFromClipboard()}
          onCamera={() => {
            // En escritorio, capture="environment" solo abre el selector de archivos: se usa la webcam en vivo.
            if (canUseWebcam()) setCamera(true)
            else pickFiles(cameraInput.current)
          }}
          onUpload={() => pickFiles(fileInput.current)}
        />

        <input ref={fileInput} type="file" multiple hidden onChange={onFiles} />
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={onFiles} />
        <Camera
          open={camera}
          onClose={() => setCamera(false)}
          onCapture={(photo) => {
            setCamera(false)
            const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '.')
            void save([draftFromBlob(photo, `${t('item.photo', { date: stamp })}.jpg`)], 'camara')
          }}
        />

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
              <button className="rounded-xl border-0 bg-transparent px-3 py-2.5 text-left text-sm hover:bg-soft" onClick={pasteFromClipboard}>{t('common.paste')}</button>
              <button className="rounded-xl border-0 bg-transparent px-3 py-2.5 text-left text-sm hover:bg-soft" onClick={openSpotlight}>{t('board.write')}</button>
              <button className="rounded-xl border-0 bg-transparent px-3 py-2.5 text-left text-sm hover:bg-soft" onClick={() => pickFiles(fileInput.current)}>{t('board.uploadFile')}</button>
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
              {t('board.dropToSave')}
            </motion.div>
          )}
        </AnimatePresence>
      </main>


      <Sheet open={panel === 'options'} onClose={() => setPanel(undefined)} title={board?.name ?? ''}>
        <div className="flex flex-col gap-2">
          <button
            className={sheetRow}
            onClick={() => {
              setName(board?.name ?? '')
              setPanel('rename')
            }}
          >
            <IconPencil /> {t('common.rename')}
          </button>
          <button className={`${sheetRow} text-[#ff6b6b]`} onClick={() => setPanel('delete')}>
            <IconTrash /> {t('board.deleteBoard')}
          </button>
        </div>
      </Sheet>

      <Sheet open={panel === 'rename'} onClose={() => setPanel(undefined)} title={t('common.rename')}>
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
          <label htmlFor="board-name" className="sr-only">{t('common.boardName')}</label>
          <input id="board-name" className={fieldBox} value={name} onChange={(e) => setName(e.target.value)} enterKeyHint="done" autoComplete="off" />
          <button className={primaryButton} disabled={!name.trim()}>{t('common.save')}</button>
        </form>
      </Sheet>

      <Sheet open={panel === 'delete'} onClose={() => setPanel(undefined)} title={t('home.deleteBoardTitle')}>
        <p className="mb-5 mt-0 text-[15px] leading-relaxed text-muted">
          {t('home.deleteBoardBody', { name: board?.name, refs: t('common.references', { count }) })}
        </p>
        <button
          className="press h-14 w-full rounded-2xl border-0 bg-[#e5484d] text-[17px] font-semibold text-white"
          onClick={async () => {
            await deleteBoard(boardId)
            setPanel(undefined)
            location.hash = ''
          }}
        >
          {t('common.delete')}
        </button>
        <button className="press mt-2 h-14 w-full rounded-2xl border-0 bg-soft text-[17px] font-medium" onClick={() => setPanel(undefined)}>{t('common.cancel')}</button>
      </Sheet>

      <Sheet open={panel === 'move'} onClose={() => setPanel(undefined)} title={t('board.moveTo')}>
        {others.length ? (
          <div className="flex flex-col gap-2">
            {others.map((b) => (
              <button key={b.id} className={sheetRow} onClick={() => void finishMove(b)}>
                <IconMove /> <span className="min-w-0 truncate">{b.name}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-0 text-[15px] text-muted">{t('board.noOtherBoards')}</p>
        )}
      </Sheet>

      <Halo
        state={menuFor}
        hot={hot}
        onClose={() => {
          setMenuFor(undefined)
          setHot(undefined)
          suppressClick.current = false
        }}
      />

      <Sheet open={panel === 'edit'} onClose={() => setPanel(undefined)} title={t('common.edit')}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            void saveEdit()
          }}
        >
          <label htmlFor="edit-text" className="sr-only">{t('board.content')}</label>
          <textarea
            id="edit-text"
            rows={editing?.kind === 'code' ? 8 : 4}
            className={`${fieldBox} resize-none ${editing?.kind === 'code' || editing?.kind === 'color' ? 'font-mono text-[15px]' : ''}`}
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
          />
          <button className={primaryButton} disabled={!editText.trim()}>{t('common.saveChanges')}</button>
        </form>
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
                () => show({ text: t('common.copied') }),
                () => show({ text: t('common.copyFailed') }),
              )
            }
            onShare={(i) => shareItem(i).catch((e: Error) => e.name !== 'AbortError' && show({ text: t('common.shareFailed') }))}
            onCopyText={(value) =>
              navigator.clipboard.writeText(value).then(
                () => show({ text: t('common.copiedValue', { value }) }),
                () => show({ text: t('common.copyFailed') }),
              )
            }
            onDelete={(i) => void remove(i)}
            onMove={(i) => void startMove(i)}
            onEdit={(i) => startEdit(i)}
            onSaveColor={(c) => void save([{ kind: 'color', text: c }], 'color')}
          />
        )}
      </AnimatePresence>

      <Toast toast={toast} onHide={hide} top={!!openItem} />
    </>
  )
}


/**
 * Mampostería con posiciones calculadas: cada tarjeta conserva su identidad al cambiar de columna,
 * así reordenar o filtrar se anima en lugar de volver a montarse.
 */
function Masonry({ items, cols, gap = 10, children }: {
  items: Item[]
  cols: number
  gap?: number
  children: (item: Item, style: React.CSSProperties, ref: (el: HTMLElement | null) => void) => React.ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const els = useRef(new Map<string, HTMLElement>())
  const [width, setWidth] = useState(0)
  const [heights, setHeights] = useState<Record<string, number>>({})
  const [observer] = useState(
    () =>
      new ResizeObserver((entries) => {
        setHeights((h) => {
          let next = h
          for (const e of entries) {
            const el = e.target as HTMLElement
            if (el === box.current) continue
            const id = el.dataset.card!
            if (next[id] !== el.offsetHeight) {
              if (next === h) next = { ...h }
              next[id] = el.offsetHeight
            }
          }
          return next
        })
        if (inner.current) setWidth(inner.current.clientWidth)
      }),
  )
  useEffect(() => () => observer.disconnect(), [observer])
  useLayoutEffect(() => {
    if (box.current && inner.current) {
      setWidth(inner.current.clientWidth)
      observer.observe(box.current)
    }
  }, [observer])
  // Medición síncrona para que las tarjetas nuevas no aparezcan amontonadas ni un cuadro.
  useLayoutEffect(() => {
    const missing: Record<string, number> = {}
    for (const [id, el] of els.current) if (heights[id] !== el.offsetHeight) missing[id] = el.offsetHeight
    if (Object.keys(missing).length) setHeights((h) => ({ ...h, ...missing }))
  })

  const colWidth = width ? (width - gap * (cols - 1)) / cols : 0
  const tops = Array<number>(cols).fill(0)
  const placed = items.map((item) => {
    const c = tops.indexOf(Math.min(...tops))
    const style: React.CSSProperties = { position: 'absolute', width: colWidth, left: c * (colWidth + gap), top: tops[c] }
    tops[c] += (heights[item.id] ?? 180) + gap
    return { item, style }
  })
  const height = Math.max(0, Math.max(...tops) - gap)

  return (
    <div ref={box} className="relative mx-auto box-content max-w-6xl px-3.5 pt-3" style={{ height }}>
      <div ref={inner} className="relative">
        <AnimatePresence>
          {colWidth > 0 &&
            placed.map(({ item, style }) =>
              children(item, style, (el) => {
                const prev = els.current.get(item.id)
                if (el === prev) return
                if (prev) observer.unobserve(prev)
                if (el) {
                  els.current.set(item.id, el)
                  observer.observe(el)
                } else els.current.delete(item.id)
              }),
            )}
        </AnimatePresence>
      </div>
    </div>
  )
}

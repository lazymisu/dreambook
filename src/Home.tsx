import { AnimatePresence, motion } from 'motion/react'
import { t } from './i18n'
import { openSettings } from './nav'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Cover } from './Cover'
import { boardSummaries, createBoard, deleteBoard, renameBoard, reorderBoards, subscribe, type BoardSummary } from './db'
import { Halo, type HaloAction } from './Halo'
import { IconChevronDown, IconExpand, IconGear, IconPencil, IconPlus, IconSearch, IconTrash } from './icons'
import { Library } from './Library'
import { Onboarding } from './Onboarding'
import { Search, type SearchHandle } from './Search'
import { fieldBox, primaryButton, Sheet } from './Sheet'
import { Toast, useToast } from './Toast'
import { useColumns } from './useColumns'
import { usePressReorder } from './usePressReorder'

const ease = [0.23, 1, 0.32, 1] as const
const vaultLabel = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? 'Vault'

interface Props {
  /** Ruta del vault abierto (escritorio); en la web no hay. */
  vault?: string
  onLeaveVault?: () => void
}

export function Home({ vault, onLeaveVault }: Props) {
  const [boards, setBoards] = useState<BoardSummary[]>()
  const [library, setLibrary] = useState(false)
  const { toast, show, hide } = useToast()
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [searching, setSearching] = useState(false)
  const search = useRef<SearchHandle>(null)
  const cols = useColumns()
  // Clic derecho sobre un tablero y las hojas de renombrar / eliminar.
  const [menu, setMenu] = useState<{ x: number; y: number; board: BoardSummary }>()
  const [target, setTarget] = useState<{ board: BoardSummary; panel: 'rename' | 'delete' }>()
  const [rename, setRename] = useState('')

  const load = useCallback(() => void boardSummaries().then(setBoards), [])
  const startRename = (board: BoardSummary) => {
    setRename(board.name)
    setTarget({ board, panel: 'rename' })
  }
  const actionsFor = useCallback(
    (b: BoardSummary): HaloAction[] => [
      { key: 'open', label: t('common.open'), icon: <IconExpand />, run: () => (location.hash = b.id) },
      { key: 'rename', label: t('common.rename'), icon: <IconPencil />, run: () => startRename(b) },
      { key: 'delete', label: t('common.delete'), icon: <IconTrash />, run: () => setTarget({ board: b, panel: 'delete' }), danger: true },
    ],
    [],
  )
  const onReorder = useCallback(async (ordered: BoardSummary[]) => {
    await reorderBoards(ordered)
    load()
  }, [load])
  const press = usePressReorder({ list: boards ?? [], actionsFor, onReorder, disabled: searching })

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

  useEffect(() => {
    load()
    // Cambios hechos en otra pestaña, por el watcher de la carpeta o por la sincronización.
    return subscribe(load)
  }, [load])
  // ⌘K / Ctrl+K abre la búsqueda (en un tablero abre el Spotlight de añadir).
  const hasBoards = !!boards?.length
  useEffect(() => {
    if (!hasBoards) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearching((s) => !s)
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [hasBoards])

  const total = boards?.reduce((n, b) => n + b.count, 0) ?? 0

  if (!boards) return null
  if (!boards.length)
    return (
      <>
        <Onboarding
          onCreate={async (n) => {
            const board = await createBoard(n)
            location.hash = board.id
          }}
        />
        {/* En un vault vacío también se puede cambiar de vault o importar una copia. */}
        {vault && (
          <>
            <button
              className="press fixed left-3 top-[max(12px,var(--safe-top))] z-10 flex h-9 items-center gap-1.5 rounded-full border-0 bg-transparent px-3 font-mono text-xs uppercase tracking-[0.14em] text-muted hover:bg-soft hover:text-fg"
              onClick={() => setLibrary(true)}
            >
              {vaultLabel(vault)}
              <IconChevronDown size={14} />
            </button>
            <Library open={library} onClose={() => setLibrary(false)} vault={vault} onLeaveVault={onLeaveVault} notify={(text) => show({ text })} />
            <Toast toast={toast} onHide={hide} />
          </>
        )}
      </>
    )

  return (
    <main className="relative min-h-dvh overflow-x-clip pb-[calc(130px+env(safe-area-inset-bottom))]">
      <div className="glow pointer-events-none absolute -right-[200px] -top-[234px] size-[500px] opacity-25" aria-hidden />

      <header className="relative mx-auto max-w-6xl px-5 pt-[max(24px,var(--safe-top))]">
        <div className="flex h-11 items-center justify-between gap-3">
          <button
            aria-label={vault ? t('home.vaultOptions') : t('home.whereSaved')}
            className="press -ml-2 flex h-9 min-w-0 items-center gap-1.5 rounded-full border-0 bg-transparent px-2 font-mono text-xs uppercase tracking-[0.14em] text-muted hover:bg-soft hover:text-fg"
            onClick={() => setLibrary(true)}
          >
            <span className="truncate">{vault ? vaultLabel(vault) : 'Dreambook'}</span>
            <IconChevronDown size={14} />
          </button>
          <div className="flex gap-2">
            <button
              aria-label={t('home.settings')}
              title={t('settings.open')}
              className="press glass grid size-11 flex-none place-items-center rounded-full p-0"
              onClick={() => openSettings()}
            >
              <IconGear size={18} />
            </button>
            <button
              aria-label={t('common.search')}
              title={t('home.searchShortcut')}
              className="press glass grid size-11 flex-none place-items-center rounded-full p-0"
              onClick={() => {
                // El foco va dentro del toque para que iOS abra el teclado.
                search.current?.focus()
                setSearching(true)
              }}
            >
              <IconSearch size={18} />
            </button>
          </div>
        </div>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }}>
          <h1 className="mb-0 mt-7 text-[44px] font-semibold leading-none tracking-[-0.04em]">{t('home.title')}</h1>
          <p className="mt-2 text-[15px] text-muted">
            {t('common.boards', { count: boards.length })} · {t('common.references', { count: total })}
          </p>
        </motion.div>
      </header>

      <div className="relative mx-auto grid max-w-6xl gap-x-3 gap-y-5 px-5 pt-7" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {press.visible.map((b, i) => {
          const lifted = press.lifted(b.id)
          const dragging = press.dragId === b.id
          return (
            <motion.a
              key={b.id}
              href={`#${b.id}`}
              data-card={b.id}
              draggable={false}
              layout={dragging ? false : 'position'}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease, delay: 0.04 + i * 0.03, layout: { type: 'spring', duration: 0.35, bounce: 0.15 } }}
              className="group relative flex select-none flex-col gap-2.5 text-fg no-underline [-webkit-touch-callout:none]"
              style={{ zIndex: lifted ? 50 : undefined }}
              onPointerDown={press.pressStart(b)}
              onClick={(e) => press.consumeClick() && e.preventDefault()}
              onContextMenu={(e) => {
                e.preventDefault()
                // En el celular el clic largo ya abre el halo.
                if (e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType === 'touch') return
                setMenu({ x: Math.min(e.clientX, innerWidth - 220), y: Math.min(e.clientY, innerHeight - 110), board: b })
              }}
            >
              <motion.div
                className="flex flex-col gap-2.5"
                animate={{ scale: lifted ? 1.04 : 1 }}
                transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }}
                style={dragging ? { x: press.dragX, y: press.dragY } : undefined}
              >
                <div className={`rounded-3xl transition-[transform,box-shadow] duration-300 ease-out ${lifted ? 'shadow-[0_18px_50px_rgb(0_0_0/0.45)]' : 'group-hover:-translate-y-0.5'}`}>
                  <Cover items={b.cover} />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-base font-semibold tracking-[-0.01em]">{b.name}</div>
                  <div className="mt-0.5 text-[13px] text-muted">{t('common.references', { count: b.count })}</div>
                </div>
              </motion.div>
            </motion.a>
          )
        })}
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 h-36 bg-gradient-to-t from-bg to-transparent" aria-hidden />
      <motion.div
        initial={{ y: 90, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', duration: 0.4, bounce: 0.2, delay: 0.08 }}
        className="fixed bottom-[calc(28px+env(safe-area-inset-bottom))] left-0 right-0 z-30 flex justify-center"
      >
        <div className="relative">
          <div className="pointer-events-none absolute inset-x-6 -bottom-2 top-3 rounded-full bg-accent/45 blur-2xl" aria-hidden />
          <div className="glass relative rounded-full p-1.5">
            <button className="press flex h-[52px] items-center gap-2 rounded-full border-0 bg-fg pl-4 pr-6 text-base font-semibold text-bg shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)]" onClick={() => setCreating(true)}>
              <IconPlus size={18} />
              {t('home.newBoard')}
            </button>
          </div>
        </div>
      </motion.div>

      <Halo state={press.menuFor} hot={press.hot} onClose={press.closeMenu} />

      <AnimatePresence>
        {menu && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.15, ease }}
            style={{ left: menu.x, top: menu.y, transformOrigin: 'top left' }}
            className="glass fixed z-40 flex w-52 flex-col rounded-2xl p-1.5"
          >
            <button role="menuitem" className="flex items-center gap-2.5 rounded-xl border-0 bg-transparent px-3 py-2.5 text-left text-sm hover:bg-soft" onClick={() => startRename(menu.board)}>
              <IconPencil size={16} />
              {t('common.rename')}
            </button>
            <button role="menuitem" className="flex items-center gap-2.5 rounded-xl border-0 bg-transparent px-3 py-2.5 text-left text-sm text-[#ff8a8a] hover:bg-soft" onClick={() => setTarget({ board: menu.board, panel: 'delete' })}>
              <IconTrash size={16} />
              {t('common.delete')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Sheet open={target?.panel === 'rename'} onClose={() => setTarget(undefined)} title={t('home.renameBoard')}>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!target || !rename.trim()) return
            await renameBoard(target.board, rename.trim())
            setTarget(undefined)
            load()
          }}
        >
          <label htmlFor="rename-board" className="sr-only">{t('common.boardName')}</label>
          <input id="rename-board" autoFocus onFocus={(e) => e.currentTarget.select()} className={fieldBox} value={rename} onChange={(e) => setRename(e.target.value)} enterKeyHint="done" autoComplete="off" />
          <button className={primaryButton} disabled={!rename.trim()}>{t('common.save')}</button>
        </form>
      </Sheet>

      <Sheet open={target?.panel === 'delete'} onClose={() => setTarget(undefined)} title={t('home.deleteBoardTitle')}>
        <p className="mb-5 mt-0 text-[15px] leading-relaxed text-muted">
          {t('home.deleteBoardBody', { name: target?.board.name, refs: t('common.references', { count: target?.board.count ?? 0 }) })}
        </p>
        <button
          className="press h-14 w-full rounded-2xl border-0 bg-[#e5484d] text-[17px] font-semibold text-white"
          onClick={async () => {
            if (!target) return
            await deleteBoard(target.board.id)
            setTarget(undefined)
            load()
          }}
        >
          {t('common.delete')}
        </button>
        <button className="press mt-2 h-14 w-full rounded-2xl border-0 bg-soft text-[17px] font-medium" onClick={() => setTarget(undefined)}>{t('common.cancel')}</button>
      </Sheet>

      <Search ref={search} open={searching} boards={boards} onClose={() => setSearching(false)} />
      <Library open={library} onClose={() => setLibrary(false)} vault={vault} onLeaveVault={onLeaveVault} notify={(text) => show({ text })} />
      <Toast toast={toast} onHide={hide} />

      <Sheet open={creating} onClose={() => setCreating(false)} title={t('home.newBoard')}>
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!name.trim()) return
            const board = await createBoard(name.trim())
            setName('')
            setCreating(false)
            location.hash = board.id
          }}
        >
          <label htmlFor="new-board" className="text-[13px] text-muted">{t('common.name')}</label>
          <input id="new-board" className={fieldBox} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('home.boardPlaceholder')} enterKeyHint="done" autoComplete="off" />
          <button className={primaryButton} disabled={!name.trim()}>{t('home.createBoard')}</button>
        </form>
      </Sheet>
    </main>
  )
}

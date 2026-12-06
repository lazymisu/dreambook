import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { itemTitle } from './actions'
import { boardSummaries, createBoard, listAllItems, subscribe, type BoardSummary } from './db'
import { IconChevronDown, IconClose, IconFile, IconPlus, IconSearch } from './icons'
import { Wave } from './ItemCard'
import { hostname, KIND, plural } from './kinds'
import { useSource } from './media'
import { Library } from './Library'
import { Onboarding } from './Onboarding'
import { fieldBox, primaryButton, Sheet } from './Sheet'
import { Toast, useToast } from './Toast'
import type { Item } from './types'

const ease = [0.23, 1, 0.32, 1] as const
const vaultLabel = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? 'Vault'

function CoverCell({ item, className = '' }: { item: Item; className?: string }) {
  const src = useSource(item)
  const base = `min-h-0 min-w-0 overflow-hidden ${className}`
  switch (item.kind) {
    case 'image':
      return <img className={`${base} size-full object-cover`} src={src} alt="" loading="lazy" referrerPolicy="no-referrer" />
    case 'video':
      return <video className={`${base} size-full object-cover`} src={src} muted playsInline preload="metadata" />
    case 'color':
      return <div className={base} style={{ background: item.text }} />
    case 'audio':
      return (
        <div className={`${base} grid place-items-center bg-card px-3`}>
          <Wave seed={item.id} progress={1} bars={8} height={34} />
        </div>
      )
    case 'link':
      return <div className={`${base} bg-card p-2.5 text-[10px] font-medium text-muted`}>{hostname(item.text)}</div>
    case 'file':
      return <div className={`${base} grid place-items-center bg-card text-muted`}><IconFile /></div>
    default:
      return (
        <div className={`${base} bg-card p-2.5 ${item.kind === 'code' ? 'font-mono text-[8px] leading-normal' : 'text-[10px] leading-snug'} whitespace-pre-wrap break-words text-muted`}>
          {item.text?.slice(0, 120)}
        </div>
      )
  }
}

function Cover({ items }: { items: Item[] }) {
  const n = items.length
  if (!n)
    return (
      <div className="grid aspect-square place-items-center rounded-3xl border border-dashed border-fg/15 bg-card text-muted">
        <IconPlus />
      </div>
    )
  const layout = n === 1 ? 'grid-cols-1' : n === 2 ? 'grid-cols-2' : 'grid-cols-2 grid-rows-2'
  return (
    <div className={`grid aspect-square gap-[3px] overflow-hidden rounded-3xl bg-bg ${layout}`}>
      {items.map((it, i) => (
        <CoverCell key={it.id} item={it} className={n === 3 && i === 0 ? 'row-span-2' : ''} />
      ))}
    </div>
  )
}

function SearchResult({ item, board }: { item: Item; board?: string }) {
  return (
    <a href={`#${item.boardId}/${item.id}`} className="press flex items-center gap-3 rounded-2xl p-2 text-fg no-underline hover:bg-soft">
      <div className="grid size-12 flex-none overflow-hidden rounded-xl bg-card">
        <CoverCell item={item} className="size-12" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] font-medium">{itemTitle(item)}</div>
        <div className="truncate text-xs text-muted">
          {KIND[item.kind].one} · {board}
        </div>
      </div>
    </a>
  )
}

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
  const [query, setQuery] = useState('')
  const [all, setAll] = useState<Item[]>([])

  useEffect(() => {
    const load = () => void boardSummaries().then(setBoards)
    load()
    // Cambios hechos en otra pestaña, por el watcher de la carpeta o por la sincronización.
    return subscribe(load)
  }, [])
  useEffect(() => {
    if (searching) void listAllItems().then(setAll)
  }, [searching])

  const total = boards?.reduce((n, b) => n + b.count, 0) ?? 0
  const names = useMemo(() => new Map(boards?.map((b) => [b.id, b.name])), [boards])
  const q = query.trim().toLowerCase()
  const matches = q
    ? all.filter((i) => `${i.text ?? ''} ${i.name ?? ''} ${KIND[i.kind].one}`.toLowerCase().includes(q)).slice(0, 40)
    : []
  const boardMatches = q ? (boards ?? []).filter((b) => b.name.toLowerCase().includes(q)) : (boards ?? [])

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
      <div className="pointer-events-none absolute -right-28 -top-36 size-80 rounded-full bg-accent opacity-25 blur-[90px]" aria-hidden />

      <header className="relative mx-auto max-w-6xl px-5 pt-[max(24px,var(--safe-top))]">
        <div className="flex h-11 items-center justify-between gap-3">
          <AnimatePresence mode="popLayout" initial={false}>
            {searching ? (
              <motion.div key="search" className="flex flex-1 items-center gap-2" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease }}>
                <label htmlFor="search" className="sr-only">Buscar</label>
                <input
                  id="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar en todo Dreambook"
                  enterKeyHint="search"
                  className="glass h-11 min-w-0 flex-1 rounded-full px-4 outline-none placeholder:text-muted"
                />
              </motion.div>
            ) : (
              <motion.button
                key="label"
                aria-label={vault ? 'Opciones del vault' : 'Dónde se guarda'}
                className="press -ml-2 flex h-9 min-w-0 items-center gap-1.5 rounded-full border-0 bg-transparent px-2 font-mono text-xs uppercase tracking-[0.14em] text-muted hover:bg-soft hover:text-fg"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                onClick={() => setLibrary(true)}
              >
                <span className="truncate">{vault ? vaultLabel(vault) : 'Dreambook'}</span>
                <IconChevronDown size={14} />
              </motion.button>
            )}
          </AnimatePresence>
          {boards.length > 0 && (
            <button
              aria-label={searching ? 'Cerrar búsqueda' : 'Buscar'}
              className="press glass grid size-11 flex-none place-items-center rounded-full p-0"
              onClick={() => {
                setSearching(!searching)
                setQuery('')
              }}
            >
              {searching ? <IconClose size={18} /> : <IconSearch size={18} />}
            </button>
          )}
        </div>
        {!searching && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }}>
            <h1 className="mb-0 mt-7 text-[44px] font-semibold leading-none tracking-[-0.04em]">{boards.length ? 'Tus tableros' : 'Dreambook'}</h1>
            <p className="mt-2 text-[15px] text-muted">
              {boards.length ? `${plural(boards.length, 'tablero', 'tableros')} · ${plural(total, 'referencia', 'referencias')}` : 'Guarda todo lo que te inspira.'}
            </p>
          </motion.div>
        )}
      </header>


      {searching && q && (
        <section className="mx-auto max-w-2xl px-3 pt-4" aria-label="Resultados">
          {matches.length === 0 && boardMatches.length === 0 && <p className="px-2 text-muted">Sin resultados para “{query}”.</p>}
          {boardMatches.map((b) => (
            <a key={b.id} href={`#${b.id}`} className="press flex items-center gap-3 rounded-2xl p-2 text-fg no-underline hover:bg-soft">
              <div className="size-12 flex-none"><Cover items={b.cover.slice(0, 1)} /></div>
              <div className="min-w-0">
                <div className="truncate text-[15px] font-semibold">{b.name}</div>
                <div className="text-xs text-muted">Tablero · {plural(b.count, 'referencia', 'referencias')}</div>
              </div>
            </a>
          ))}
          {matches.map((i) => (
            <SearchResult key={i.id} item={i} board={names.get(i.boardId)} />
          ))}
        </section>
      )}

      {!(searching && q) && (
        <div className="relative mx-auto grid max-w-6xl grid-cols-2 gap-x-3 gap-y-5 px-5 pt-7 sm:grid-cols-3 lg:grid-cols-4">
          {boards.map((b, i) => (
            <motion.a
              key={b.id}
              href={`#${b.id}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, ease, delay: 0.04 + i * 0.03 }}
              className="press group flex flex-col gap-2.5 text-fg no-underline"
            >
              <div className="transition-transform duration-300 ease-out group-hover:-translate-y-0.5">
                <Cover items={b.cover} />
              </div>
              <div className="min-w-0">
                <div className="truncate text-base font-semibold tracking-[-0.01em]">{b.name}</div>
                <div className="mt-0.5 text-[13px] text-muted">{plural(b.count, 'referencia', 'referencias')}</div>
              </div>
            </motion.a>
          ))}
        </div>
      )}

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
              Nuevo tablero
            </button>
          </div>
        </div>
      </motion.div>

      <Library open={library} onClose={() => setLibrary(false)} vault={vault} onLeaveVault={onLeaveVault} notify={(text) => show({ text })} />
      <Toast toast={toast} onHide={hide} />

      <Sheet open={creating} onClose={() => setCreating(false)} title="Nuevo tablero">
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
          <label htmlFor="new-board" className="text-[13px] text-muted">Nombre</label>
          <input id="new-board" className={fieldBox} value={name} onChange={(e) => setName(e.target.value)} placeholder="Moodboard sala, Branding…" enterKeyHint="done" autoComplete="off" />
          <button className={primaryButton} disabled={!name.trim()}>Crear tablero</button>
        </form>
      </Sheet>
    </main>
  )
}

import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Cover } from './Cover'
import { boardSummaries, createBoard, subscribe, type BoardSummary } from './db'
import { IconChevronDown, IconPlus, IconSearch } from './icons'
import { plural } from './kinds'
import { Library } from './Library'
import { Onboarding } from './Onboarding'
import { Search, type SearchHandle } from './Search'
import { fieldBox, primaryButton, Sheet } from './Sheet'
import { Toast, useToast } from './Toast'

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

  useEffect(() => {
    const load = () => void boardSummaries().then(setBoards)
    load()
    // Cambios hechos en otra pestaña, por el watcher de la carpeta o por la sincronización.
    return subscribe(load)
  }, [])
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
            aria-label={vault ? 'Opciones del vault' : 'Dónde se guarda'}
            className="press -ml-2 flex h-9 min-w-0 items-center gap-1.5 rounded-full border-0 bg-transparent px-2 font-mono text-xs uppercase tracking-[0.14em] text-muted hover:bg-soft hover:text-fg"
            onClick={() => setLibrary(true)}
          >
            <span className="truncate">{vault ? vaultLabel(vault) : 'Dreambook'}</span>
            <IconChevronDown size={14} />
          </button>
          <button
            aria-label="Buscar"
            title="Buscar (⌘K)"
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
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease }}>
          <h1 className="mb-0 mt-7 text-[44px] font-semibold leading-none tracking-[-0.04em]">Tus tableros</h1>
          <p className="mt-2 text-[15px] text-muted">
            {plural(boards.length, 'tablero', 'tableros')} · {plural(total, 'referencia', 'referencias')}
          </p>
        </motion.div>
      </header>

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

      <Search ref={search} open={searching} boards={boards} onClose={() => setSearching(false)} />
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

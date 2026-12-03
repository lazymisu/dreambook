import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'motion/react'
import { useLayoutEffect, useRef, useState } from 'react'
import { IconBack, IconMore } from './icons'
import { ease } from './ItemCard'
import { KIND, KIND_ORDER } from './kinds'
import { useSource } from './media'
import type { Item, ItemKind } from './types'

type Filter = ItemKind | 'all'

function BlurImage({ item }: { item: Item }) {
  const src = useSource(item)
  return <img src={src} alt="" className="size-full object-cover" referrerPolicy="no-referrer" draggable={false} />
}

/** Fondo de la portada: las imágenes del propio tablero desenfocadas; si no hay, sus colores o el acento. */
function Backdrop({ items }: { items: Item[] }) {
  const images = items.filter((i) => i.kind === 'image').slice(0, 3)
  const colors = items.filter((i) => i.kind === 'color').slice(0, 3).map((i) => i.text!)
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-full min-h-[300px] overflow-hidden" aria-hidden>
      <AnimatePresence initial={false}>
        <motion.div
          key={images.map((i) => i.id).join() || colors.join() || 'accent'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.8 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="absolute inset-0 grid scale-[1.35] blur-[30px] saturate-150"
          style={{ gridTemplateColumns: `repeat(${Math.max(1, images.length || colors.length)}, minmax(0, 1fr))` }}
        >
          {images.length
            ? images.map((i) => <BlurImage key={i.id} item={i} />)
            : colors.length
              ? colors.map((c, k) => <div key={k} style={{ background: c }} />)
              : [<div key="a" className="m-auto size-3/4 rounded-full bg-accent opacity-50" />]}
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-b from-bg/10 via-bg/60 to-bg" />
    </div>
  )
}

function Chips({ kinds, filter, onFilter, id, floating = false }: { kinds: ItemKind[]; filter: Filter; onFilter: (f: Filter) => void; id: string; floating?: boolean }) {
  return (
    <nav aria-label="Filtrar por tipo" className={`no-scrollbar flex gap-1 overflow-x-auto ${floating ? '' : '-mx-5 px-5'}`}>
      {(['all', ...kinds] as const).map((k) => (
        <button
          key={k}
          aria-pressed={filter === k}
          onClick={() => onFilter(k)}
          className={`press relative flex-none rounded-full border-0 px-3.5 py-2 text-[13px] ${floating ? '' : 'backdrop-blur-md'} ${filter === k ? 'font-semibold text-bg' : floating ? 'bg-transparent text-fg' : 'bg-fg/10 text-fg'}`}
        >
          {filter === k && <motion.span layoutId={`chip-${id}`} className="absolute inset-0 rounded-full bg-fg" transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }} />}
          <span className="relative">{k === 'all' ? 'Todo' : KIND[k].many}</span>
        </button>
      ))}
    </nav>
  )
}

const lower = (n: number, k: ItemKind) => `${n} ${(n === 1 ? KIND[k].one : KIND[k].many).toLowerCase()}`

interface Props {
  name: string
  items: Item[]
  filter: Filter
  onFilter: (f: Filter) => void
  onOptions: () => void
}

/** Portada inmersiva: título grande sobre el tablero desenfocado; al bajar se compacta en una barra de vidrio. */
export function BoardHeader({ name, items, filter, onFilter, onOptions }: Props) {
  const hero = useRef<HTMLDivElement>(null)
  const [limit, setLimit] = useState(200)
  const [compact, setCompact] = useState(false)
  const { scrollY } = useScroll()
  useLayoutEffect(() => {
    if (hero.current) setLimit(hero.current.offsetHeight - 70)
  })
  useMotionValueEvent(scrollY, 'change', (v) => setCompact(v > limit))

  const kinds = KIND_ORDER.filter((k) => items.some((i) => i.kind === k))
  const summary = kinds.map((k) => lower(items.filter((i) => i.kind === k).length, k)).join(' · ')
  const swatches = items.filter((i) => i.kind === 'color').slice(0, 4)
  const iconButton = 'press glass grid size-11 flex-none place-items-center rounded-full p-0 text-fg'

  return (
    <>
      <header ref={hero} className="relative">
        <Backdrop items={items} />
        <div className="relative mx-auto max-w-6xl px-5 pb-2 pt-[calc(max(14px,env(safe-area-inset-top))+72px)]">
          {swatches.length > 0 && (
            <div className="mb-3.5 flex" aria-hidden>
              {swatches.map((s, i) => (
                <span key={s.id} className="size-[34px] rounded-[10px] ring-2 ring-bg" style={{ background: s.text, marginLeft: i ? -8 : 0 }} />
              ))}
            </div>
          )}
          <h1 className="m-0 break-words text-[40px] font-semibold leading-none tracking-[-0.04em]">{name}</h1>
          <p className="mb-0 mt-2 text-sm text-fg/75">{summary || 'Todavía vacío'}</p>
          {kinds.length > 1 && (
            <div className="mt-4">
              <Chips kinds={kinds} filter={filter} onFilter={onFilter} id="hero" />
            </div>
          )}
        </div>
      </header>

      <div className="pointer-events-none fixed inset-x-0 top-0 z-20">
        {/* Degradado suave detrás de los controles flotantes, como en iOS. */}
        <motion.div
          className="absolute inset-x-0 top-0 h-[150px] bg-gradient-to-b from-bg/85 via-bg/40 to-transparent"
          initial={false}
          animate={{ opacity: compact ? 1 : 0 }}
          transition={{ duration: 0.2 }}
          aria-hidden
        />
        <div className="relative mx-auto max-w-6xl px-3 pt-[max(12px,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2">
            <a href="#" aria-label="Volver a los tableros" className={`${iconButton} pointer-events-auto`}>
              <IconBack size={18} />
            </a>
            <div className="flex min-w-0 flex-1 justify-center">
              <motion.div
                className="glass min-w-0 max-w-full rounded-full px-4 py-[11px]"
                initial={false}
                animate={{ opacity: compact ? 1 : 0, scale: compact ? 1 : 0.9, y: compact ? 0 : -6 }}
                transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }}
                aria-hidden={!compact}
              >
                <div className="truncate text-[15px] font-semibold leading-tight tracking-[-0.01em]">{name}</div>
              </motion.div>
            </div>
            <button aria-label="Opciones del tablero" className={`${iconButton} pointer-events-auto`} onClick={onOptions}>
              <IconMore size={18} />
            </button>
          </div>
          <AnimatePresence initial={false}>
            {compact && kinds.length > 1 && (
              <motion.div
                className="pointer-events-auto mt-2 flex justify-center"
                initial={{ opacity: 0, y: -8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.96, transition: { duration: 0.12 } }}
                transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }}
              >
                <div className="glass max-w-full rounded-full p-1">
                  <Chips kinds={kinds} filter={filter} onFilter={onFilter} id="bar" floating />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  )
}

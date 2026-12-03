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

function Chips({ kinds, filter, onFilter, id }: { kinds: ItemKind[]; filter: Filter; onFilter: (f: Filter) => void; id: string }) {
  return (
    <nav aria-label="Filtrar por tipo" className="no-scrollbar -mx-5 flex gap-1.5 overflow-x-auto px-5">
      {(['all', ...kinds] as const).map((k) => (
        <button
          key={k}
          aria-pressed={filter === k}
          onClick={() => onFilter(k)}
          className={`press relative flex-none rounded-full border-0 px-3.5 py-2 text-[13px] backdrop-blur-md ${filter === k ? 'font-semibold text-bg' : 'bg-fg/10 text-fg'}`}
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

      <div className="fixed inset-x-0 top-0 z-20">
        <motion.div
          className="glass absolute inset-0 rounded-none border-x-0 border-t-0 shadow-none"
          initial={false}
          animate={{ opacity: compact ? 1 : 0 }}
          transition={{ duration: 0.18 }}
        />
        <div className="relative mx-auto max-w-6xl px-3.5 pb-3 pt-[max(14px,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2.5">
            <a href="#" aria-label="Volver a los tableros" className={iconButton}>
              <IconBack size={18} />
            </a>
            <motion.div
              className="min-w-0 flex-1 text-center"
              initial={false}
              animate={{ opacity: compact ? 1 : 0, y: compact ? 0 : 6 }}
              transition={{ duration: 0.2, ease }}
              aria-hidden={!compact}
            >
              <div className="truncate text-base font-semibold tracking-[-0.01em]">{name}</div>
            </motion.div>
            <button aria-label="Opciones del tablero" className={iconButton} onClick={onOptions}>
              <IconMore size={18} />
            </button>
          </div>
          <AnimatePresence initial={false}>
            {compact && kinds.length > 1 && (
              <motion.div
                className="overflow-hidden"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2, ease }}
              >
                <div className="px-1.5 pt-3">
                  <Chips kinds={kinds} filter={filter} onFilter={onFilter} id="bar" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </>
  )
}

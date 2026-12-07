// Búsqueda global como el Spotlight de añadir: una cápsula de vidrio sobre un velo, con los resultados flotando.
// En escritorio va arriba al centro; en el celular, abajo, sobre el teclado.
import { AnimatePresence, motion } from 'motion/react'
import { t } from './i18n'
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { itemTitle } from './actions'
import { Cover, CoverCell } from './Cover'
import { listAllItems, type BoardSummary } from './db'
import { IconSearch } from './icons'
import { ease } from './ItemCard'
import { kindName } from './kinds'
import { isDesktop, Kbd, useKeyboardInset } from './Spotlight'
import type { Item } from './types'

export interface SearchHandle {
  /** Debe llamarse dentro del mismo toque para que iOS abra el teclado. */
  focus: () => void
}

interface Props {
  open: boolean
  boards: BoardSummary[]
  onClose: () => void
}

interface Result {
  href: string
  title: string
  sub: string
  thumb: React.ReactNode
}

const boardResult = (b: BoardSummary): Result => ({
  href: `#${b.id}`,
  title: b.name,
  sub: t('search.board', { refs: t('common.references', { count: b.count }) }),
  thumb: <Cover items={b.cover.slice(0, 1)} />,
})

export const Search = forwardRef<SearchHandle, Props>(function Search({ open, boards, onClose }, ref) {
  const [query, setQuery] = useState('')
  const [all, setAll] = useState<Item[]>([])
  const [picked, setPicked] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const inset = useKeyboardInset()
  const [desktop, setDesktop] = useState(isDesktop)

  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus({ preventScroll: true }) }), [])
  useEffect(() => {
    if (!open) return
    setDesktop(isDesktop())
    setQuery('')
    input.current?.focus({ preventScroll: true })
    void listAllItems().then(setAll)
  }, [open])

  const q = query.trim().toLowerCase()
  const results = useMemo<Result[]>(() => {
    // Sin texto: los tableros con actividad reciente, para saltar rápido.
    if (!q) return boards.slice(0, 5).map(boardResult)
    const names = new Map(boards.map((b) => [b.id, b.name]))
    const items = all
      .filter((i) => `${i.text ?? ''} ${i.name ?? ''} ${kindName(i.kind)}`.toLowerCase().includes(q))
      .slice(0, 30)
      .map<Result>((i) => ({
        href: `#${i.boardId}/${i.id}`,
        title: itemTitle(i),
        sub: `${kindName(i.kind)} · ${names.get(i.boardId) ?? ''}`,
        thumb: <CoverCell item={i} className="size-full" />,
      }))
    return [...boards.filter((b) => b.name.toLowerCase().includes(q)).map(boardResult), ...items]
  }, [q, boards, all])
  useEffect(() => setPicked(0), [q])
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [picked])

  const close = () => {
    input.current?.blur()
    onClose()
  }
  const go = (r?: Result) => {
    if (!r) return
    input.current?.blur()
    location.hash = r.href.slice(1)
  }

  const position = desktop
    ? { top: '16vh', left: '50%', width: 'min(640px, calc(100vw - 48px))', x: '-50%' }
    : { bottom: inset ? inset + 10 : 'calc(22px + env(safe-area-inset-bottom))', left: 12, right: 12 }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="veil"
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.18 }}
            onPointerDown={close}
          />
        )}
      </AnimatePresence>

      <motion.div
        role={open ? 'dialog' : undefined}
        aria-modal={open || undefined}
        aria-label={open ? t('common.search') : undefined}
        aria-hidden={!open}
        className={`fixed z-50 flex ${desktop ? 'flex-col' : 'flex-col-reverse'} gap-2.5 ${open ? '' : 'pointer-events-none'}`}
        style={position}
        initial={false}
        animate={{ opacity: open ? 1 : 0, y: open ? 0 : desktop ? -12 : 24, scale: open ? 1 : 0.97 }}
        transition={{ type: 'spring', duration: 0.32, bounce: 0.12 }}
      >
        <div className="glass flex h-[56px] items-center gap-3 rounded-full pl-4 pr-3">
          <span className="text-muted"><IconSearch size={20} /></span>
          <label htmlFor="search" className="sr-only">{t('common.search')}</label>
          <input
            ref={input}
            id="search"
            type="search"
            tabIndex={open ? 0 : -1}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search.placeholder')}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            onKeyDown={(e) => {
              if (e.key === 'Escape') close()
              else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                go(results[picked])
              } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length) {
                e.preventDefault()
                setPicked((p) => (p + (e.key === 'ArrowUp' ? -1 : 1) + results.length) % results.length)
              }
            }}
            className="min-w-0 flex-1 border-0 bg-transparent outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
            style={{ fontSize: desktop ? 20 : 17 }}
          />
          {desktop && !query && (
            <span className="flex flex-none gap-1">
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
            </span>
          )}
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              key="results"
              ref={list}
              role="listbox"
              aria-label={q ? t('search.results') : t('search.recent')}
              initial={{ opacity: 0, y: desktop ? -8 : 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: 0.2, ease }}
              className="glass no-scrollbar max-h-[min(52vh,440px)] overflow-y-auto rounded-3xl p-2"
            >
              {!q && <div className="px-2.5 pb-1 pt-1.5 text-xs text-muted">{t('search.recent')}</div>}
              {results.length === 0 && <p className="m-0 px-2.5 py-3 text-[15px] text-muted">{t('search.nothing', { query: query.trim() })}</p>}
              {results.map((r, i) => (
                <a
                  key={r.href}
                  href={r.href}
                  role="option"
                  aria-selected={i === picked}
                  tabIndex={-1}
                  onPointerMove={() => setPicked(i)}
                  onPointerDown={(e) => e.preventDefault()}
                  className={`flex items-center gap-3 rounded-2xl p-2 text-fg no-underline transition-colors duration-150 ${i === picked ? 'bg-accent/15' : ''}`}
                >
                  <div className="grid size-11 flex-none overflow-hidden rounded-xl bg-card">{r.thumb}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold">{r.title}</div>
                    <div className="truncate text-xs text-muted">{r.sub}</div>
                  </div>
                  {i === picked && desktop && <Kbd>↵</Kbd>}
                </a>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {desktop && open && (
          <div className="flex justify-center gap-4 text-xs text-muted">
            <span><Kbd>↑↓</Kbd> {t('search.hintMove')}</span>
            <span><Kbd>↵</Kbd> {t('search.hintOpen')}</span>
            <span><Kbd>esc</Kbd> {t('search.hintClose')}</span>
          </div>
        )}
      </motion.div>
    </>
  )
})

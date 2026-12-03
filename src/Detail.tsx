import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { canCopy, canShare, itemTitle } from './actions'
import { IconClose, IconCopy, IconDownload, IconExternal, IconFile, IconMove, IconShare, IconTrash } from './icons'
import { AudioPlayer, Code, LinkPreviewCard } from './ItemCard'
import { isLight, KIND, timeAgo } from './kinds'
import { useSource, usePalette } from './media'
import type { Item } from './types'

const ease = [0.23, 1, 0.32, 1] as const
const drawer = [0.32, 0.72, 0, 1] as const
const shared = { type: 'spring', duration: 0.34, bounce: 0.08 } as const

function Stage({ item, layoutId, inset, scrollRef }: { item: Item; layoutId?: string; inset: { top: number; bottom: number }; scrollRef: React.Ref<HTMLDivElement> }) {
  const src = useSource(item)
  const box = { top: inset.top, bottom: inset.bottom }
  switch (item.kind) {
    case 'image':
      return (
        <motion.div layoutId={layoutId} transition={shared} className="absolute inset-0 overflow-hidden">
          <img src={src} alt="" aria-hidden className="absolute inset-0 size-full scale-125 object-cover opacity-45 blur-2xl" referrerPolicy="no-referrer" />
          <img src={src} alt={item.name ?? 'Imagen'} className="relative size-full object-contain" draggable={false} referrerPolicy="no-referrer" />
        </motion.div>
      )
    case 'color': {
      const light = isLight(item.text)
      return (
        <motion.div layoutId={layoutId} transition={shared} className="absolute inset-0 grid place-items-center" style={{ background: item.text }}>
          <span className={`px-6 text-center font-mono text-3xl font-medium break-all ${light ? 'text-black/80' : 'text-white/90'}`} style={{ marginBottom: inset.bottom / 2 }}>
            {item.text}
          </span>
        </motion.div>
      )
    }
    case 'video':
      return (
        <motion.div layoutId={layoutId} transition={shared} className="absolute inset-x-0 flex items-center justify-center px-3" style={box}>
          <video src={src} controls playsInline className="max-h-full max-w-full rounded-2xl" />
        </motion.div>
      )
    case 'text':
    case 'code':
      return (
        <div ref={scrollRef} className="absolute inset-x-0 overflow-y-auto overscroll-contain px-5" style={box}>
          <motion.div layoutId={layoutId} transition={shared} className="mx-auto max-w-2xl rounded-3xl bg-white/[0.06] p-5 ring-1 ring-white/10">
            {item.kind === 'text' ? (
              <p className="m-0 select-text whitespace-pre-wrap break-words text-[22px] leading-snug tracking-[-0.015em]">{item.text}</p>
            ) : (
              <Code code={item.text} scroll className="select-text overflow-x-auto font-mono text-[13px] leading-relaxed text-white/85" />
            )}
          </motion.div>
        </div>
      )
    case 'link':
      return (
        <div className="absolute inset-x-0 flex items-center justify-center px-5" style={box}>
          <motion.div layoutId={layoutId} transition={shared} className="max-h-full w-full max-w-md overflow-y-auto rounded-3xl bg-white/[0.06] ring-1 ring-white/10">
            <LinkPreviewCard item={item} large />
          </motion.div>
        </div>
      )
    case 'audio':
      return (
        <motion.div layoutId={layoutId} transition={shared} className="absolute inset-x-0 flex items-center justify-center px-8" style={box}>
          <AudioPlayer item={item} large />
        </motion.div>
      )
    default:
      return (
        <motion.div layoutId={layoutId} transition={shared} className="absolute inset-x-0 flex flex-col items-center justify-center gap-4 text-white/70" style={box}>
          <IconFile size={56} />
          <span className="px-6 text-center">{item.name ?? 'Archivo'}</span>
        </motion.div>
      )
  }
}

interface Props {
  item: Item
  items: Item[]
  boardName: string
  blocked: boolean
  onClose: () => void
  onNavigate: (item: Item) => void
  onCopy: (item: Item) => void
  onShare: (item: Item) => void
  onDelete: (item: Item) => void
  onMove: (item: Item) => void
  onSaveColor: (color: string) => void
}

export function Detail({ item, items, boardName, blocked, onClose, onNavigate, onCopy, onShare, onDelete, onMove, onSaveColor }: Props) {
  // Solo el elemento con el que se abrió comparte la animación con su tarjeta.
  const [origin] = useState(item.id)
  const [dir, setDir] = useState(0)
  const [panelH, setPanelH] = useState(230)
  const panel = useRef<HTMLDivElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [overflowing, setOverflowing] = useState(false)
  const src = useSource(item)
  const palette = usePalette(item, src)
  const index = items.findIndex((i) => i.id === item.id)

  const go = (d: number) => {
    const next = items[index + d]
    if (!next) return
    setDir(d)
    onNavigate(next)
  }

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    closeButton.current?.focus({ preventScroll: true })
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      previous?.focus?.({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    if (blocked) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  useEffect(() => {
    const el = panel.current
    if (!el) return
    const ro = new ResizeObserver(() => setPanelH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Si el contenido tiene scroll propio, el gesto vertical es para leer: solo se desliza a los lados.
  useEffect(() => {
    const el = scroller.current
    if (!el) return setOverflowing(false)
    const check = () => setOverflowing(el.scrollHeight > el.clientHeight + 4)
    const ro = new ResizeObserver(check)
    ro.observe(el)
    if (el.firstElementChild) ro.observe(el.firstElementChild)
    return () => ro.disconnect()
  }, [item])
  const onDragEnd = (_: unknown, info: PanInfo) => {
    const { x, y } = info.offset
    if (y > 120 && Math.abs(x) < 90) onClose()
    else if (x < -80 || info.velocity.x < -500) go(1)
    else if (x > 80 || info.velocity.x > 500) go(-1)
  }

  const title = itemTitle(item)
  const inset = { top: 116, bottom: panelH + 36 }
  const iconButton = 'press glass grid size-11 flex-none place-items-center rounded-full p-0'
  const action = 'press grid h-[52px] w-[52px] flex-none place-items-center rounded-2xl border-0 bg-white/10 p-0'

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={title} className="scope-dark fixed inset-0 z-50 overflow-hidden" exit={{ opacity: 1, transition: { duration: 0.32 } }}>
      <motion.div className="absolute inset-0 bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease }} />

      <AnimatePresence initial={false} custom={dir} mode="popLayout">
        <motion.div
          key={item.id}
          custom={dir}
          variants={{
            enter: (d: number) => ({ x: d * 80, opacity: d ? 0 : 1 }),
            center: { x: 0, opacity: 1 },
            exit: (d: number) => ({ x: d * -80, opacity: d ? 0 : 1 }),
          }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.22, ease }}
          className="absolute inset-0"
          drag={overflowing ? 'x' : true}
          dragDirectionLock
          dragSnapToOrigin
          dragElastic={0.5}
          onDragEnd={onDragEnd}
        >
          <Stage item={item} layoutId={item.id === origin ? `media-${item.id}` : undefined} inset={inset} scrollRef={scroller} />
        </motion.div>
      </AnimatePresence>

      <motion.div
        className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-gradient-to-b from-black/45 to-transparent"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        aria-hidden
      />

      <motion.div
        className="absolute inset-x-3.5 top-[max(14px,env(safe-area-inset-top))] flex items-center gap-2.5"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12, transition: { duration: 0.18 } }}
        transition={{ duration: 0.25, ease, delay: 0.06 }}
      >
        <button ref={closeButton} className={iconButton} aria-label="Cerrar" onClick={onClose}>
          <IconClose size={18} />
        </button>
        <span className="glass mx-auto rounded-full px-3.5 py-2 font-mono text-xs tabular-nums">
          {index + 1} / {items.length}
        </span>
        {canShare ? (
          <button className={iconButton} aria-label="Compartir" onClick={() => onShare(item)}>
            <IconShare size={18} />
          </button>
        ) : (
          <span className="size-11 flex-none" />
        )}
      </motion.div>

      <motion.div
        ref={panel}
        className="glass absolute inset-x-3 bottom-[max(14px,env(safe-area-inset-bottom))] mx-auto max-w-xl rounded-[28px] p-[18px]"
        initial={{ opacity: 0, y: 48 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 48, transition: { duration: 0.16, ease } }}
        transition={{ duration: 0.32, ease: drawer, delay: 0.04 }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-xl font-semibold tracking-[-0.02em]">{title}</div>
            <div className="mt-1 truncate text-[13px] text-white/70">
              Guardado {timeAgo(item.createdAt)} · {boardName}
            </div>
          </div>
          <span className="flex-none rounded-full bg-white/12 px-2.5 py-1.5 font-mono text-[10px] tracking-[0.08em]">{KIND[item.kind].one.toUpperCase()}</span>
        </div>

        <AnimatePresence initial={false}>
          {palette.length > 0 && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3, ease }} className="overflow-hidden">
              <div className="mt-3.5 flex gap-1.5">
                {palette.map((c) => (
                  <button key={c} aria-label={`Guardar el color ${c}`} className="press h-7 flex-1 rounded-lg border-0 p-0" style={{ background: c }} onClick={() => onSaveColor(c)} />
                ))}
              </div>
              <div className="mt-1.5 text-xs text-white/65">Paleta de la imagen · toca un color para guardarlo</div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-4 flex gap-2">
          {canCopy(item) && (
            <button className="press flex h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl border-0 bg-[#f4f2f7] text-base font-semibold text-[#09090c]" onClick={() => onCopy(item)}>
              <IconCopy size={17} />
              Copiar
            </button>
          )}
          {item.blob ? (
            <a className={action} aria-label="Descargar" href={src} download={item.name ?? `dreambook-${item.kind}`}>
              <IconDownload size={18} />
            </a>
          ) : (
            /^https?:/.test(item.text ?? '') && (
              <a className={action} aria-label="Abrir enlace" href={item.text} target="_blank" rel="noreferrer">
                <IconExternal size={18} />
              </a>
            )
          )}
          <button className={action} aria-label="Mover a otro tablero" onClick={() => onMove(item)}>
            <IconMove size={18} />
          </button>
          <button className={`${action} !bg-[#ff5a5a]/20 text-[#ffb4b4]`} aria-label="Borrar" onClick={() => onDelete(item)}>
            <IconTrash size={18} />
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}

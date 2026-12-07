import { AnimatePresence, motion, type PanInfo } from 'motion/react'
import { t } from './i18n'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { canCopy, canShare, itemTitle } from './actions'
import { colorName, formats, hex, tones, toRgb } from './color'
import { guessLang, langLabel } from './highlight'
import { IconClose, IconCopy, IconDownload, IconExternal, IconFile, IconMove, IconPause, IconPencil, IconPlay, IconShare, IconTrash } from './icons'
import { Code, ease, LinkPreviewCard } from './ItemCard'
import { formatTime, hostname, isLight, kindName, timeAgo, waveBars } from './kinds'
import { readBlob } from './db'
import { safeUrl } from './detect'
import { openExternal } from './platform'
import { extension, formatBytes, hasContent, isGif, mimeOf, pdfPages, sizeOf, usePalette, useSource } from './media'
import type { Item } from './types'

const shared = { type: 'spring', duration: 0.34, bounce: 0.08 } as const
const spring = { type: 'spring', duration: 0.3, bounce: 0.15 } as const
const TOP = 112
const BOTTOM = 182

const Chevron = ({ up = true }: { up?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={up ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} />
  </svg>
)
const Muted = ({ off }: { off: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M11 5 6 9H3v6h3l5 4z" />
    {off ? <path d="m22 9-6 6M16 9l6 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />}
  </svg>
)

const chip = 'glass rounded-full px-3.5 py-2 text-xs'

/* ---------- Escenarios por tipo ---------- */

function ImageStage({ item, src, layoutId }: { item: Item; src?: string; layoutId?: string }) {
  const img = useRef<HTMLImageElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [paused, setPaused] = useState(false)
  const gif = isGif(item)
  // Un GIF no se puede pausar: se congela dibujando el cuadro actual encima.
  const toggle = () => {
    const i = img.current
    const c = canvas.current
    if (!i || !c) return
    if (!paused) {
      c.width = i.naturalWidth
      c.height = i.naturalHeight
      c.getContext('2d')?.drawImage(i, 0, 0)
    }
    setPaused(!paused)
  }
  return (
    <>
      <div className="absolute inset-x-0 flex items-center justify-center" style={{ top: TOP - 12, bottom: BOTTOM - 20 }}>
        <motion.div layoutId={layoutId} transition={shared} className="relative max-h-full max-w-full overflow-hidden">
          <img ref={img} src={src} alt={item.name ?? t('detail.image')} className="block max-h-[calc(100dvh-270px)] max-w-full object-contain" draggable={false} referrerPolicy="no-referrer" />
          <canvas ref={canvas} className={`absolute inset-0 size-full ${paused ? '' : 'hidden'}`} aria-hidden />
        </motion.div>
      </div>
      {gif && (
        <div className="absolute inset-x-0 flex justify-center gap-2" style={{ bottom: BOTTOM - 4 + 56 }}>
          <span className={`${chip} font-mono tracking-[0.08em]`}>GIF · {paused ? t('detail.paused') : t('detail.looping')}</span>
          <button className={`${chip} press flex items-center gap-1.5`} onClick={toggle}>
            {paused ? <IconPlay size={12} /> : <IconPause size={12} />}
            {paused ? t('detail.resume') : t('item.pause')}
          </button>
        </div>
      )}
    </>
  )
}

function VideoStage({ src, layoutId }: { src?: string; layoutId?: string }) {
  const v = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [time, setTime] = useState(0)
  const [d, setD] = useState(0)
  const toggle = () => {
    const el = v.current
    if (el) void (el.paused ? el.play() : el.pause())
  }
  return (
    <>
      <div className="absolute inset-x-0 flex items-center justify-center" style={{ top: TOP - 12, bottom: BOTTOM + 40 }}>
        <motion.div layoutId={layoutId} transition={shared} className="relative max-h-full max-w-full">
          <video
            ref={v}
            src={src}
            playsInline
            muted={muted}
            className="block max-h-[calc(100dvh-330px)] max-w-full"
            onClick={toggle}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setD(e.currentTarget.duration)}
          />
          <AnimatePresence>
            {!playing && (
              <motion.button
                aria-label={t('item.play')}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.2 }}
                transition={spring}
                onClick={toggle}
                className="glass absolute left-1/2 top-1/2 -ml-[38px] -mt-[38px] grid size-[76px] place-items-center rounded-full p-0"
              >
                <IconPlay size={28} />
              </motion.button>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
      <div className="glass absolute inset-x-3.5 flex items-center gap-3 rounded-full px-4 py-2.5" style={{ bottom: BOTTOM - 20 + 56 }} onPointerDown={(e) => e.stopPropagation()}>
        <button aria-label={playing ? t('item.pause') : t('item.play')} className="grid border-0 bg-transparent p-0" onClick={toggle}>
          {playing ? <IconPause size={16} /> : <IconPlay size={16} />}
        </button>
        <span className="font-mono text-xs tabular-nums">{formatTime(time) || '0:00'}</span>
        <input
          type="range"
          aria-label={t('detail.position')}
          min={0}
          max={d || 1}
          step={0.05}
          value={time}
          onChange={(e) => {
            if (v.current) v.current.currentTime = Number(e.target.value)
          }}
          className="h-1 min-w-0 flex-1 accent-[#f4f2f7]"
        />
        <span className="font-mono text-xs tabular-nums text-white/70">{formatTime(d)}</span>
        <button aria-label={muted ? t('detail.unmute') : t('detail.mute')} className="grid border-0 bg-transparent p-0 text-white/80" onClick={() => setMuted(!muted)}>
          <Muted off={muted} />
        </button>
      </div>
    </>
  )
}

function AudioStage({ item, src, layoutId }: { item: Item; src?: string; layoutId?: string }) {
  const a = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [d, setD] = useState(0)
  const bars = waveBars(item.id, 32)
  const progress = d ? time / d : 0
  return (
    <motion.div layoutId={layoutId} transition={shared} className="absolute inset-x-6 flex flex-col items-center justify-center" style={{ top: TOP, bottom: BOTTOM }}>
      <div className="text-center">
        <div className="text-2xl font-semibold tracking-[-0.02em]">{item.name ?? t('item.sound')}</div>
        <div className="mt-1 text-sm text-white/70">{t('item.sound')}{d ? ` · ${formatTime(d)}` : ''}</div>
      </div>
      <button
        aria-label={t('detail.seek')}
        className="mt-10 flex h-24 w-full items-center justify-between border-0 bg-transparent p-0"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          if (a.current && d) a.current.currentTime = ((e.clientX - r.left) / r.width) * d
        }}
      >
        {bars.map((h, i) => (
          <span key={i} className={`w-[5px] rounded-full transition-colors duration-150 ${i / bars.length < progress ? 'bg-accent' : 'bg-white/25'}`} style={{ height: `${h * 100}%` }} />
        ))}
      </button>
      <div className="mt-3 flex w-full justify-between font-mono text-xs tabular-nums">
        <span>{formatTime(time) || '0:00'}</span>
        <span className="text-white/60">{formatTime(d)}</span>
      </div>
      <button
        aria-label={playing ? t('item.pause') : t('item.play')}
        className="press mt-8 grid size-[88px] place-items-center rounded-full border-0 bg-accent p-0 text-on-accent shadow-[0_16px_40px_color-mix(in_srgb,var(--accent)_35%,transparent)]"
        onClick={() => {
          const el = a.current
          if (el) void (el.paused ? el.play() : el.pause())
        }}
      >
        {playing ? <IconPause size={30} /> : <IconPlay size={30} />}
      </button>
      <audio
        ref={a}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setTime(0)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setD(e.currentTarget.duration)}
      />
    </motion.div>
  )
}

function ColorStage({ item, layoutId, onCopyText, onSaveColor }: { item: Item; layoutId?: string; onCopyText: (t: string) => void; onSaveColor: (c: string) => void }) {
  const rgb = toRgb(item.text ?? '#000') ?? [0, 0, 0]
  const light = isLight(item.text)
  const ink = light ? 'text-black/80' : 'text-white/90'
  const sub = light ? 'text-black/55' : 'text-white/65'
  const value = hex(rgb)
  return (
    <motion.div layoutId={layoutId} transition={shared} className="absolute inset-0" style={{ background: item.text }}>
      <div className="absolute inset-x-5 flex flex-col items-center justify-center text-center" style={{ top: TOP, bottom: BOTTOM }}>
        <div className={`select-text font-mono text-[44px] font-medium ${ink}`}>{item.text?.startsWith('#') ? item.text.toUpperCase() : value}</div>
        <div className={`mt-1.5 text-sm ${sub}`}>{colorName(rgb)}</div>
        <div className="mt-7 flex flex-wrap justify-center gap-2">
          {(item.text?.startsWith('#') ? formats(rgb) : [value, ...formats(rgb)].filter((f) => f !== item.text)).map((f) => (
            <button key={f} className={`${chip} press font-mono`} onPointerDown={(e) => e.stopPropagation()} onClick={() => onCopyText(f)}>
              {f}
            </button>
          ))}
        </div>
        <div className="mt-7 flex h-12 w-full max-w-sm overflow-hidden rounded-2xl shadow-[0_0_0_1px_rgb(0_0_0/0.08)]" role="group" aria-label={t('detail.tones')}>
          {tones(rgb).map((tone, i) => (
            <button
              key={i}
              aria-label={i === 2 ? t('detail.thisColor', { color: tone }) : t('detail.saveTone', { color: tone })}
              className="h-full border-0 p-0"
              style={{ flex: i === 2 ? 1.3 : 1, background: tone, boxShadow: i === 2 ? 'inset 0 0 0 2px rgb(0 0 0 / 0.3)' : undefined }}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => i !== 2 && onSaveColor(tone)}
            />
          ))}
        </div>
        <div className={`mt-2.5 text-xs ${sub}`}>{t('detail.tapTone')}</div>
      </div>
    </motion.div>
  )
}

function CodeStage({ item, layoutId, scrollRef }: { item: Item; layoutId?: string; scrollRef: React.Ref<HTMLDivElement> }) {
  const [size, setSize] = useState(13)
  const [wrap, setWrap] = useState(true)
  const lines = (item.text ?? '').split('\n').length
  return (
    <>
      <div ref={scrollRef} className="absolute inset-x-3.5 overflow-y-auto overscroll-contain" style={{ top: TOP + 8, bottom: BOTTOM + 52 }}>
        <motion.div layoutId={layoutId} transition={shared} className="overflow-hidden rounded-[26px] bg-[#121117] shadow-[0_30px_60px_rgb(0_0_0/0.45),0_0_0_1px_rgb(255_255_255/0.08)]">
          <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-3.5 font-mono text-[11px] tracking-[0.1em] text-white/60">
            {langLabel(guessLang(item.text ?? '')).toUpperCase()}
            <span className="ml-auto tracking-normal">{t('detail.lines', { count: lines })}</span>
          </div>
          <div className="overflow-x-auto px-4 pb-5 pt-4" style={{ fontSize: size }} onPointerDown={(e) => !wrap && e.stopPropagation()}>
            <Code code={item.text} scroll={!wrap} className="select-text font-mono leading-[1.75] text-white/85" />
          </div>
        </motion.div>
      </div>
      <div className="absolute inset-x-0 flex justify-center gap-2" style={{ bottom: BOTTOM - 4 + 56 }}>
        <button aria-pressed={wrap} className={`${chip} press ${wrap ? '!bg-white/20' : ''}`} onClick={() => setWrap(!wrap)}>{t('detail.wrap')}</button>
        <span className={`${chip} flex items-center gap-1 !py-1`}>
          <button aria-label={t('detail.smaller')} className="press border-0 bg-transparent px-2 py-1 text-sm" onClick={() => setSize((s) => Math.max(10, s - 1))}>A−</button>
          <button aria-label={t('detail.bigger')} className="press border-0 bg-transparent px-2 py-1 text-sm" onClick={() => setSize((s) => Math.min(20, s + 1))}>A+</button>
        </span>
      </div>
    </>
  )
}
function TextStage({ item, layoutId, scrollRef }: { item: Item; layoutId?: string; scrollRef: React.Ref<HTMLDivElement> }) {
  const text = item.text ?? ''
  const big = text.length < 220
  return (
    <div ref={scrollRef} className="absolute inset-x-0 overflow-y-auto overscroll-contain px-7" style={{ top: TOP + 16, bottom: BOTTOM }}>
      <motion.div layoutId={layoutId} transition={shared} className="mx-auto max-w-2xl">
        <div className="font-mono text-[11px] tracking-[0.14em] text-white/55">{t('item.note').toUpperCase()}</div>
        <p className={`m-0 mt-4 select-text whitespace-pre-wrap break-words font-medium tracking-[-0.025em] ${big ? 'text-[30px] leading-[1.22]' : 'text-[21px] leading-[1.45]'}`}>{text}</p>
      </motion.div>
    </div>
  )
}

function FileStage({ item, layoutId }: { item: Item; layoutId?: string }) {
  const [pages, setPages] = useState<number>()
  useEffect(() => {
    setPages(undefined)
    // Solo PDFs razonables: contar páginas obliga a leer el archivo entero.
    if (mimeOf(item) !== 'application/pdf' || (sizeOf(item) ?? 0) > 30_000_000) return
    let alive = true
    void readBlob(item).then((blob) => blob && pdfPages(blob)).then((n) => alive && setPages(n || undefined), () => {})
    return () => {
      alive = false
    }
  }, [item])
  const ext = extension(item)
  return (
    <div className="absolute inset-x-6 flex flex-col items-center justify-center" style={{ top: TOP, bottom: BOTTOM }}>
      <motion.div layoutId={layoutId} transition={shared} className="relative grid h-[230px] w-[180px] place-items-center rounded-[26px] bg-[#15141b] text-white/75 shadow-[0_30px_60px_rgb(0_0_0/0.45),0_0_0_1px_rgb(255_255_255/0.08)]">
        <IconFile size={44} />
        {ext && <span className="absolute bottom-4 rounded-full bg-accent/15 px-2.5 py-1 font-mono text-[11px] tracking-[0.1em] text-accent">{ext}</span>}
      </motion.div>
      <div className="mt-6 max-w-full truncate text-xl font-semibold">{item.name ?? kindName('file')}</div>
      <div className="mt-1 text-sm text-white/70">
        {[formatBytes(sizeOf(item)), pages && t('detail.pages', { count: pages })].filter(Boolean).join(' · ')}
      </div>
    </div>
  )
}

/* ---------- Visor ---------- */

interface Props {
  item: Item
  items: Item[]
  boardName: string
  blocked: boolean
  onClose: () => void
  onNavigate: (item: Item) => void
  onCopy: (item: Item) => void
  onCopyText: (text: string) => void
  onShare: (item: Item) => void
  onDelete: (item: Item) => void
  onMove: (item: Item) => void
  onEdit: (item: Item) => void
  onSaveColor: (color: string) => void
}

export function Detail(props: Props) {
  const { item, items, boardName, blocked, onClose, onNavigate, onCopy, onCopyText, onShare, onDelete, onMove, onEdit, onSaveColor } = props
  // Solo el elemento con el que se abrió comparte la animación con su tarjeta.
  const [origin] = useState(item.id)
  const [dir, setDir] = useState(0)
  const [info, setInfo] = useState(false)
  const [dims, setDims] = useState<string>()
  const closeButton = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [overflowing, setOverflowing] = useState(false)
  const src = useSource(item)
  const palette = usePalette(item, src)
  const index = items.findIndex((i) => i.id === item.id)

  useEffect(() => setInfo(false), [item.id])
  useEffect(() => {
    setDims(undefined)
    if (item.kind !== 'image' || !src) return
    const img = new Image()
    img.onload = () => setDims(`${img.naturalWidth} × ${img.naturalHeight}`)
    img.src = src
  }, [item.id, item.kind, src])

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
      if (e.key === 'Escape') info ? setInfo(false) : onClose()
      else if (e.key === 'ArrowRight') go(1)
      else if (e.key === 'ArrowLeft') go(-1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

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

  const onDragEnd = (_: unknown, i: PanInfo) => {
    const { x, y } = i.offset
    if (y > 120 && Math.abs(x) < 90) onClose()
    else if (x < -80 || i.velocity.x < -500) go(1)
    else if (x > 80 || i.velocity.x > 500) go(-1)
  }

  const layoutId = item.id === origin ? `media-${item.id}` : undefined
  const title = itemTitle(item)
  const isUrl = !!safeUrl(item.text)
  const ext = extension(item)

  // Fondo: el propio elemento desenfocado, su color o un brillo según el tipo.
  const glow: Partial<Record<Item['kind'], string>> = {
    text: 'radial-gradient(80% 60% at 50% 30%, color-mix(in srgb, var(--accent) 18%, transparent), transparent 70%)',
    code: 'radial-gradient(70% 50% at 50% 35%, rgb(128 166 101 / 0.2), transparent 70%)',
    audio: 'radial-gradient(70% 45% at 50% 40%, color-mix(in srgb, var(--accent) 28%, transparent), transparent 70%)',
    file: 'radial-gradient(70% 45% at 50% 40%, rgb(255 255 255 / 0.07), transparent 70%)',
    video: 'radial-gradient(70% 45% at 50% 40%, rgb(255 255 255 / 0.06), transparent 70%)',
  }
  const backdropImage = item.kind === 'image' ? src : item.kind === 'link' ? (item.preview?.image ?? undefined) : undefined

  let stage: ReactNode
  switch (item.kind) {
    case 'image':
      stage = <ImageStage item={item} src={src} layoutId={layoutId} />
      break
    case 'video':
      stage = <VideoStage src={src} layoutId={layoutId} />
      break
    case 'audio':
      stage = <AudioStage item={item} src={src} layoutId={layoutId} />
      break
    case 'color':
      stage = <ColorStage item={item} layoutId={layoutId} onCopyText={onCopyText} onSaveColor={onSaveColor} />
      break
    case 'code':
      stage = <CodeStage item={item} layoutId={layoutId} scrollRef={scroller} />
      break
    case 'text':
      stage = <TextStage item={item} layoutId={layoutId} scrollRef={scroller} />
      break
    case 'link':
      stage = (
        <div ref={scroller} className="absolute inset-x-3.5 overflow-y-auto overscroll-contain" style={{ top: TOP + 4, bottom: BOTTOM }}>
          <motion.div layoutId={layoutId} transition={shared} className="overflow-hidden rounded-[28px] bg-[#121117]/90 shadow-[0_30px_60px_rgb(0_0_0/0.45),0_0_0_1px_rgb(255_255_255/0.1)]">
            <LinkPreviewCard item={item} large />
          </motion.div>
        </div>
      )
      break
    default:
      stage = <FileStage item={item} layoutId={layoutId} />
  }

  // Resumen de la pastilla de info.
  const words = item.text?.trim().split(/\s+/).length ?? 0
  const pill: string =
    item.kind === 'image' ? `${item.name ?? kindName('image')} · ${timeAgo(item.createdAt)}`
    : item.kind === 'video' ? [item.name ?? kindName('video'), formatBytes(sizeOf(item))].filter(Boolean).join(' · ')
    : item.kind === 'audio' ? [formatBytes(sizeOf(item)), timeAgo(item.createdAt)].filter(Boolean).join(' · ')
    : item.kind === 'text' ? `${t('detail.words', { count: words })} · ${timeAgo(item.createdAt)}`
    : item.kind === 'code' ? `${langLabel(guessLang(item.text ?? ''))} · ${timeAgo(item.createdAt)}`
    : `${kindName(item.kind)} · ${timeAgo(item.createdAt)}`
  const details = [
    kindName(item.kind),
    ext,
    dims,
    formatBytes(sizeOf(item)),
    item.kind === 'link' ? hostname(item.text) : undefined,
  ].filter(Boolean).join(' · ')

  // Isla: acción principal del tipo + círculos.
  const orb = 'press glass grid size-14 flex-none place-items-center rounded-full p-0 text-white'
  const download = hasContent(item) ? (
    <a key="dl" className={orb} aria-label={t('common.download')} href={src} download={item.name ?? `dreambook-${item.kind}`}>
      <IconDownload />
    </a>
  ) : null
  const openLink = (label: string, href?: string) => (
    <a key="open" className="press flex h-14 items-center gap-2 whitespace-nowrap rounded-full bg-[#f4f2f7] px-[22px] text-base font-semibold text-[#09090c] no-underline" href={href} target="_blank" rel="noreferrer">
      <IconExternal size={19} />
      {label}
    </a>
  )
  const primaryButton = (label: string, icon: ReactNode, run: () => void, dark = false) => (
    <button key="primary" className={`press flex h-14 items-center gap-2 whitespace-nowrap rounded-full border-0 px-[22px] text-base font-semibold ${dark ? 'bg-[#09090c] text-[#f4f2f7]' : 'bg-[#f4f2f7] text-[#09090c]'}`} onClick={run}>
      {icon}
      {label}
    </button>
  )
  const circle = (key: string, label: string, icon: ReactNode, run: () => void, danger = false) => (
    <button key={key} className={`${orb} ${danger ? '!text-[#ffb4b4]' : ''}`} aria-label={label} onClick={run}>
      {icon}
    </button>
  )
  const move = circle('move', t('common.moveToBoard'), <IconMove />, () => onMove(item))
  const del = circle('delete', t('common.remove'), <IconTrash />, () => onDelete(item), true)
  const edit = circle('edit', t('common.edit'), <IconPencil />, () => onEdit(item))
  let actions: ReactNode[]
  switch (item.kind) {
    case 'color':
      actions = [primaryButton(t('detail.copyHex'), <IconCopy size={19} />, () => onCopyText(hex(toRgb(item.text ?? '') ?? [0, 0, 0])), isLight(item.text)), edit, move, del]
      break
    case 'code':
      actions = [primaryButton(t('detail.copyCode'), <IconCopy size={19} />, () => onCopy(item)), edit, del]
      break
    case 'text':
      actions = [primaryButton(t('common.copy'), <IconCopy size={19} />, () => onCopy(item)), edit, move, del]
      break
    case 'link':
      actions = [openLink(t('common.open'), safeUrl(item.text)), circle('copy', t('detail.copyLink'), <IconCopy />, () => onCopy(item)), move, del]
      break
    case 'video':
    case 'audio':
      actions = hasContent(item)
        ? [<a key="dl" className="press flex h-14 items-center gap-2 rounded-full bg-[#f4f2f7] px-[22px] text-base font-semibold text-[#09090c] no-underline" href={src} download={item.name ?? `dreambook-${item.kind}`}><IconDownload size={19} />{t('common.download')}</a>, move, del]
        : [openLink(t('common.open'), safeUrl(item.text)), move, del]
      break
    case 'file':
      actions = [openLink(t('common.open'), src), download, move, del]
      break
    default:
      actions = [
        canCopy(item) ? primaryButton(t('common.copy'), <IconCopy size={19} />, () => onCopy(item)) : null,
        hasContent(item) ? download : isUrl ? circle('open', t('detail.openOriginal'), <IconExternal />, () => void openExternal(item.text!)) : null,
        move,
        del,
      ]
  }

  const iconButton = 'press glass grid size-11 flex-none place-items-center rounded-full p-0 text-white'

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={title} className="scope-dark fixed inset-0 z-50 overflow-hidden text-white" exit={{ opacity: 1, transition: { duration: 0.3 } }}>
      <motion.div className="absolute inset-0 bg-black" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.22, ease }} />
      <AnimatePresence initial={false}>
        <motion.div key={item.id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} aria-hidden>
          {backdropImage && <img src={backdropImage} alt="" className="absolute inset-0 size-full scale-[1.3] object-cover opacity-60 blur-[40px] saturate-150" referrerPolicy="no-referrer" />}
          {glow[item.kind] && <div className="absolute inset-0" style={{ background: glow[item.kind] }} />}
          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/55" />
        </motion.div>
      </AnimatePresence>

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
          drag={info ? false : overflowing ? 'x' : true}
          dragDirectionLock
          dragSnapToOrigin
          dragElastic={0.5}
          onDragEnd={onDragEnd}
        >
          {stage}
        </motion.div>
      </AnimatePresence>

      <motion.div
        className="absolute inset-x-3.5 top-[max(14px,var(--safe-top))] flex items-center gap-2"
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12, transition: { duration: 0.16 } }}
        transition={{ duration: 0.25, ease, delay: 0.06 }}
      >
        <button ref={closeButton} className={iconButton} aria-label={t('common.close')} onClick={onClose}>
          <IconClose size={18} />
        </button>
        <span className="glass mx-auto rounded-full px-3.5 py-2 font-mono text-xs tabular-nums">
          {index + 1} / {items.length}
        </span>
        {canShare ? (
          <button className={iconButton} aria-label={t('common.share')} onClick={() => onShare(item)}>
            <IconShare size={18} />
          </button>
        ) : (
          <span className="size-11 flex-none" />
        )}
      </motion.div>

      {/* Info: pastilla que se abre en tarjeta */}
      <AnimatePresence>
        {info && (
          <motion.div key="shade" className="absolute inset-0 bg-black/30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setInfo(false)} aria-hidden />
        )}
      </AnimatePresence>
      <div className="absolute inset-x-3.5 bottom-[calc(max(14px,env(safe-area-inset-bottom))+70px)] flex justify-center">
        <AnimatePresence mode="popLayout" initial={false}>
          {info ? (
            <motion.div
              key="card"
              layoutId="detail-info"
              transition={spring}
              className="glass w-full max-w-xl rounded-[28px] p-[18px]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-xl font-semibold tracking-[-0.02em]">{title}</div>
                  <div className="mt-1 text-[13px] text-white/70">{details}</div>
                </div>
                <button aria-label={t('detail.closeInfo')} className="press grid size-[34px] flex-none place-items-center rounded-full border-0 bg-white/12 p-0" onClick={() => setInfo(false)}>
                  <Chevron up={false} />
                </button>
              </div>
              {palette.length > 0 && (
                <>
                  <div className="mt-4 text-xs text-white/60">{t('detail.palette')}</div>
                  <div className="mt-2 flex gap-1.5">
                    {palette.map((c) => (
                      <button key={c} aria-label={t('detail.saveColor', { color: c })} className="press h-10 flex-1 rounded-xl border-0 p-0" style={{ background: c }} onClick={() => onSaveColor(c)} />
                    ))}
                  </div>
                </>
              )}
              <div className="mt-4 flex justify-between gap-3 text-[13px] text-white/75">
                <span>{t('detail.savedAgo', { time: timeAgo(item.createdAt) })}</span>
                <span className="truncate">{boardName}</span>
              </div>
            </motion.div>
          ) : (
            <motion.button
              key="pill"
              layoutId="detail-info"
              transition={spring}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className={`glass flex max-w-full items-center gap-2.5 rounded-full py-[7px] pr-3.5 text-[13px] font-medium ${palette.length ? 'pl-2' : 'pl-3.5'}`}
              aria-label={t('detail.showInfo')}
              onClick={() => setInfo(true)}
            >
              {palette.length > 0 && (
                <span className="flex flex-none">
                  {palette.slice(0, 3).map((c, i) => (
                    <span key={c} className="size-[18px] rounded-full border-2 border-black/30" style={{ background: c, marginLeft: i ? -6 : 0 }} />
                  ))}
                </span>
              )}
              <span className="truncate">{pill}</span>
              <Chevron />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      <motion.div
        className="absolute inset-x-0 bottom-[max(14px,env(safe-area-inset-bottom))] flex justify-center gap-2 px-3"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 40, transition: { duration: 0.16, ease } }}
        transition={{ type: 'spring', duration: 0.38, bounce: 0.15, delay: 0.04 }}
      >
        {actions.filter(Boolean)}
      </motion.div>
    </motion.div>
  )
}

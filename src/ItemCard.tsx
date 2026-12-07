import { motion, type MotionValue } from 'motion/react'
import { t } from './i18n'
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { guessLang, langLabel, useHighlight } from './highlight'
import { IconFile, IconLink, IconPause, IconPlay } from './icons'
import { formatTime, hostname, isLight, kindName, waveBars } from './kinds'
import { isGif, useSource } from './media'
import type { Item } from './types'

export const ease = [0.23, 1, 0.32, 1] as const

export function Wave({ seed, progress = 0, bars = 22, height = 22 }: { seed: string; progress?: number; bars?: number; height?: number }) {
  return (
    <div className="flex items-center gap-[2px] overflow-hidden" style={{ height }} aria-hidden>
      {waveBars(seed, bars).map((h, i) => (
        <span key={i} className={`w-[3px] flex-none rounded-full transition-colors duration-150 ${i / bars < progress ? 'bg-accent' : 'bg-fg/25'}`} style={{ height: `${h * 100}%` }} />
      ))}
    </div>
  )
}

/** Reproductor propio: botón + forma de onda. `large` para la vista de detalle. */
export function AudioPlayer({ item, large = false }: { item: Item; large?: boolean }) {
  const src = useSource(item)
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState<number>()
  return (
    <div className={`flex items-center ${large ? 'relative w-full max-w-md flex-col gap-8' : 'gap-3 p-3.5'}`}>
      <button
        aria-label={playing ? t('item.pause') : t('item.playNamed', { name: item.name ?? t('item.sound').toLowerCase() })}
        className={`press relative z-[2] grid flex-none place-items-center rounded-full border-0 bg-accent text-on-accent ${large ? 'size-20' : 'size-10'}`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation()
          const a = ref.current
          if (a) void (a.paused ? a.play() : a.pause())
        }}
      >
        {playing ? <IconPause size={large ? 26 : 14} /> : <IconPlay size={large ? 26 : 14} />}
      </button>
      <div className={`min-w-0 ${large ? 'w-full' : 'flex-1'}`}>
        <Wave seed={item.id} progress={progress} bars={large ? 48 : 22} height={large ? 64 : 22} />
        <div className={`mt-1 truncate text-muted ${large ? 'text-center text-sm' : 'text-xs'}`}>
          {item.name ?? t('item.sound')}
          {duration ? ` · ${formatTime(duration)}` : ''}
        </div>
      </div>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setProgress(0)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
      />
    </div>
  )
}

/** Código con colores; mientras carga el resaltador se ve en texto plano. */
export function Code({ code = '', className = '', scroll = false }: { code?: string; className?: string; scroll?: boolean }) {
  const html = useHighlight(code)
  return html ? (
    <div className={`code-html ${scroll ? 'scroll' : ''} ${className}`} dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <pre className={`m-0 ${scroll ? 'whitespace-pre' : 'whitespace-pre-wrap break-words'} ${className}`}>{code}</pre>
  )
}

function VideoThumb({ src }: { src?: string }) {
  const [duration, setDuration] = useState<number>()
  return (
    <div className="relative">
      <video className="block h-auto w-full" src={src} muted playsInline preload="metadata" onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} />
      <span className="tag absolute bottom-2 left-2 flex items-center gap-1.5">
        <IconPlay size={9} />
        {formatTime(duration) || kindName('video').toUpperCase()}
      </span>
    </div>
  )
}

export function LinkPreviewCard({ item, large = false }: { item: Item; large?: boolean }) {
  const p = item.preview
  const [broken, setBroken] = useState(false)
  const url = new URL(item.text!)
  const path = decodeURIComponent(url.pathname + url.search).replace(/^\/$/, '')
  return (
    <div>
      {p?.image && !broken && (
        <img
          src={p.image}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setBroken(true)}
          className={`block w-full bg-soft object-cover ${large ? 'aspect-[1.91] rounded-t-3xl' : 'max-h-52 min-h-24'}`}
        />
      )}
      <div className={large ? 'p-6' : 'p-3.5'}>
        <div className={`flex items-center gap-2 text-muted ${large ? 'text-sm' : 'text-xs'}`}>
          {p?.icon && !broken ? (
            <img src={p.icon} alt="" className="size-4 rounded" referrerPolicy="no-referrer" onError={(e) => (e.currentTarget.style.display = 'none')} />
          ) : (
            <IconLink size={14} />
          )}
          <span className="truncate">{p?.site ?? hostname(item.text)}</span>
        </div>
        <div className={`mt-2 break-words font-medium leading-snug ${large ? 'text-xl' : 'line-clamp-3 text-[15px]'}`}>{p?.title ?? (path || hostname(item.text))}</div>
        {large && p?.description && <p className="mb-0 mt-2 text-[15px] leading-relaxed text-muted">{p.description}</p>}
        {large && <div className="mt-3 select-text break-all text-sm text-muted">{item.text}</div>}
      </div>
    </div>
  )
}

function Body({ item }: { item: Item }) {
  const src = useSource(item)
  switch (item.kind) {
    case 'image':
      return (
        <div className="relative">
          <img className="block h-auto min-h-16 w-full bg-soft" src={src} alt={item.name ?? t('item.savedImage')} loading="lazy" referrerPolicy="no-referrer" draggable={false} />
          {isGif(item) && <span className="tag absolute right-2 top-2">GIF</span>}
        </div>
      )
    case 'video':
      return <VideoThumb src={src} />
    case 'color': {
      const light = isLight(item.text)
      return (
        <div className="flex h-40 items-end p-3" style={{ background: item.text }}>
          <span className={`font-mono text-xs ${light ? 'text-black/75' : 'text-white/85'} break-all`}>{item.text}</span>
        </div>
      )
    }
    case 'text':
      return (
        <div className="p-4">
          <p className="fade-bottom m-0 max-h-56 overflow-hidden whitespace-pre-wrap break-words text-[17px] leading-snug tracking-[-0.01em]">{item.text}</p>
          <div className="mt-2.5 text-xs text-muted">{t('item.note')}</div>
        </div>
      )
    case 'code':
      return (
        <div className="p-3.5">
          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{langLabel(guessLang(item.text ?? ''))}</div>
          <Code code={item.text} className="fade-bottom max-h-56 overflow-hidden font-mono text-[11px] leading-relaxed" />
        </div>
      )
    case 'link':
      return <LinkPreviewCard item={item} />
    case 'audio':
      return <AudioPlayer item={item} />
    default:
      return (
        <div className="flex items-center gap-3 p-3.5">
          <span className="grid size-10 flex-none place-items-center rounded-xl bg-soft text-muted"><IconFile size={18} /></span>
          <span className="min-w-0 truncate text-sm font-medium">{item.name ?? kindName('file')}</span>
        </div>
      )
  }
}

interface Props {
  item: Item
  index: number
  entered: boolean
  fresh: boolean
  /** Levantada: menú contextual abierto o arrastrándose. */
  lifted: boolean
  drag?: { x: MotionValue<number>; y: MotionValue<number> }
  onOpen: () => void
  onPressStart: (e: ReactPointerEvent<HTMLElement>) => void
  onMenu: (el: HTMLElement) => void
  cardRef?: (el: HTMLElement | null) => void
  style?: React.CSSProperties
}

export function ItemCard({ item, index, entered, fresh, lifted, drag, onOpen, onPressStart, onMenu, cardRef, style }: Props) {
  const label = item.name ?? item.text?.slice(0, 60) ?? t('item.untitled').toLowerCase()
  return (
    <motion.article
      data-card={item.id}
      layout={drag ? false : 'position'}
      initial={entered ? (fresh ? { opacity: 0, y: -32, scale: 0.92 } : { opacity: 0, scale: 0.96 }) : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.18, ease } }}
      transition={
        entered
          ? { type: 'spring', duration: 0.4, bounce: fresh ? 0.28 : 0, layout: { type: 'spring', duration: 0.32, bounce: 0.12 } }
          : { duration: 0.32, ease, delay: Math.min(index, 12) * 0.025 }
      }
      ref={cardRef}
      style={{ ...style, zIndex: lifted ? 50 : undefined }}
    >
      <motion.div
        onPointerDown={onPressStart}
        onContextMenu={(e) => {
          e.preventDefault()
          onMenu(e.currentTarget)
        }}
        animate={{ scale: lifted ? 1.04 : 1 }}
        transition={{ type: 'spring', duration: 0.28, bounce: 0.3 }}
        style={drag ? { x: drag.x, y: drag.y } : undefined}
        className={`relative overflow-hidden rounded-[20px] bg-card transition-shadow duration-300 ${
          lifted
            ? 'shadow-[0_0_0_1px_var(--line),0_24px_48px_rgb(0_0_0/0.45)]'
            : fresh
              ? 'shadow-[0_0_0_2px_var(--accent),0_0_0_7px_color-mix(in_srgb,var(--accent)_22%,transparent)] duration-[1200ms]'
              : 'shadow-[0_0_0_1px_var(--line)]'
        }`}
      >
        <motion.div layoutId={`media-${item.id}`} transition={{ type: 'spring', duration: 0.34, bounce: 0.08 }} className="overflow-hidden rounded-[20px]">
          <Body item={item} />
        </motion.div>
        {fresh && <span className="tag pointer-events-none absolute left-2.5 top-2.5 z-[3] bg-accent text-on-accent">{t('item.fresh')}</span>}
        <button className="absolute inset-0 z-[1] block size-full rounded-[20px] border-0 bg-transparent p-0 focus-visible:outline-offset-[-2px]" aria-label={t('item.openNamed', { name: label })} onClick={onOpen} />
      </motion.div>
    </motion.article>
  )
}

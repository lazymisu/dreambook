import { motion } from 'motion/react'
import { useRef, useState } from 'react'
import { IconFile, IconLink, IconPause, IconPlay } from './icons'
import { formatTime, hostname, isLight, waveBars } from './kinds'
import { isGif, useSource } from './media'
import type { Item } from './types'

export function Wave({ seed, progress = 0, bars = 22, height = 22 }: { seed: string; progress?: number; bars?: number; height?: number }) {
  return (
    <div className="flex items-center gap-[2px] overflow-hidden" style={{ height }} aria-hidden>
      {waveBars(seed, bars).map((h, i) => (
        <span
          key={i}
          className={`w-[3px] flex-none rounded-full transition-colors duration-200 ${i / bars < progress ? 'bg-accent' : 'bg-fg/25'}`}
          style={{ height: `${h * 100}%` }}
        />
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
    <div className={`relative z-[2] flex items-center ${large ? 'w-full max-w-md flex-col gap-8' : 'gap-3 p-3.5'}`}>
      <button
        aria-label={playing ? 'Pausar' : `Reproducir ${item.name ?? 'sonido'}`}
        className={`press grid flex-none place-items-center rounded-full border-0 bg-accent text-on-accent ${large ? 'size-20' : 'size-10'}`}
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
          {item.name ?? 'Sonido'}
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

function VideoThumb({ src }: { src?: string }) {
  const [duration, setDuration] = useState<number>()
  return (
    <div className="relative">
      <video className="block h-auto w-full" src={src} muted playsInline preload="metadata" onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)} />
      <span className="tag absolute bottom-2 left-2 flex items-center gap-1.5">
        <IconPlay size={9} />
        {formatTime(duration) || 'VIDEO'}
      </span>
    </div>
  )
}

function Body({ item }: { item: Item }) {
  const src = useSource(item)
  switch (item.kind) {
    case 'image':
      return (
        <div className="relative">
          <img className="block h-auto min-h-16 w-full bg-soft" src={src} alt={item.name ?? 'Imagen guardada'} loading="lazy" referrerPolicy="no-referrer" draggable={false} />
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
          <div className="mt-2.5 text-xs text-muted">Nota</div>
        </div>
      )
    case 'code':
      return (
        <div className="p-3.5">
          <div className="mb-1.5 font-mono text-[10px] tracking-[0.1em] text-muted">CÓDIGO</div>
          <pre className="fade-bottom m-0 max-h-56 overflow-hidden whitespace-pre-wrap break-words font-mono text-[11px] leading-relaxed text-fg/80">{item.text}</pre>
        </div>
      )
    case 'link': {
      const url = new URL(item.text!)
      return (
        <div className="p-3.5">
          <div className="flex items-center gap-2 text-xs text-muted">
            <IconLink size={14} />
            {hostname(item.text)}
          </div>
          <div className="mt-2 line-clamp-3 break-words text-[15px] font-medium leading-snug">
            {decodeURIComponent(url.pathname + url.search).replace(/^\/$/, '') || hostname(item.text)}
          </div>
        </div>
      )
    }
    case 'audio':
      return <AudioPlayer item={item} />
    default:
      return (
        <div className="flex items-center gap-3 p-3.5">
          <span className="grid size-10 flex-none place-items-center rounded-xl bg-soft text-muted"><IconFile size={18} /></span>
          <span className="min-w-0 truncate text-sm font-medium">{item.name ?? 'Archivo'}</span>
        </div>
      )
  }
}

interface Props {
  item: Item
  index: number
  entered: boolean
  fresh: boolean
  onOpen: () => void
}

const ease = [0.23, 1, 0.32, 1] as const

export function ItemCard({ item, index, entered, fresh, onOpen }: Props) {
  const label = item.name ?? item.text?.slice(0, 60) ?? 'elemento'
  return (
    <motion.article
      layout="position"
      initial={entered ? (fresh ? { opacity: 0, y: -40, scale: 0.92 } : { opacity: 0, scale: 0.96 }) : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.24, ease } }}
      transition={
        entered
          ? { type: 'spring', duration: 0.5, bounce: fresh ? 0.25 : 0, layout: { duration: 0.35, ease } }
          : { duration: 0.5, ease, delay: Math.min(index, 14) * 0.04 }
      }
      className={`relative overflow-hidden rounded-[20px] bg-card transition-shadow duration-[1200ms] ${
        fresh ? 'shadow-[0_0_0_2px_var(--accent),0_0_0_7px_color-mix(in_srgb,var(--accent)_22%,transparent)]' : 'shadow-[0_0_0_1px_var(--line)]'
      }`}
    >
      <motion.div layoutId={`media-${item.id}`} className="overflow-hidden rounded-[20px]">
        <Body item={item} />
      </motion.div>
      {fresh && <span className="tag pointer-events-none absolute left-2.5 top-2.5 z-[3] bg-accent text-on-accent">NUEVO</span>}
      <button className="absolute inset-0 z-[1] block size-full rounded-[20px] border-0 bg-transparent p-0 focus-visible:outline-offset-[-2px]" aria-label={`Abrir ${label}`} onClick={onOpen} />
    </motion.article>
  )
}

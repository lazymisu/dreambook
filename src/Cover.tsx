// Portadas de tablero y miniaturas por tipo (inicio y búsqueda).
import { IconFile, IconPlus } from './icons'
import { Wave } from './ItemCard'
import { hostname } from './kinds'
import { useSource } from './media'
import type { Item } from './types'

export function CoverCell({ item, className = '' }: { item: Item; className?: string }) {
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

export function Cover({ items }: { items: Item[] }) {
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

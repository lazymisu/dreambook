import { useEffect, useState } from 'react'
import type { Item } from './types'

export function useSource(item: Item) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!item.blob) return setUrl(item.text)
    const objectUrl = URL.createObjectURL(item.blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [item])
  return url
}

export const canCopy = (item: Item) => !item.blob || item.kind === 'image'

export async function copyItem(item: Item) {
  if (!item.blob) return navigator.clipboard.writeText(item.text ?? '')
  // Los navegadores solo garantizan PNG al escribir imágenes en el portapapeles.
  if (item.kind !== 'image') throw new Error('Este tipo no se puede copiar')
  const png = (async () => {
    const bitmap = await createImageBitmap(item.blob!)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
    return new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail()), 'image/png'))
  })()
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
}

/** `full` es la vista de detalle; sin él se muestra la miniatura de la cuadrícula. */
export function Content({ item, full = false }: { item: Item; full?: boolean }) {
  const src = useSource(item)
  switch (item.kind) {
    case 'color':
      return (
        <div className="swatch" style={{ background: item.text }}>
          <span>{item.text}</span>
        </div>
      )
    case 'code':
      return <pre className={full ? undefined : 'excerpt'}><code>{item.text}</code></pre>
    case 'text':
      return <p className={full ? 'note' : 'note excerpt'}>{item.text}</p>
    case 'image':
      return <img src={src} alt={item.name ?? 'Imagen guardada'} loading="lazy" referrerPolicy="no-referrer" />
    case 'video':
      return full ? (
        <video src={src} controls playsInline preload="metadata" />
      ) : (
        <div className="video-thumb">
          <video src={src} muted playsInline preload="metadata" />
          <span aria-hidden>▶</span>
        </div>
      )
    case 'audio':
      return (
        <div className="audio">
          <span>♪ {item.name ?? 'Sonido'}</span>
          <audio src={src} controls preload="metadata" />
        </div>
      )
    case 'link':
      return (
        <div className="link">
          <strong>{new URL(item.text!).hostname.replace(/^www\./, '')}</strong>
          <span>{item.text}</span>
        </div>
      )
    default:
      return (
        <div className="link">
          <strong>{item.name ?? 'Archivo'}</strong>
          <span>Archivo</span>
        </div>
      )
  }
}

export function ItemCard({ item, onOpen }: { item: Item; onOpen: () => void }) {
  const label = item.name ?? item.text?.slice(0, 60) ?? 'elemento'
  return (
    <article className="card">
      <Content item={item} />
      <button className="card-open" aria-label={`Abrir ${label}`} onClick={onOpen} />
    </article>
  )
}

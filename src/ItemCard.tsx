import { useEffect, useState } from 'react'
import type { Item } from './types'

function useSource(item: Item) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!item.blob) return setUrl(item.text)
    const objectUrl = URL.createObjectURL(item.blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [item])
  return url
}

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

function Content({ item }: { item: Item }) {
  const src = useSource(item)
  switch (item.kind) {
    case 'color':
      return (
        <div className="swatch" style={{ background: item.text }}>
          <span>{item.text}</span>
        </div>
      )
    case 'code':
      return <pre><code>{item.text}</code></pre>
    case 'text':
      return <p className="note">{item.text}</p>
    case 'image':
      return <img src={src} alt={item.name ?? 'Imagen guardada'} loading="lazy" referrerPolicy="no-referrer" />
    case 'video':
      return <video src={src} controls playsInline preload="metadata" />
    case 'audio':
      return (
        <div className="audio">
          <span>♪ {item.name ?? 'Sonido'}</span>
          <audio src={src} controls preload="metadata" />
        </div>
      )
    case 'link':
      return (
        <a className="link" href={item.text} target="_blank" rel="noreferrer">
          <strong>{new URL(item.text!).hostname.replace(/^www\./, '')}</strong>
          <span>{item.text}</span>
        </a>
      )
    default:
      return (
        <a className="link" href={src} download={item.name}>
          <strong>{item.name ?? 'Archivo'}</strong>
          <span>Descargar</span>
        </a>
      )
  }
}

interface Props {
  item: Item
  onCopy: () => void
  onDelete: () => void
}

export function ItemCard({ item, onCopy, onDelete }: Props) {
  const canCopy = !item.blob || item.kind === 'image'
  return (
    <article className="card">
      <Content item={item} />
      <div className="actions">
        {canCopy && <button onClick={onCopy}>Copiar</button>}
        <button onClick={onDelete}>Borrar</button>
      </div>
    </article>
  )
}

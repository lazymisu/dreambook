import { useEffect, useRef, useState } from 'react'
import type { Item } from './types'

/** URL utilizable para el contenido: blob local o la URL remota guardada. */
export function useSource(item?: Item) {
  // Al releer de IndexedDB el Blob es otro objeto aunque sea el mismo archivo: se compara por contenido.
  const key = item ? `${item.id}|${item.blob?.size ?? ''}|${item.blob?.type ?? ''}|${item.text ?? ''}` : ''
  const current = useRef(item)
  current.current = item
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    const it = current.current
    if (!it?.blob) return setUrl(it?.text)
    const objectUrl = URL.createObjectURL(it.blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [key])
  return url
}

export const isGif = (item: Item) => item.blob?.type === 'image/gif' || /\.gif(\?|#|$)/i.test(item.text ?? '')

const hex = (n: number) => n.toString(16).padStart(2, '0')

/** Colores dominantes de una imagen. Las imágenes remotas sin CORS no se pueden leer: devuelve []. */
export async function extractPalette(src: string, count = 4): Promise<string[]> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = src
  await img.decode()
  const size = 48
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, size, size)
  const data = ctx.getImageData(0, 0, size, size).data
  const buckets = new Map<number, { r: number; g: number; b: number; n: number }>()
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]]
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const s = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0 }
    s.r += r; s.g += g; s.b += b; s.n++
    buckets.set(key, s)
  }
  const picked: [number, number, number][] = []
  for (const s of [...buckets.values()].sort((a, b) => b.n - a.n)) {
    const c: [number, number, number] = [s.r / s.n, s.g / s.n, s.b / s.n]
    if (picked.every((p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > 56)) picked.push(c)
    if (picked.length === count) break
  }
  return picked.map((c) => `#${c.map((v) => hex(Math.round(v))).join('')}`)
}

export function usePalette(item: Item, src?: string) {
  const kind = item.kind
  const [colors, setColors] = useState<string[]>([])
  useEffect(() => {
    setColors([])
    if (kind !== 'image' || !src) return
    let alive = true
    extractPalette(src).then((c) => alive && setColors(c), () => {})
    return () => {
      alive = false
    }
  }, [kind, src])
  return colors
}

/** Cantidad de páginas de un PDF (aproximada, sin cargar una librería). */
export async function pdfPages(blob: Blob): Promise<number | undefined> {
  if (blob.type !== 'application/pdf' || blob.size > 30_000_000) return undefined
  const text = new TextDecoder('latin1').decode(await blob.arrayBuffer())
  const n = text.match(/\/Type\s*\/Page(?![a-z])/g)?.length
  return n || undefined
}

export function formatBytes(n?: number) {
  if (!n) return ''
  const units = ['B', 'KB', 'MB', 'GB']
  let i = 0
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000
    i++
  }
  return `${n.toLocaleString('es', { maximumFractionDigits: n < 10 && i ? 1 : 0 })} ${units[i]}`
}

/** Extensión legible: de la URL o del tipo MIME. */
export function extension(item: { name?: string; text?: string; blob?: Blob }) {
  const fromName = (item.name ?? item.text ?? '').match(/\.([a-z0-9]{2,5})(?:[?#]|$)/i)?.[1]
  return (fromName ?? item.blob?.type.split('/')[1]?.replace('jpeg', 'jpg').replace('svg+xml', 'svg') ?? '').toUpperCase()
}

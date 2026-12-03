import { useEffect, useState } from 'react'
import type { Item } from './types'

/** URL utilizable para el contenido: blob local o la URL remota guardada. */
export function useSource(item?: Item) {
  const blob = item?.blob
  const text = item?.text
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(text)
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob, text])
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

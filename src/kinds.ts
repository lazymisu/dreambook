import type { ItemKind } from './types'

export const KIND: Record<ItemKind, { one: string; many: string; saved: string }> = {
  image: { one: 'Imagen', many: 'Imágenes', saved: 'Imagen guardada' },
  video: { one: 'Video', many: 'Videos', saved: 'Video guardado' },
  audio: { one: 'Sonido', many: 'Sonidos', saved: 'Sonido guardado' },
  color: { one: 'Color', many: 'Colores', saved: 'Color guardado' },
  code: { one: 'Código', many: 'Código', saved: 'Código guardado' },
  text: { one: 'Nota', many: 'Notas', saved: 'Nota guardada' },
  link: { one: 'Enlace', many: 'Enlaces', saved: 'Enlace guardado' },
  file: { one: 'Archivo', many: 'Archivos', saved: 'Archivo guardado' },
}

export const KIND_ORDER: ItemKind[] = ['image', 'video', 'color', 'text', 'code', 'link', 'audio', 'file']

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
export function timeAgo(t: number) {
  const s = (t - Date.now()) / 1000
  const steps: [number, Intl.RelativeTimeFormatUnit][] = [[60, 'second'], [60, 'minute'], [24, 'hour'], [30, 'day'], [12, 'month']]
  let v = s
  for (const [size, unit] of steps) {
    if (Math.abs(v) < size) return unit === 'second' ? 'hace un momento' : rtf.format(Math.round(v), unit)
    v /= size
  }
  return rtf.format(Math.round(v), 'year')
}

export function hostname(url?: string) {
  try {
    return new URL(url ?? '').hostname.replace(/^www\./, '')
  } catch {
    return url ?? ''
  }
}

export function formatTime(sec?: number) {
  if (sec === undefined || !Number.isFinite(sec)) return ''
  const s = Math.round(sec)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Alturas pseudoaleatorias estables para la forma de onda de un sonido. */
export function waveBars(seed: string, n: number) {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return Array.from({ length: n }, () => {
    h = (h * 1103515245 + 12345) >>> 0
    return 0.25 + ((h >>> 16) % 1000) / 1333
  })
}

let probe: CanvasRenderingContext2D | null | undefined
/** Indica si un color CSS es claro, para elegir el color del texto encima. */
export function isLight(color?: string) {
  if (!color) return false
  probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!probe) return false
  probe.clearRect(0, 0, 1, 1)
  probe.fillStyle = '#000'
  probe.fillStyle = color
  probe.fillRect(0, 0, 1, 1)
  const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
  return 0.299 * r + 0.587 * g + 0.114 * b > 150
}

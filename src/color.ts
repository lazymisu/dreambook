// Conversión y utilidades de color para la vista de detalle.
import { t } from './i18n'

export type RGB = [number, number, number]

let ctx: CanvasRenderingContext2D | null | undefined
/** Cualquier color CSS a RGB 0–255 (el navegador hace el trabajo). */
export function toRgb(color: string): RGB | null {
  ctx ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.clearRect(0, 0, 1, 1)
  ctx.fillStyle = '#000'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return [r, g, b]
}

const h2 = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0')
export const hex = ([r, g, b]: RGB) => `#${h2(r)}${h2(g)}${h2(b)}`.toUpperCase()

export function hsl([r, g, b]: RGB): [number, number, number] {
  const [R, G, B] = [r / 255, g / 255, b / 255]
  const max = Math.max(R, G, B)
  const min = Math.min(R, G, B)
  const l = (max + min) / 2
  const d = max - min
  if (!d) return [0, 0, l]
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4
  return [(h * 60 + 360) % 360, s, l]
}

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

export function oklab([r, g, b]: RGB): [number, number, number] {
  const [R, G, B] = [lin(r / 255), lin(g / 255), lin(b / 255)]
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B)
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B)
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab([L, a, b]: [number, number, number]): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const R = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
  const G = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
  const B = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
  return [R, G, B].map((c) => Math.round(Math.min(1, Math.max(0, gam(c))) * 255)) as RGB
}

const fix = (n: number, d = 0) => Number(n.toFixed(d)).toString()

/** Formatos para copiar. */
export function formats(rgb: RGB) {
  const [h, s, l] = hsl(rgb)
  const [L, a, b] = oklab(rgb)
  const C = Math.hypot(a, b)
  const H = (Math.atan2(b, a) * 180) / Math.PI
  return [
    `rgb(${rgb.join(' ')})`,
    `hsl(${fix(h)} ${fix(s * 100)}% ${fix(l * 100)}%)`,
    `oklch(${fix(L, 2)} ${fix(C, 2)} ${fix(C < 0.005 ? 0 : (H + 360) % 360)})`,
  ]
}

/** Cinco tonos alrededor del color (el del medio es él mismo). */
export function tones(rgb: RGB): string[] {
  const [L, a, b] = oklab(rgb)
  return [0.22, 0.11, 0, -0.11, -0.22].map((d) => {
    if (!d) return hex(rgb)
    const nl = Math.min(0.97, Math.max(0.12, L + d))
    // Cerca del blanco o del negro el croma se reduce para no salirse de sRGB.
    const k = 1 - Math.max(0, Math.abs(nl - 0.55) - 0.25) * 1.6
    return hex(fromOklab([nl, a * k, b * k]))
  })
}

type Hue = 'white' | 'black' | 'gray' | 'red' | 'brown' | 'orange' | 'yellow' | 'green' | 'turquoise' | 'blue' | 'violet' | 'pink'
type Mod = 'light' | 'dark' | 'muted' | 'vivid'
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Nombre aproximado en el idioma activo, sin pretender ser exacto. */
export function colorName(rgb: RGB) {
  const [h, s, l] = hsl(rgb)
  const named = (hue: Hue, mod?: Mod) => {
    const base = t(`colors.${hue}`)
    if (!mod) return base
    const m = t(`colors.${mod}`)
    // El orden cambia por idioma ("Azul claro" / "Light blue"): se pasan ambas formas de cada palabra.
    return t('colors.withMod', { Base: cap(base), base: base.toLowerCase(), Mod: cap(m), mod: m })
  }
  if (l > 0.94) return named('white')
  if (l < 0.08) return named('black')
  if (s < 0.12) return named('gray', l > 0.7 ? 'light' : l < 0.3 ? 'dark' : undefined)
  const hue: Hue =
    h < 15 || h >= 345 ? 'red' : h < 40 ? (l < 0.42 ? 'brown' : 'orange') : h < 65 ? 'yellow' : h < 170 ? 'green' : h < 195 ? 'turquoise' : h < 255 ? 'blue' : h < 290 ? 'violet' : 'pink'
  const mod: Mod | undefined = l > 0.72 ? 'light' : l < 0.3 ? 'dark' : s < 0.35 ? 'muted' : s > 0.8 ? 'vivid' : undefined
  return named(hue, mod)
}

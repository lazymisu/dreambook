import type { Draft, ItemKind } from './types'

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const NUM = String.raw`-?(?:\d+\.?\d*|\.\d+)(?:%|deg|turn|rad)?`
const COLOR_FN = new RegExp(
  String.raw`^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(\s*${NUM}(?:\s*[,\s/]\s*${NUM}){2,3}\s*\)$`,
  'i',
)

export function parseColor(input: string): string | null {
  const value = input.trim().replace(/;$/, '')
  return HEX.test(value) || COLOR_FN.test(value) ? value : null
}

export function parseUrl(input: string): URL | null {
  const value = input.trim()
  if (!/^https?:\/\/\S+$/i.test(value)) return null
  try {
    return new URL(value)
  } catch {
    return null
  }
}

/**
 * La URL tal cual si es http(s); si no, nada. Se usa antes de ponerla en un src/href o abrirla:
 * un .zip importado o un vault editado a mano podría traer `javascript:` u otros esquemas.
 */
export const safeUrl = (value?: string | null) => (value && parseUrl(value) ? value.trim() : undefined)

export function kindFromUrl(url: URL): ItemKind {
  const path = url.pathname.toLowerCase()
  if (/\.(png|jpe?g|gif|webp|avif|svg)$/.test(path)) return 'image'
  if (/\.(mp4|webm|mov|m4v)$/.test(path)) return 'video'
  if (/\.(mp3|wav|ogg|m4a|aac|flac)$/.test(path)) return 'audio'
  return 'link'
}

export function kindFromMime(mime: string): ItemKind {
  const [type] = mime.split('/')
  return type === 'image' || type === 'video' || type === 'audio' ? type : 'file'
}

export function looksLikeCode(input: string): boolean {
  const text = input.trim()
  // Señales fuertes: una sola basta.
  if (/^(```|<!doctype html|<\?xml|#!\/)/i.test(text)) return true
  if (/^<([a-z][\w-]*)(\s[^>]*)?>[\s\S]*<\/\1>$/i.test(text)) return true
  if (/^[[{][\s\S]*[\]}]$/.test(text)) {
    try {
      JSON.parse(text)
      return true
    } catch {
      /* no es JSON; seguimos con las demás señales */
    }
  }
  const signals = [
    /^\s*(const|let|var)\s+[\w{[][^=\n]*=/m,
    /^\s*(export\s+)?(default\s+)?(async\s+)?(function|class|interface|type|enum|struct|func|fn|def)\s+\w+\s*[({<=:]/m,
    /^\s*(import\s+[\w{*].*from\s+['"]|from\s+\S+\s+import\s|import\s+[\w.]+;?$|#include\s*[<"])/m,
    /[;{}]\s*$/m,
    /=>|===|!==|&&|\|\||::|->/,
    /^\s*(return|if\s*\(|for\s*\(|while\s*\()/m,
    /\w+\.\w+\(.*\)/,
    /^\s*[\w.#:-][^{\n]*\{\s*$[\s\S]*^\s*[\w-]+\s*:\s*[^;\n]+;/m,
    /\bSELECT\b[\s\S]+\bFROM\b/,
    /^\s*(\$\s+)?(npm|npx|git|docker|pip|brew|curl|cd)\s+\S+/m,
  ]
  return signals.filter((re) => re.test(text)).length >= 2
}

export function draftFromText(input: string): Draft | null {
  const text = input.trim()
  if (!text) return null
  const color = parseColor(text)
  if (color) return { kind: 'color', text: color }
  const url = parseUrl(text)
  if (url) return { kind: kindFromUrl(url), text: url.href }
  if (looksLikeCode(text)) {
    // Se conserva la sangría; solo se quitan las líneas vacías de los extremos.
    const code = input.replace(/^\s*\n/, '').trimEnd()
    return { kind: 'code', text: code.replace(/^```\w*\n/, '').replace(/\n```$/, '') }
  }
  return { kind: 'text', text }
}

export function draftFromBlob(blob: Blob, name?: string): Draft {
  return { kind: kindFromMime(blob.type), blob, name }
}

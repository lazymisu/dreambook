import { draftFromBlob, draftFromText, parseUrl } from './detect'
import { isTauri } from './platform'
import type { Draft } from './types'

/**
 * Al copiar un GIF desde una web llega como PNG estático; recuperamos la URL original del primer <img>.
 * Se lee el atributo con una expresión regular en vez de interpretar el HTML del portapapeles.
 */
export function gifUrlFromHtml(html: string): string | null {
  const src = html?.match(/<img\b[^>]*?\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)
  const value = src ? (src[1] ?? src[2] ?? src[3]).replace(/&amp;/g, '&') : ''
  const url = parseUrl(value)
  return url?.pathname.toLowerCase().endsWith('.gif') ? url.href : null
}

/** Sirve tanto para el evento paste como para drop. Debe llamarse de forma síncrona. */
export function draftsFromTransfer(data: DataTransfer): Draft[] {
  const gif = gifUrlFromHtml(data.getData('text/html'))
  if (gif) return [{ kind: 'image', text: gif }]

  const files = Array.from(data.files)
  if (files.length) return files.map((f) => draftFromBlob(f, f.name))

  const uris = data
    .getData('text/uri-list')
    .split(/\r?\n/)
    .filter((l) => l && !l.startsWith('#'))
  const text = uris[0] ?? data.getData('text/plain')
  const draft = draftFromText(text)
  return draft ? [draft] : []
}

/** Para "Pegar" desde el menú o el botón (API asíncrona del portapapeles). */
export async function draftsFromClipboard(): Promise<Draft[]> {
  if (!isTauri()) return fromWebClipboard()
  // WKWebView pide un gesto extra y WebKitGTK no lee imágenes: si falla o no trae nada, usamos el plugin.
  const drafts = await fromWebClipboard().catch(() => [])
  return drafts.length ? drafts : fromTauriClipboard()
}

async function fromWebClipboard(): Promise<Draft[]> {
  if (!navigator.clipboard?.read) {
    const draft = draftFromText(await navigator.clipboard.readText())
    return draft ? [draft] : []
  }
  const drafts: Draft[] = []
  for (const entry of await navigator.clipboard.read()) {
    const read = async (type: string) => (entry.types.includes(type) ? (await entry.getType(type)).text() : '')
    const gif = gifUrlFromHtml(await read('text/html'))
    const media = entry.types.find((t) => /^(image|video|audio)\//.test(t))
    if (gif) drafts.push({ kind: 'image', text: gif })
    else if (media) drafts.push(draftFromBlob(await entry.getType(media)))
    else {
      const draft = draftFromText(await read('text/plain'))
      if (draft) drafts.push(draft)
    }
  }
  return drafts
}

/** Respaldo de escritorio: el portapapeles del sistema vía plugin (imagen en RGBA o texto). */
async function fromTauriClipboard(): Promise<Draft[]> {
  const { readImage, readText } = await import('@tauri-apps/plugin-clipboard-manager')
  const image = await readImage().catch(() => null)
  if (image) {
    const [{ width, height }, rgba] = await Promise.all([image.size(), image.rgba()])
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0)
    const png = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
    if (png) return [draftFromBlob(png)]
  }
  const draft = draftFromText(await readText().catch(() => ''))
  return draft ? [draft] : []
}

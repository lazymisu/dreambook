import { draftFromBlob, draftFromText, parseUrl } from './detect'
import type { Draft } from './types'

/** Al copiar un GIF desde una web llega como PNG estático; recuperamos la URL original. */
function gifUrlFromHtml(html: string): string | null {
  if (!html) return null
  const src = new DOMParser().parseFromString(html, 'text/html').querySelector('img')?.getAttribute('src')
  const url = src ? parseUrl(src) : null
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

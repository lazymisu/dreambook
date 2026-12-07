import { readBlob } from './db'
import { t } from './i18n'
import { hostname, kindName } from './kinds'
import { hasContent, mimeOf } from './media'
import type { Item } from './types'

export const canCopy = (item: Item) => !hasContent(item) || item.kind === 'image'

export async function copyItem(item: Item) {
  if (!hasContent(item)) return navigator.clipboard.writeText(item.text ?? '')
  if (item.kind !== 'image') throw new Error(t('item.cantCopyKind'))
  // Los navegadores solo garantizan PNG al escribir imágenes en el portapapeles.
  const png = (async () => {
    const blob = await readBlob(item)
    if (!blob) throw new Error(t('item.noContent'))
    const bitmap = await createImageBitmap(blob)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
    return new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail()), 'image/png'))
  })()
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
}

export const canShare = typeof navigator !== 'undefined' && 'share' in navigator

export async function shareItem(item: Item) {
  if (hasContent(item)) {
    const blob = await readBlob(item)
    if (!blob) throw new Error(t('item.noContent'))
    const file = new File([blob], item.name ?? 'dreambook', { type: mimeOf(item) || blob.type })
    if (navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] })
    throw new Error(t('item.cantShareFile'))
  }
  if (/^https?:/.test(item.text ?? '')) return navigator.share({ url: item.text, title: hostname(item.text) })
  return navigator.share({ text: item.text })
}

/** Título legible de un elemento. */
export function itemTitle(item: Item) {
  if (item.name) return item.name
  if (item.kind === 'link' || (item.text && /^https?:/.test(item.text))) return hostname(item.text)
  if (item.kind === 'color') return item.text ?? kindName('color')
  return item.text?.split('\n')[0].slice(0, 80) || t('item.untitled')
}

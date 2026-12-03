import type { LinkPreview } from './types'

/** Pide la vista previa a la función /api/preview. `null` = no hay; lanza si no hay red. */
export async function fetchPreview(url: string): Promise<LinkPreview | null> {
  const res = await fetch(`/api/preview?url=${encodeURIComponent(url)}`)
  if (res.status >= 500) throw new Error('sin servicio')
  if (!res.ok || !/json/.test(res.headers.get('content-type') ?? '')) return null
  const data = (await res.json().catch(() => ({}))) as LinkPreview & { error?: string }
  const { title, description, image, site, icon } = data
  return title || image ? { title, description, image, site, icon } : null
}

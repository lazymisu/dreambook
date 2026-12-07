import { isTauri } from './platform'
import { getSettings } from './settings'
import { parsePreview } from './shared/preview'
import type { LinkPreview } from './types'

const pick = ({ title, description, image, site, icon }: LinkPreview): LinkPreview | null =>
  title || image ? { title, description, image, site, icon } : null

/** Vista previa de un enlace. `null` = no hay; lanza si no hay red. */
export async function fetchPreview(url: string): Promise<LinkPreview | null> {
  // Desactivadas en Ajustes: como si no hubiera red, así se piden si se vuelven a activar.
  if (!getSettings().linkPreviews) throw new Error('vistas previas desactivadas')
  if (isTauri()) return fetchDirect(url)
  // En la web, CORS impide leer otras páginas: lo hace la función /api/preview.
  const res = await fetch(`/api/preview?url=${encodeURIComponent(url)}`)
  if (res.status >= 500) throw new Error('sin servicio')
  if (!res.ok || !/json/.test(res.headers.get('content-type') ?? '')) return null
  const data = (await res.json().catch(() => ({}))) as LinkPreview & { error?: string }
  return pick(data)
}

/** Escritorio: el plugin http de Tauri no tiene CORS, así que leemos la página aquí mismo. */
async function fetchDirect(url: string): Promise<LinkPreview | null> {
  const target = new URL(url)
  if (!/^https?:$/.test(target.protocol)) return null
  const { fetch } = await import('@tauri-apps/plugin-http')
  const res = await fetch(target.href, {
    signal: AbortSignal.timeout(8000),
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; DreambookPreview/1.0)', accept: 'text/html,application/xhtml+xml' },
  })
  if (!res.ok || !/html/i.test(res.headers.get('content-type') ?? '')) return null
  // Tras redirecciones, las rutas relativas se resuelven contra la URL final.
  return pick(parsePreview(await res.text(), new URL(res.url || target.href)))
}

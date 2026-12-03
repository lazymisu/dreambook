// Vista previa de enlaces (Open Graph). Función de Vercel: GET /api/preview?url=…
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

export interface Preview {
  title?: string
  description?: string
  image?: string
  site?: string
  icon?: string
}

const PRIVATE = [
  /^0\./, /^10\./, /^127\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^::1?$/, /^f[cd]/i, /^fe80/i, /^::ffff:/i,
]

/** Solo http(s) a hosts públicos, para no convertir la función en un proxy hacia redes internas. */
async function isPublic(url: URL) {
  if (!/^https?:$/.test(url.protocol) || url.username || url.password) return false
  if (url.port && !['80', '443'].includes(url.port)) return false
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (/^(localhost|.*\.(local|internal|localhost))$/i.test(host)) return false
  const addresses = isIP(host) ? [host] : (await lookup(host, { all: true })).map((a) => a.address)
  return addresses.length > 0 && addresses.every((a) => !PRIVATE.some((re) => re.test(a)))
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const decode = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(\w+);/g, (m, n) => ENTITIES[n.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim()

function attrs(tag: string) {
  const out: Record<string, string> = {}
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? ''
  return out
}

export function parsePreview(html: string, base: URL): Preview {
  const head = html.slice(0, html.search(/<\/head>/i) + 1 || 300_000)
  const meta: Record<string, string> = {}
  for (const [tag] of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(tag)
    const key = (a.property ?? a.name ?? '').toLowerCase()
    if (key && a.content && !(key in meta)) meta[key] = decode(a.content)
  }
  let icon: string | undefined
  for (const [tag] of head.matchAll(/<link\b[^>]*>/gi)) {
    const a = attrs(tag)
    if (/\b(icon|apple-touch-icon)\b/i.test(a.rel ?? '') && a.href) {
      icon = a.href
      if (/apple-touch-icon/i.test(a.rel)) break
    }
  }
  const abs = (u?: string) => {
    if (!u) return undefined
    try {
      const r = new URL(decode(u), base)
      return /^https?:$/.test(r.protocol) ? r.href : undefined
    } catch {
      return undefined
    }
  }
  const titleTag = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  const clip = (s: string | undefined, n: number) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : s)
  return {
    title: clip(meta['og:title'] ?? meta['twitter:title'] ?? (titleTag ? decode(titleTag) : undefined), 200),
    description: clip(meta['og:description'] ?? meta['twitter:description'] ?? meta.description, 300),
    image: abs(meta['og:image'] ?? meta['og:image:url'] ?? meta['twitter:image'] ?? meta['twitter:image:src']),
    site: clip(meta['og:site_name'], 80),
    icon: abs(icon) ?? abs('/favicon.ico'),
  }
}

async function readHead(res: Response, limit = 600_000) {
  const reader = res.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let size = 0
  while (size < limit) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
    if (new TextDecoder().decode(value).match(/<\/head>/i)) break
  }
  await reader.cancel().catch(() => {})
  const all = new Uint8Array(size)
  let off = 0
  for (const c of chunks) {
    all.set(c, off)
    off += c.length
  }
  return new TextDecoder().decode(all)
}

const json = (body: unknown, status = 200, cache = 'public, max-age=3600, s-maxage=86400') =>
  Response.json(body, { status, headers: { 'cache-control': cache } })

export async function GET(request: Request) {
  let url: URL
  try {
    url = new URL(new URL(request.url).searchParams.get('url') ?? '')
  } catch {
    return json({ error: 'url inválida' }, 400, 'no-store')
  }
  try {
    for (let hop = 0; hop < 4; hop++) {
      if (!(await isPublic(url))) return json({ error: 'url no permitida' }, 400, 'no-store')
      const res = await fetch(url, {
        redirect: 'manual',
        signal: AbortSignal.timeout(6000),
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; DreambookPreview/1.0; +https://dreambook-tau.vercel.app)', accept: 'text/html,application/xhtml+xml' },
      })
      const location = res.headers.get('location')
      if (res.status >= 300 && res.status < 400 && location) {
        url = new URL(location, url)
        continue
      }
      if (!res.ok) return json({}, 200, 'public, max-age=600, s-maxage=3600')
      if (!/html/i.test(res.headers.get('content-type') ?? '')) {
        await res.body?.cancel()
        return json({})
      }
      return json(parsePreview(await readHead(res), url))
    }
    return json({})
  } catch {
    return json({ error: 'no se pudo leer' }, 502, 'no-store')
  }
}

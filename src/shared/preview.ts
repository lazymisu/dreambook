// Lee la vista previa (Open Graph) de una página. Lo comparten la función de Vercel
// (api/preview.ts) y la app de escritorio, que hace el fetch ella misma.

export interface Preview {
  title?: string
  description?: string
  image?: string
  site?: string
  icon?: string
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

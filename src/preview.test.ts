import { describe, expect, it } from 'vitest'
import { parsePreview } from './shared/preview'

const base = new URL('https://ejemplo.com/post/1')

describe('vista previa de enlaces', () => {
  it('lee Open Graph y resuelve rutas relativas', () => {
    const html = `<html><head><title>Fallback</title>
      <meta property="og:title" content="Casas de cal &amp; arcilla">
      <meta content='Una descripción' name="description">
      <meta property="og:image" content="/img/portada.jpg">
      <meta property="og:site_name" content="Ejemplo">
      <link rel="icon" href="/favicon.png"></head><body></body></html>`
    expect(parsePreview(html, base)).toEqual({
      title: 'Casas de cal & arcilla',
      description: 'Una descripción',
      image: 'https://ejemplo.com/img/portada.jpg',
      site: 'Ejemplo',
      icon: 'https://ejemplo.com/favicon.png',
    })
  })
  it('usa <title> y descarta esquemas raros', () => {
    const p = parsePreview('<head><title> Hola\n mundo </title><meta property="og:image" content="javascript:alert(1)"></head>', base)
    expect(p.title).toBe('Hola mundo')
    expect(p.image).toBeUndefined()
  })
})

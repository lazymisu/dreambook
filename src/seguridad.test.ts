import { describe, expect, it } from 'vitest'
import { gifUrlFromHtml } from './capture'
import { safeUrl } from './detect'

describe('safeUrl', () => {
  it('deja pasar http y https', () => {
    expect(safeUrl('https://ejemplo.com/a.png')).toBe('https://ejemplo.com/a.png')
    expect(safeUrl('  http://ejemplo.com  ')).toBe('http://ejemplo.com')
  })

  it('rechaza otros esquemas y valores vacíos', () => {
    for (const value of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<script>alert(1)</script>', 'file:///etc/passwd', 'vbscript:x', '//ejemplo.com', '', undefined, null])
      expect(safeUrl(value)).toBeUndefined()
  })
})

describe('gifUrlFromHtml', () => {
  it('toma el src del primer <img> si es un GIF', () => {
    expect(gifUrlFromHtml('<meta charset="utf-8"><img alt="x" src="https://media.ejemplo.com/a.gif?b=1&amp;c=2">')).toBe('https://media.ejemplo.com/a.gif?b=1&c=2')
    expect(gifUrlFromHtml("<IMG SRC='https://e.com/b.GIF'>")).toBe('https://e.com/b.GIF')
    expect(gifUrlFromHtml('<img src=https://e.com/c.gif>')).toBe('https://e.com/c.gif')
  })

  it('ignora lo que no es un GIF http(s)', () => {
    expect(gifUrlFromHtml('<img src="https://e.com/a.png">')).toBeNull()
    expect(gifUrlFromHtml('<img src="javascript:alert(1)//.gif">')).toBeNull()
    expect(gifUrlFromHtml('<img data-src="https://e.com/a.gif">')).toBeNull()
    expect(gifUrlFromHtml('<p>sin imagen</p>')).toBeNull()
    expect(gifUrlFromHtml('')).toBeNull()
  })
})

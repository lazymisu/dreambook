import { describe, expect, it } from 'vitest'
import { colorName, formats, hex, oklab, tones } from './color'

describe('color', () => {
  it('formatos', () => {
    expect(hex([232, 160, 122])).toBe('#E8A07A')
    const [rgb, hsl, ok] = formats([232, 160, 122])
    expect(rgb).toBe('rgb(232 160 122)')
    expect(hsl).toBe('hsl(21 71% 69%)')
    expect(ok).toMatch(/^oklch\(0\.77 0\.1 49\)$/)
  })
  it('tonos alrededor del color, de claro a oscuro', () => {
    const t = tones([232, 160, 122])
    expect(t).toHaveLength(5)
    expect(t[2]).toBe('#E8A07A')
    const L = (h: string) => oklab([1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number])[0]
    expect(L(t[0])).toBeGreaterThan(L(t[2]))
    expect(L(t[4])).toBeLessThan(L(t[2]))
  })
  it('nombres', () => {
    expect(colorName([232, 160, 122])).toBe('Naranja')
    expect(colorName([0, 68, 50])).toBe('Verde oscuro')
    expect(colorName([103, 103, 103])).toBe('Gris')
  })
})

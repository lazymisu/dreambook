import { describe, expect, it } from 'vitest'
import { en } from './i18n/en'
import { es } from './i18n/es'

type Tree = { [k: string]: string | Tree }

/** Todas las claves con su texto: "home.title" → "Tus tableros". */
const flatten = (tree: Tree, prefix = ''): Record<string, string> =>
  Object.entries(tree).reduce<Record<string, string>>((out, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k
    return typeof v === 'string' ? { ...out, [key]: v } : { ...out, ...flatten(v, key) }
  }, {})

// Las variables se comparan sin mayúsculas: "{{Base}} {{mod}}" y "{{Mod}} {{base}}" usan las mismas palabras.
const vars = (text: string) => [...text.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1].toLowerCase()).sort()

describe('idiomas', () => {
  const a = flatten(es)
  const b = flatten(en)

  it('español e inglés tienen las mismas claves', () => {
    expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort())
  })

  it('cada texto usa las mismas variables en los dos idiomas', () => {
    for (const key of Object.keys(a)) expect(vars(b[key] ?? ''), key).toEqual(vars(a[key]))
  })

  it('ningún texto está vacío', () => {
    for (const [key, text] of [...Object.entries(a), ...Object.entries(b)]) expect(text.trim(), key).not.toBe('')
  })
})

describe('en inglés', () => {
  it('los nombres de color y los plurales cambian de idioma', async () => {
    const { default: i18next, setLanguage, t } = await import('./i18n')
    const { colorName } = await import('./color')
    await setLanguage('en')
    expect(colorName([173, 216, 255])).toBe('Light blue')
    expect(t('common.references', { count: 1 })).toBe('1 reference')
    await setLanguage('es')
    expect(colorName([173, 216, 255])).toBe('Azul claro')
    expect(i18next.language).toBe('es')
  })
})

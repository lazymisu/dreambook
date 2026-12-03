import { describe, expect, it } from 'vitest'
import { draftFromText, kindFromMime } from './detect'

const kind = (s: string) => draftFromText(s)?.kind

describe('detección de contenido', () => {
  it('colores', () => {
    for (const c of ['#fff', '#B8A4FF', '#b8a4ff80', 'rgb(10, 20, 30)', 'hsl(200 50% 40% / 0.5)', 'oklch(0.7 0.1 200)', ' #000; '])
      expect(kind(c), c).toBe('color')
  })
  it('lo que no es color', () => {
    for (const c of ['#hashtag', 'fff', '#12345', 'rgb(hola)']) expect(kind(c), c).toBe('text')
  })
  it('URLs', () => {
    expect(kind('https://a.com/x.GIF?w=1')).toBe('image')
    expect(kind('https://a.com/x.mp4')).toBe('video')
    expect(kind('https://a.com/x.mp3')).toBe('audio')
    expect(kind('https://a.com/post')).toBe('link')
    expect(kind('mira https://a.com')).toBe('text')
  })
  it('código', () => {
    for (const c of [
      'const a = () => 1;',
      'def suma(a, b):\n    return a + b',
      '{"a": 1}',
      '<div class="x">hola</div>',
      '.card {\n  color: red;\n}',
      'SELECT * FROM users WHERE id = 1;',
    ])
      expect(kind(c), c).toBe('code')
  })
  it('prosa sigue siendo texto', () => {
    for (const c of ['Soñar en grande.', 'Let it be; todo pasa', 'type of mood: calm', 'Ideas para la sala:\n- plantas\n- luz cálida'])
      expect(kind(c), c).toBe('text')
  })
  it('vacío y archivos', () => {
    expect(draftFromText('   ')).toBeNull()
    expect(kindFromMime('audio/mpeg')).toBe('audio')
    expect(kindFromMime('application/pdf')).toBe('file')
  })
})

import { guessLang } from './highlight'
describe('lenguaje del código', () => {
  it('reconoce algunos lenguajes', () => {
    expect(guessLang("<?php echo 'Hello World'; ?>")).toBe('php')
    expect(guessLang('{"a": 1}')).toBe('json')
    expect(guessLang('.card {\n  color: red;\n}')).toBe('css')
    expect(guessLang('const a = () => 1;')).toBe('tsx')
    expect(guessLang('SELECT * FROM users;')).toBe('sql')
  })
})

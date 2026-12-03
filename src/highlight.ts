import { useEffect, useState } from 'react'
import type { HighlighterCore } from 'shiki/core'

const LANGS = {
  tsx: 'TypeScript',
  css: 'CSS',
  html: 'HTML',
  json: 'JSON',
  python: 'Python',
  sql: 'SQL',
  shellscript: 'Terminal',
  swift: 'Swift',
  php: 'PHP',
} as const
export type Lang = keyof typeof LANGS
export const langLabel = (l: Lang) => LANGS[l]

/** Adivina el lenguaje a partir del contenido; suficiente para colorear. */
export function guessLang(code: string): Lang {
  const t = code.trim()
  if (/^[[{]/.test(t)) {
    try {
      JSON.parse(t)
      return 'json'
    } catch {
      /* sigue */
    }
  }
  if (/^<\?php|\$\w+\s*=.*;\s*$/m.test(t) && /<\?php|->|\becho\b/.test(t)) return 'php'
  if (/^(<!doctype|<\w)/i.test(t) && !/^\s*import\s/m.test(t)) return 'html'
  if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|WITH)\b/i.test(t)) return 'sql'
  if (/^(\$\s|#!|npm |npx |git |cd |brew |pip |docker |curl )/m.test(t)) return 'shellscript'
  if (/^\s*(def |class \w+(\(.*\))?:|from \S+ import |import \w+$|print\()/m.test(t) && !/[;{}]\s*$/m.test(t)) return 'python'
  if (/^\s*(func |let \w+\s*[:=]|var \w+\s*[:=]|import (SwiftUI|UIKit|Foundation)|struct \w+\s*:)/m.test(t) && !/=>|const /.test(t)) return 'swift'
  if (/^[^{}]*\{[^{}]*:\s*[^;{}]+;[\s\S]*\}/.test(t) && !/=>|function|const |let /.test(t)) return 'css'
  return 'tsx'
}

let highlighter: Promise<HighlighterCore> | undefined
function getHighlighter() {
  return (highlighter ??= (async () => {
    const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([import('shiki/core'), import('shiki/engine/javascript')])
    return createHighlighterCore({
      themes: [import('shiki/dist/themes/vitesse-dark.mjs'), import('shiki/dist/themes/vitesse-light.mjs')],
      langs: [
        import('shiki/dist/langs/tsx.mjs'),
        import('shiki/dist/langs/css.mjs'),
        import('shiki/dist/langs/html.mjs'),
        import('shiki/dist/langs/json.mjs'),
        import('shiki/dist/langs/python.mjs'),
        import('shiki/dist/langs/sql.mjs'),
        import('shiki/dist/langs/shellscript.mjs'),
        import('shiki/dist/langs/swift.mjs'),
        import('shiki/dist/langs/php.mjs'),
      ],
      engine: createJavaScriptRegexEngine(),
    })
  })())
}

const cache = new Map<string, string>()

/** HTML coloreado (escapado por shiki) o undefined mientras carga. */
export function useHighlight(code = '') {
  const [html, setHtml] = useState(() => cache.get(code))
  useEffect(() => {
    if (cache.has(code)) return setHtml(cache.get(code))
    let alive = true
    getHighlighter()
      .then((h) => {
        const out = h.codeToHtml(code, { lang: guessLang(code), themes: { light: 'vitesse-light', dark: 'vitesse-dark' }, defaultColor: false })
        cache.set(code, out)
        if (alive) setHtml(out)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [code])
  return html
}

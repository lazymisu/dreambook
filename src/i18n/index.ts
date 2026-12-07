// Idiomas con i18next. El español va incluido; el inglés se carga al elegirlo.
// `t` se usa también fuera de React: al cambiar de idioma, App vuelve a montar las vistas (key = idioma).
import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import { getSettings, type Language } from '../settings'
import { es } from './es'

export type Lang = 'es' | 'en'
export const LANGS: Lang[] = ['es', 'en']

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: typeof es }
    returnNull: false
  }
}

/** Idioma efectivo: el elegido o, con "sistema", el del navegador / sistema operativo. */
export function resolveLanguage(language: Language): Lang {
  if (language !== 'system') return language
  const preferred = typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language])
  for (const l of preferred) {
    const base = l.toLowerCase().split('-')[0]
    if (LANGS.includes(base as Lang)) return base as Lang
  }
  return 'es'
}

void i18next.use(initReactI18next).init({
  lng: 'es',
  fallbackLng: 'es',
  resources: { es: { translation: es } },
  interpolation: { escapeValue: false },
  initAsync: false,
})

/** Carga (si hace falta) y activa un idioma. */
export async function setLanguage(language: Language) {
  const lang = resolveLanguage(language)
  if (lang !== 'es' && !i18next.hasResourceBundle(lang, 'translation')) {
    const { en } = await import('./en')
    i18next.addResourceBundle('en', 'translation', en)
  }
  await i18next.changeLanguage(lang)
  if (typeof document !== 'undefined') document.documentElement.lang = lang
}

/** Al arrancar: el idioma guardado. Devuelve una promesa para esperar el inglés antes del primer render. */
export const initLanguage = () => setLanguage(getSettings().language)

export const t = i18next.t.bind(i18next)
export const currentLang = () => i18next.language as Lang
export default i18next

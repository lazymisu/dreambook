// Puntos donde la app de escritorio (Tauri) se comporta distinto a la PWA.
// Los plugins de Tauri se importan bajo demanda para no sumar peso a la web.
import { isTauri as coreIsTauri } from '@tauri-apps/api/core'

export const isTauri = () => coreIsTauri()

export const isMac = () => /Mac/.test(navigator.platform || navigator.userAgent)

/** Abre un enlace en el navegador del sistema; en la web, en una pestaña nueva. */
export async function openExternal(url: string) {
  if (!isTauri()) return void window.open(url, '_blank', 'noreferrer')
  const { openUrl } = await import('@tauri-apps/plugin-opener')
  await openUrl(url)
}

/** Build de desarrollo (`vite`/`tauri dev`) o de escritorio con `--debug`: ahí viven el inspector y otras herramientas. */
export const debugBuild = import.meta.env.DEV || import.meta.env.TAURI_ENV_DEBUG === 'true'

const editable = (el: Element | null) => !!el?.closest('input, textarea, [contenteditable=""], [contenteditable="true"]')

/** Que se sienta como una app y no como una página: sin menú del navegador, sin seleccionar toda la interfaz
 *  y, en el escritorio publicado, sin recargar ni imprimir. Es pulido, no seguridad: en la web siempre hay DevTools. */
function setupAppFeel() {
  // Los menús propios (tarjetas, tableros, fondo) llaman a preventDefault por su cuenta.
  document.addEventListener('contextmenu', (e) => {
    const el = e.target as Element | null
    if (editable(el)) return
    // Sobre texto seleccionable con algo seleccionado, se deja el menú para poder copiar.
    if (el?.closest?.('.select-text') && !getSelection()?.isCollapsed) return
    e.preventDefault()
  })

  document.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey
    const key = e.key.toLowerCase()
    if (mod && !e.shiftKey && !e.altKey && key === 'a' && !editable(document.activeElement)) {
      e.preventDefault()
      // Dentro de una nota o un código, ⌘A selecciona solo ese texto.
      const node = getSelection()?.anchorNode
      const scope = (node instanceof Element ? node : node?.parentElement)?.closest('.select-text')
      if (scope) getSelection()?.selectAllChildren(scope)
      return
    }
    if (!isTauri() || debugBuild) return
    const reload = (mod && key === 'r') || e.key === 'F5'
    const inspector = e.key === 'F12' || (mod && (e.shiftKey || e.altKey) && (key === 'i' || key === 'j' || key === 'c'))
    const browser = mod && (key === 'p' || key === 'f' || key === 'g' || key === 'u')
    if (reload || inspector || (browser && !editable(document.activeElement))) e.preventDefault()
  })
}

/** Ajustes globales de la ventana (escritorio y web). Se llama una vez al arrancar. */
export function setupPlatform() {
  setupAppFeel()
  if (!isTauri()) return
  const root = document.documentElement
  root.classList.add('tauri')
  // En macOS la barra de título está integrada: el contenido empieza bajo los semáforos.
  if (isMac()) root.classList.add('titlebar-overlay')

  // Los errores del frontend también van al archivo de registros (Ajustes → Desarrollador lo abre).
  const report = (message: string) => void import('@tauri-apps/plugin-log').then((log) => log.error(message)).catch(() => {})
  addEventListener('error', (e) => report(`${e.message} (${e.filename}:${e.lineno})`))
  addEventListener('unhandledrejection', (e) => report(`Promesa rechazada: ${e.reason instanceof Error ? (e.reason.stack ?? e.reason.message) : String(e.reason)}`))

  // El webview ignora target="_blank": esos enlaces van al navegador del sistema.
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!a || a.hasAttribute('download') || !/^https?:/.test(a.href)) return
    if (a.target !== '_blank' && a.origin === location.origin) return
    e.preventDefault()
    void openExternal(a.href)
  })
}

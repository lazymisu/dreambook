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

/** Ajustes globales de la ventana de escritorio. Se llama una vez al arrancar. */
export function setupPlatform() {
  if (!isTauri()) return
  const root = document.documentElement
  root.classList.add('tauri')
  // En macOS la barra de título está integrada: el contenido empieza bajo los semáforos.
  if (isMac()) root.classList.add('titlebar-overlay')

  // El webview ignora target="_blank": esos enlaces van al navegador del sistema.
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!a || a.hasAttribute('download') || !/^https?:/.test(a.href)) return
    if (a.target !== '_blank' && a.origin === location.origin) return
    e.preventDefault()
    void openExternal(a.href)
  })
}

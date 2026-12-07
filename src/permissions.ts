// Estado y pedido de cada permiso, por plataforma. Lo usan Ajustes → Permisos y la bienvenida.
import { isMac, isTauri, openExternal } from './platform'

export type PermState = 'granted' | 'prompt' | 'denied' | 'unknown'

/** Lo que el navegador sabe del permiso; muchos (Safari, WebKit de Tauri) no saben nada de algunos. */
async function query(name: string): Promise<PermState> {
  try {
    const status = await navigator.permissions.query({ name } as unknown as PermissionDescriptor)
    return status.state
  } catch {
    return 'unknown'
  }
}

export async function cameraState(): Promise<PermState> {
  // En macOS lo sabe el sistema (TCC), no el webview.
  if (isTauri() && isMac()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core')
      return await invoke<PermState>('camera_status')
    } catch {
      // Comando no disponible: se pregunta al webview.
    }
  }
  if (!navigator.mediaDevices?.getUserMedia) return 'unknown'
  return query('camera')
}

/** Pide la cámara una vez y la apaga enseguida. Devuelve el stream si el que llama quiere mostrarlo. */
export async function requestCamera(keep = false): Promise<{ state: PermState; stream?: MediaStream }> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
    if (!keep) stream.getTracks().forEach((t) => t.stop())
    return { state: 'granted', stream: keep ? stream : undefined }
  } catch (e) {
    const name = (e as DOMException)?.name
    return { state: name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unknown' }
  }
}

export const clipboardState = () => query('clipboard-read')

export async function requestClipboard(): Promise<PermState> {
  try {
    await navigator.clipboard.read()
    return 'granted'
  } catch (e) {
    return (e as DOMException)?.name === 'NotAllowedError' ? 'denied' : 'unknown'
  }
}

export async function storageState(): Promise<PermState> {
  if (!navigator.storage?.persisted) return 'unknown'
  return (await navigator.storage.persisted()) ? 'granted' : 'prompt'
}

export async function requestStorage(): Promise<PermState> {
  if (!navigator.storage?.persist) return 'unknown'
  return (await navigator.storage.persist()) ? 'granted' : 'denied'
}

/** Espacio usado y disponible del navegador. */
export async function storageEstimate() {
  try {
    return (await navigator.storage?.estimate?.()) ?? {}
  } catch {
    return {}
  }
}

// Instalar la PWA: Chrome avisa una vez con `beforeinstallprompt`; se guarda para usarlo al tocar "Instalar".
interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
let installPrompt: InstallPrompt | undefined
const installListeners = new Set<() => void>()
if (typeof window !== 'undefined')
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    installPrompt = e as InstallPrompt
    installListeners.forEach((l) => l())
  })

export const isInstalled = () =>
  isTauri() || matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
export const canInstall = () => !!installPrompt
export const onInstallChange = (listener: () => void) => {
  installListeners.add(listener)
  return () => void installListeners.delete(listener)
}
/** iPhone / iPad: no hay botón de instalar; se hace desde Compartir → Añadir a inicio. */
export const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export async function promptInstall() {
  if (!installPrompt) return false
  await installPrompt.prompt()
  const { outcome } = await installPrompt.userChoice
  installPrompt = undefined
  installListeners.forEach((l) => l())
  return outcome === 'accepted'
}

/** Abre la página de privacidad del sistema para dar un permiso a mano. */
export function openPrivacySettings(kind: 'camera' | 'files') {
  if (isMac()) return openExternal(`x-apple.systempreferences:com.apple.preference.security?${kind === 'camera' ? 'Privacy_Camera' : 'Privacy_FilesAndFolders'}`)
  // Windows; en Linux no hay una página estándar.
  return openExternal(kind === 'camera' ? 'ms-settings:privacy-webcam' : 'ms-settings:privacy-broadfilesystemaccess')
}

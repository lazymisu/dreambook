// Datos para depurar y para los reportes: versión, sistema, store y cantidades.
// Nunca incluye contenido de los tableros, y las rutas van con "~" en lugar de la carpeta del usuario.
import { activeStore } from './db'
import { deviceId } from './analytics'
import { getFlag, KNOWN_FLAGS, type FlagKey } from './flags'
import { currentLang, t } from './i18n'
import { isTauri } from './platform'
import { getSettings } from './settings'

export type Diagnostics = Record<string, string | number | boolean>

export const REPO = 'https://github.com/lazymisu/dreambook'
export const AUTHOR = 'https://github.com/lazymisu'

/** Quita el nombre de usuario de una ruta. */
export const homeless = (path: string) => path.replace(/^\/Users\/[^/]+|^\/home\/[^/]+|^[A-Z]:\\Users\\[^\\]+/, '~')

async function system(): Promise<Diagnostics> {
  if (!isTauri()) return { platform: 'web', userAgent: navigator.userAgent }
  try {
    const os = await import('@tauri-apps/plugin-os')
    const { getTauriVersion } = await import('@tauri-apps/api/app')
    return { platform: 'desktop', os: `${os.platform()} ${os.version()} (${os.arch()})`, tauri: await getTauriVersion(), webview: navigator.userAgent }
  } catch {
    return { platform: 'desktop', webview: navigator.userAgent }
  }
}

async function data(): Promise<Diagnostics> {
  try {
    const store = activeStore()
    const [boards, items] = await Promise.all([store.listBoards(), store.listItems()])
    return {
      boards: boards.filter((b) => !b.deletedAt).length,
      items: items.filter((i) => !i.deletedAt).length,
      deleted: items.filter((i) => i.deletedAt).length + boards.filter((b) => b.deletedAt).length,
    }
  } catch {
    return {}
  }
}

async function vault(): Promise<Diagnostics> {
  if (!isTauri()) return { store: 'indexeddb' }
  try {
    const v = await import('./vaultManager')
    const path = v.currentVault()
    if (!path) return { store: 'vault (ninguno abierto)' }
    const info = await v.currentVaultInfo()
    return { store: 'vault', vault: homeless(path), vaultId: info?.id ?? '', formatVersion: info?.formatVersion ?? '' }
  } catch {
    return { store: 'vault' }
  }
}

export async function collectDiagnostics(): Promise<Diagnostics> {
  const s = getSettings()
  const flags = (Object.keys(KNOWN_FLAGS) as FlagKey[]).map((k) => `${k}=${String(getFlag(k))}`)
  return {
    version: __APP_VERSION__,
    commit: __COMMIT__,
    ...(await system()),
    language: `${s.language} → ${currentLang()}`,
    appearance: `${s.theme} · ${s.accent} · ${s.cardSize}${s.reduceMotion === 'always' ? ' · reduce' : ''}`,
    screen: `${innerWidth}×${innerHeight} @${devicePixelRatio}x`,
    online: navigator.onLine,
    flags: flags.join(', '),
    device: deviceId(),
    remoteFeatures: s.analytics,
    ...(await vault()),
    ...(await data()),
  }
}

/** Una línea por dato, para copiar o pegar en un reporte. */
export const diagnosticsText = (d: Diagnostics) =>
  Object.entries(d)
    .map(([k, v]) => `${k}: ${v}`)
    .join('\n')

export type IssueKind = 'bug' | 'idea'

// GitHub corta URLs muy largas: el cuerpo se recorta para que el enlace siempre abra.
const MAX_BODY = 6000

export function issueBody({ kind, what, steps, diagnostics }: { kind: IssueKind; what: string; steps: string; diagnostics?: Diagnostics }) {
  const parts = [`### ${kind === 'bug' ? t('settings.report.bodyWhat') : t('settings.report.bodyIdea')}\n\n${what.trim()}`]
  if (kind === 'bug' && steps.trim()) parts.push(`### ${t('settings.report.bodySteps')}\n\n${steps.trim()}`)
  if (diagnostics) parts.push(`### ${t('settings.report.bodyDiagnostics')}\n\n\`\`\`\n${diagnosticsText(diagnostics)}\n\`\`\``)
  const body = parts.join('\n\n')
  return body.length > MAX_BODY ? `${body.slice(0, MAX_BODY)}\n\n${t('settings.report.trimmed')}` : body
}

export const issueUrl = (title: string, body: string, kind: IssueKind) =>
  `${REPO}/issues/new?${new URLSearchParams({ title, body, labels: kind === 'bug' ? 'bug' : 'enhancement' })}`

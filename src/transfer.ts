// Exportar e importar en el formato de un vault, dentro de un .zip. Sirve para pasar de la web al escritorio.
import { unzipSync, zipSync, type Zippable } from 'fflate'
import { t } from './i18n'
import { activeStore, copyStore } from './db'
import { memoryFs } from './store/fs'
import { vaultStore } from './store/vault'

const ROOT = 'Dreambook'

/** Arma un .zip con todo lo guardado, con la misma estructura de carpetas que un vault. */
export async function exportZip(): Promise<{ blob: Blob; name: string; boards: number; items: number }> {
  const fs = memoryFs()
  const counts = await copyStore(activeStore(), vaultStore(fs))
  const entries: Zippable = {}
  for (const [path, data] of fs.files) {
    // El id de dispositivo es local: el que abra la copia tendrá el suyo.
    if (path === '.dreambook/device.json') continue
    // Las imágenes y videos ya vienen comprimidos: guardarlos tal cual es mucho más rápido.
    entries[`${ROOT}/${path}`] = [data, { level: /\.(json|md|txt|svg|[a-z]{1,4}sx?|css|html|py|sql|sh)$/i.test(path) ? 6 : 0 }]
  }
  const zip = zipSync(entries)
  const day = new Date().toISOString().slice(0, 10)
  return { blob: new Blob([zip as Uint8Array<ArrayBuffer>], { type: 'application/zip' }), name: `Dreambook ${day}.zip`, ...counts }
}

/** Importa un .zip exportado (o un vault comprimido) al store activo. */
export async function importZip(bytes: Uint8Array) {
  const all = unzipSync(bytes)
  // El zip puede traer la carpeta raíz ("Dreambook/…") o el contenido suelto.
  const vaultJson = Object.keys(all).find((p) => p.endsWith('.dreambook/vault.json'))
  if (vaultJson === undefined) throw new Error(t('errors.notDreambookZip'))
  const prefix = vaultJson.slice(0, -'.dreambook/vault.json'.length)
  const files = new Map<string, Uint8Array>()
  for (const [path, data] of Object.entries(all)) {
    if (!path.startsWith(prefix) || path.endsWith('/') || path.includes('__MACOSX/')) continue
    files.set(path.slice(prefix.length), data)
  }
  return copyStore(vaultStore(memoryFs(files)))
}

/** Descarga un archivo desde el navegador. */
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

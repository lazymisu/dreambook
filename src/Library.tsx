// Hoja de la biblioteca: dónde se guarda todo. En escritorio, el vault (Finder, importar, cambiar);
// en la web, "Este navegador" con la opción de exportar todo para abrirlo en el escritorio.
import { useState } from 'react'
import { t } from './i18n'
import { IconDownload, IconFolder, IconGear, IconMove, IconUpload } from './icons'
import { openSettings } from './nav'
import { isMac } from './platform'
import { Sheet, sheetRow } from './Sheet'

interface Props {
  open: boolean
  onClose: () => void
  /** Ruta del vault abierto (escritorio). */
  vault?: string
  onLeaveVault?: () => void
  notify: (text: string) => void
}

const counts = (r: { boards: number; items: number }) => t('common.boardsAndRefs', { boards: t('common.boards', { count: r.boards }), refs: t('common.references', { count: r.items }) })

/** Exportar e importar .zip; lo comparten esta hoja y Ajustes → Vault. */
export function useLibraryActions({ vault, notify, onDone }: { vault?: string; notify: (text: string) => void; onDone?: () => void }) {
  const [busy, setBusy] = useState(false)

  const task = async (run: () => Promise<string | void>) => {
    if (busy) return
    setBusy(true)
    try {
      const done = await run()
      if (done) notify(done)
      onDone?.()
    } catch (e) {
      notify(e instanceof Error ? e.message : t('common.somethingWrong'))
    } finally {
      setBusy(false)
    }
  }

  const exportAll = () =>
    task(async () => {
      const { download, exportZip } = await import('./transfer')
      const zip = await exportZip()
      if (!vault) {
        download(zip.blob, zip.name)
        return t('library.exported', { counts: counts(zip) })
      }
      // En el webview de escritorio las descargas no siempre funcionan: se guarda con el diálogo del sistema.
      const [{ save }, { writeFile }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')])
      const path = await save({ title: t('library.exportTitle'), defaultPath: zip.name, filters: [{ name: t('library.zipFilter'), extensions: ['zip'] }] })
      if (!path) return
      await writeFile(path, new Uint8Array(await zip.blob.arrayBuffer()))
      return t('library.exported', { counts: counts(zip) })
    })

  const importCopy = () =>
    task(async () => {
      const { open: pick } = await import('@tauri-apps/plugin-dialog')
      const path = await pick({ title: t('library.importTitle'), filters: [{ name: t('library.zipFilter'), extensions: ['zip'] }] })
      if (typeof path !== 'string') return
      const [{ readFile }, { importZip }] = await Promise.all([import('@tauri-apps/plugin-fs'), import('./transfer')])
      return t('library.imported', { counts: counts(await importZip(await readFile(path))) })
    })

  return { busy, exportAll, importCopy }
}

export function Library({ open, onClose, vault, onLeaveVault, notify }: Props) {
  const { busy, exportAll, importCopy } = useLibraryActions({ vault, notify, onDone: onClose })

  if (!vault)
    return (
      <Sheet open={open} onClose={onClose} title={t('library.browser')}>
        <p className="mb-4 mt-0 text-[15px] leading-relaxed text-muted">
          {t('library.browserBody')}
        </p>
        <button className={sheetRow} disabled={busy} onClick={() => void exportAll()}>
          <IconDownload size={19} />
          <span className="flex-1">{busy ? t('library.preparing') : t('library.exportAll')}</span>
        </button>
        <div className="h-2" />
        <button
          className={sheetRow}
          onClick={() => {
            onClose()
            openSettings('vault')
          }}
        >
          <IconGear size={19} />
          <span className="flex-1">{t('library.settings')}</span>
        </button>
      </Sheet>
    )

  const name = vault.split(/[\\/]/).filter(Boolean).pop()
  return (
    <Sheet open={open} onClose={onClose} title={name ?? t('library.vault')} aside={t('library.vault')}>
      <div className="flex flex-col gap-2">
        <button
          className={sheetRow}
          onClick={() => {
            void import('./vaultManager').then((v) => v.revealVault(vault))
            onClose()
          }}
        >
          <IconFolder size={19} />
          <span className="flex-1">{isMac() ? t('library.showInFinder') : t('library.showInExplorer')}</span>
        </button>
        <button className={sheetRow} disabled={busy} onClick={() => void importCopy()}>
          <IconUpload size={19} />
          <span className="flex-1">{busy ? t('library.importing') : t('library.import')}</span>
        </button>
        <button className={sheetRow} disabled={busy} onClick={() => void exportAll()}>
          <IconDownload size={19} />
          <span className="flex-1">{t('library.export')}</span>
        </button>
        <button
          className={sheetRow}
          onClick={() => {
            onClose()
            onLeaveVault?.()
          }}
        >
          <IconMove size={19} />
          <span className="flex-1">{t('library.switchVault')}</span>
        </button>
        <button
          className={sheetRow}
          onClick={() => {
            onClose()
            openSettings('vault')
          }}
        >
          <IconGear size={19} />
          <span className="flex-1">{t('library.settings')}</span>
        </button>
      </div>
    </Sheet>
  )
}

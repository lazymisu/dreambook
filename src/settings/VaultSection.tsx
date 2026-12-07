import { useEffect, useState } from 'react'
import { t } from '../i18n'
import { IconDownload, IconFolder, IconMove, IconUpload } from '../icons'
import { useLibraryActions } from '../Library'
import { formatBytes } from '../media'
import { requestStorage, storageEstimate, storageState, type PermState } from '../permissions'
import { isMac } from '../platform'
import { Group, Row, SectionTitle, rowButton } from './ui'

/** Ruta abreviada: el inicio de la carpeta del usuario como "~". */
export const shortPath = (path: string) => path.replace(/^\/Users\/[^/]+|^\/home\/[^/]+|^[A-Z]:\\Users\\[^\\]+/, '~')

const vaultName = (path: string) => path.split(/[\\/]/).filter(Boolean).pop() ?? path

const action = 'press flex min-h-14 w-full items-center gap-3.5 border-0 bg-transparent px-4 text-left text-[15px] font-medium text-fg disabled:opacity-50'

export function VaultSection({ vault, notify, onLeaveVault }: { vault?: string; notify: (text: string) => void; onLeaveVault?: () => void }) {
  const { busy, exportAll, importCopy } = useLibraryActions({ vault, notify })
  const [usage, setUsage] = useState<{ usage?: number; quota?: number }>({})
  const [kept, setKept] = useState<PermState>('unknown')

  useEffect(() => {
    if (vault) return
    void storageEstimate().then(setUsage)
    void storageState().then(setKept)
  }, [vault])

  if (!vault)
    return (
      <>
        <SectionTitle>{t('settings.sections.storage')}</SectionTitle>
        <Group note={t('library.browserBody')}>
          <Row
            label={t('library.browser')}
            hint={usage.quota ? t('settings.storageUsed', { used: formatBytes(usage.usage) || '0 B', quota: formatBytes(usage.quota) }) : undefined}
          />
          <button className={action} disabled={busy} onClick={() => void exportAll()}>
            <IconDownload size={19} />
            <span className="flex-1">{busy ? t('library.preparing') : t('library.exportAll')}</span>
          </button>
        </Group>
        {kept !== 'unknown' && (
          <Group note={kept === 'granted' ? undefined : t('settings.storageKeepHint')}>
            <Row label={kept === 'granted' ? t('settings.storageKept') : t('settings.storageKeep')}>
              {kept !== 'granted' && (
                <button className={rowButton} onClick={() => void requestStorage().then(setKept)}>
                  {t('settings.permission.allow')}
                </button>
              )}
            </Row>
          </Group>
        )}
      </>
    )

  return (
    <>
      <SectionTitle>{t('settings.sections.vault')}</SectionTitle>
      <Group>
        <Row label={vaultName(vault)} hint={<span className="break-all font-mono text-xs">{shortPath(vault)}</span>} />
        <button className={action} onClick={() => void import('../vaultManager').then((v) => v.revealVault(vault))}>
          <IconFolder size={19} />
          <span className="flex-1">{isMac() ? t('library.showInFinder') : t('library.showInExplorer')}</span>
        </button>
      </Group>
      <Group>
        <button className={action} disabled={busy} onClick={() => void importCopy()}>
          <IconUpload size={19} />
          <span className="flex-1">{busy ? t('library.importing') : t('library.import')}</span>
        </button>
        <button className={action} disabled={busy} onClick={() => void exportAll()}>
          <IconDownload size={19} />
          <span className="flex-1">{t('library.export')}</span>
        </button>
      </Group>
      {onLeaveVault && (
        <Group>
          <button className={action} onClick={onLeaveVault}>
            <IconMove size={19} />
            <span className="flex-1">{t('library.switchVault')}</span>
          </button>
        </Group>
      )}
    </>
  )
}

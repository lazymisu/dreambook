import { useEffect, useState } from 'react'
import { t } from '../i18n'
import {
  cameraState, canInstall, clipboardState, isInstalled, onInstallChange, openPrivacySettings, promptInstall,
  requestCamera, requestClipboard, requestStorage, storageState, type PermState,
} from '../permissions'
import { isTauri } from '../platform'
import { Group, Row, rowButton, SectionTitle, StatusTag } from './ui'

const label = (s: PermState) => t(`settings.permission.${s}`)

/** Un permiso: su estado y, según el caso, pedirlo o explicar cómo activarlo. */
function Permission({ name, hint, read, request, system }: { name: string; hint: string; read: () => Promise<PermState>; request?: () => Promise<PermState>; system?: () => void }) {
  const [state, setState] = useState<PermState>()
  const [help, setHelp] = useState(false)
  useEffect(() => {
    void read().then(setState)
    // Al volver de Ajustes del Sistema, el estado puede haber cambiado.
    const onFocus = () => void read().then(setState)
    addEventListener('focus', onFocus)
    return () => removeEventListener('focus', onFocus)
  }, [read])

  let button = null
  if (state === 'denied') {
    button = system ? (
      <button className={rowButton} onClick={system}>{t('settings.permission.openSystem')}</button>
    ) : (
      <button className={rowButton} onClick={() => setHelp(!help)}>{t('settings.permission.howTo')}</button>
    )
  } else if (state !== 'granted' && request) {
    button = <button className={rowButton} onClick={() => void request().then(setState)}>{t('settings.permission.allow')}</button>
  }

  return (
    <Row label={<span className="flex items-center gap-2">{name} {state && <StatusTag state={state}>{label(state)}</StatusTag>}</span>} hint={help ? t('settings.permission.blockedHelp') : hint}>
      {button}
    </Row>
  )
}

const camera = async () => (await requestCamera()).state

function Install() {
  const [, force] = useState(0)
  useEffect(() => onInstallChange(() => force((n) => n + 1)), [])
  const installed = isInstalled()
  return (
    <Row
      label={<span className="flex items-center gap-2">{t('settings.permission.install')} <StatusTag state={installed ? 'granted' : 'prompt'}>{installed ? t('settings.permission.installed') : t('settings.permission.notInstalled')}</StatusTag></span>}
      hint={t('settings.permission.installHint')}
    >
      {!installed && canInstall() && (
        <button className={rowButton} onClick={() => void promptInstall().then(() => force((n) => n + 1))}>
          {t('settings.permission.install_action')}
        </button>
      )}
    </Row>
  )
}

export function Permissions({ vault }: { vault?: string }) {
  const desktop = isTauri()
  return (
    <>
      <SectionTitle>{t('settings.sections.permissions')}</SectionTitle>
      <Group>
        {desktop && vault && <Row label={<span className="flex items-center gap-2">{t('settings.permission.folder')} <StatusTag state="granted">{label('granted')}</StatusTag></span>} hint={t('settings.permission.folderHint')} />}
        <Permission name={t('settings.permission.camera')} hint={t('settings.permission.cameraHint')} read={cameraState} request={camera} system={desktop ? () => void openPrivacySettings('camera') : undefined} />
        {!desktop && <Permission name={t('settings.permission.clipboard')} hint={t('settings.permission.clipboardHint')} read={clipboardState} request={requestClipboard} />}
        {!desktop && <Permission name={t('settings.permission.storage')} hint={t('settings.permission.storageHint')} read={storageState} request={requestStorage} />}
        {!desktop && <Install />}
      </Group>
    </>
  )
}

import { useState } from 'react'
import { deviceId } from '../analytics'
import { AUTHOR, REPO } from '../diagnostics'
import { t } from '../i18n'
import { IconExternal } from '../icons'
import { openExternal } from '../platform'
import { updateSettings, useSettings } from '../settings'
import { checkForUpdates, installUpdate, updatesSupported, useUpdate } from '../updater'
import { Group, Row, rowButton, Toggle } from './ui'

const linkRow = 'press flex min-h-14 w-full items-center gap-3 border-0 bg-transparent px-4 text-left text-[15px] font-medium text-fg'

function Updates() {
  const s = useSettings()
  const update = useUpdate()
  const busy = update.status === 'checking' || update.status === 'downloading' || update.status === 'ready'
  const status =
    update.status === 'checking'
      ? t('settings.about.checking')
      : update.status === 'none'
        ? t('settings.about.upToDate')
        : update.status === 'error'
          ? t('settings.about.checkFailed')
          : 'version' in update
            ? t('settings.about.available', { version: update.version })
            : undefined
  return (
    <Group title={t('settings.about.updates')} note={status}>
      <Row label={t('settings.about.autoUpdate')} hint={t('settings.about.autoUpdateHint')} htmlFor="auto-update">
        <Toggle id="auto-update" checked={s.autoUpdate} onChange={(on) => updateSettings({ autoUpdate: on })} />
      </Row>
      <Row label={t('settings.about.version', { version: __APP_VERSION__ })}>
        {update.status === 'available' ? (
          <button className={rowButton} onClick={() => void installUpdate()}>
            {t('settings.about.install')}
          </button>
        ) : (
          <button className={rowButton} disabled={busy} onClick={() => void checkForUpdates()}>
            {update.status === 'checking' ? t('settings.about.checking') : t('settings.about.checkNow')}
          </button>
        )}
      </Row>
    </Group>
  )
}

function DeviceId() {
  const [copied, setCopied] = useState(false)
  const id = deviceId()
  return (
    <Row label={t('settings.about.deviceId')} hint={<span className="select-text break-all font-mono text-xs">{id}</span>} stack>
      <button
        className={rowButton}
        onClick={() =>
          void navigator.clipboard.writeText(id).then(() => {
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          })
        }
      >
        {copied ? t('common.copied') : t('common.copy')}
      </button>
    </Row>
  )
}

export function About() {
  return (
    <>
      <div className="mb-7 flex flex-col items-center pt-2 text-center">
        <img src="/icon.svg" alt="" className="size-20 rounded-[22px] shadow-[0_12px_32px_rgb(0_0_0/0.3)]" />
        <h2 className="m-0 mt-4 text-[26px] font-semibold tracking-[-0.03em]">Dreambook</h2>
        <p className="m-0 mt-1 text-[15px] text-muted">{t('settings.about.tagline')}</p>
        <p className="m-0 mt-2 font-mono text-xs text-muted">
          {t('settings.about.version', { version: __APP_VERSION__ })} · {__COMMIT__}
        </p>
      </div>
      {updatesSupported() && <Updates />}
      <Group>
        <button className={linkRow} onClick={() => void openExternal(AUTHOR)}>
          <span className="flex-1">
            {t('settings.about.madeBy')} <span className="text-accent">@lazymisu</span>
          </span>
          <IconExternal size={17} />
        </button>
        <button className={linkRow} onClick={() => void openExternal(REPO)}>
          <span className="flex-1">{t('settings.about.repo')}</span>
          <IconExternal size={17} />
        </button>
      </Group>
      <Group>
        <DeviceId />
      </Group>
      <Group>
        <Row label={t('settings.about.credits')} hint={t('settings.about.creditsBody')} />
      </Group>
    </>
  )
}

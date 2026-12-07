// Web: instalar la PWA. En Chrome con su botón; en iPhone/iPad, una guía de dos pasos.
import { useEffect, useState } from 'react'
import { t } from '../i18n'
import { IconDownload, IconPlus, IconShare } from '../icons'
import { canInstall, isInstalled, isIOS, onInstallChange, promptInstall } from '../permissions'
import { Art, stepButton, Body, Status, Title } from './ui'

/** Si este paso tiene algo que ofrecer en este navegador. */
export const installAvailable = () => !isInstalled() && (canInstall() || isIOS())

export function InstallStep() {
  const [, force] = useState(0)
  const [done, setDone] = useState(false)
  useEffect(() => onInstallChange(() => force((n) => n + 1)), [])
  return (
    <>
      <Art>
        <IconDownload size={32} />
      </Art>
      <Title>{t('welcome.install.title')}</Title>
      <Body>{t('welcome.install.body')}</Body>
      {done ? (
        <Status tone="ok">{t('welcome.install.installed')}</Status>
      ) : canInstall() ? (
        <div className="mt-7 w-full">
          <button className={stepButton} onClick={() => void promptInstall().then(setDone)}>{t('welcome.install.install')}</button>
        </div>
      ) : isIOS() ? (
        <ol className="m-0 mt-7 flex w-full list-none flex-col gap-2 p-0 text-left">
          {[
            [<IconShare size={20} key="s" />, t('welcome.install.ios1')],
            [<IconPlus size={20} key="p" />, t('welcome.install.ios2')],
          ].map(([icon, text], i) => (
            <li key={i} className="flex items-center gap-3.5 rounded-2xl bg-soft px-4 py-3.5 text-[15px]">
              <span className="grid size-9 flex-none place-items-center rounded-xl bg-accent/15 text-accent">{icon}</span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </>
  )
}

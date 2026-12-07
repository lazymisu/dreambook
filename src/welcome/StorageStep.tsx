// Web: todo se guarda en el navegador. Se pide que no lo borre si falta espacio.
import { useEffect, useState } from 'react'
import { t } from '../i18n'
import { IconShield } from '../icons'
import { requestStorage, storageState, type PermState } from '../permissions'
import { Art, stepButton, Body, Status, Title } from './ui'

export function StorageStep() {
  const [state, setState] = useState<PermState>()
  useEffect(() => void storageState().then(setState), [])
  return (
    <>
      <Art>
        <IconShield size={32} />
      </Art>
      <Title>{t('welcome.storage.title')}</Title>
      <Body>{t('welcome.storage.body')}</Body>
      {state === 'prompt' && (
        <div className="mt-7 w-full">
          <button className={stepButton} onClick={() => void requestStorage().then(setState)}>{t('welcome.storage.keep')}</button>
        </div>
      )}
      {state === 'granted' && <Status tone="ok">{t('welcome.storage.kept')}</Status>}
      {state === 'denied' && <Status tone="info">{t('welcome.storage.notKept')}</Status>}
    </>
  )
}

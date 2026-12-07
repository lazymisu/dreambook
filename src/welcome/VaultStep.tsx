// Escritorio: elegir la carpeta del vault. Usar Documentos dispara el aviso de privacidad de macOS:
// mientras está abierto se explica qué hacer, y si se niega se ofrece cómo arreglarlo u otra carpeta.
import { useEffect, useState } from 'react'
import { homeless } from '../diagnostics'
import { t } from '../i18n'
import { IconFolder } from '../icons'
import { openPrivacySettings } from '../permissions'
import { Art, bigButton, stepButton, Body, linkButton, softButton, Status, Title } from './ui'

type State = { kind: 'idle' } | { kind: 'waiting' } | { kind: 'denied' } | { kind: 'error'; message: string } | { kind: 'adopt'; path: string }

// macOS responde "Operation not permitted" cuando el usuario no da acceso a la carpeta.
const isDenied = (e: unknown) => /not permitted|os error 1\b|permission denied/i.test(String(e instanceof Error ? e.message : e))

export function VaultStep({ vault, onVault }: { vault?: string; onVault: (path: string) => void }) {
  const [suggested, setSuggested] = useState<string>()
  const [state, setState] = useState<State>({ kind: 'idle' })

  useEffect(() => {
    // Solo calcula la ruta: no toca la carpeta, así no aparece el aviso antes de tiempo.
    void Promise.all([import('@tauri-apps/api/path')]).then(async ([{ documentDir, join }]) => setSuggested(await join(await documentDir(), 'Dreambook Vault')))
  }, [])

  const run = async (task: () => Promise<string | null | undefined>) => {
    try {
      const path = await task()
      if (path) onVault(path)
      setState({ kind: 'idle' })
    } catch (e) {
      setState(isDenied(e) ? { kind: 'denied' } : { kind: 'error', message: e instanceof Error ? e.message : t('welcome.vault.failed') })
    }
  }

  const useDefault = () => {
    setState({ kind: 'waiting' })
    void run(async () => (await import('../vaultManager')).openDefaultVault())
  }

  const chooseOther = () =>
    void run(async () => {
      const v = await import('../vaultManager')
      const parent = await v.pickFolder(t('welcome.vault.otherTitle'))
      if (!parent) return null
      const path = await v.createVaultFolder(parent, 'Dreambook Vault').catch(async (e) => {
        // Ya existe: si es un vault, se usa; si no, se pregunta.
        const existing = `${parent.replace(/[\\/]+$/, '')}/Dreambook Vault`
        if (await v.isVault(existing)) return existing
        throw e
      })
      await v.openVault(path)
      return path
    })

  const openExisting = () =>
    void run(async () => {
      const v = await import('../vaultManager')
      const path = await v.pickFolder(t('vaults.openAsVault'))
      if (!path) return null
      if (!(await v.isVault(path)) && (await v.hasOtherFiles(path))) {
        setState({ kind: 'adopt', path })
        return null
      }
      await v.openVault(path)
      return path
    })

  const adopt = (path: string) =>
    void run(async () => {
      await (await import('../vaultManager')).openVault(path)
      return path
    })

  const shown = vault ?? suggested
  const busy = state.kind === 'waiting'

  return (
    <>
      <Art>
        <IconFolder size={32} />
      </Art>
      <Title>{t('welcome.vault.title')}</Title>
      <Body>{t('welcome.vault.body')}</Body>

      <div className={`mt-7 flex w-full items-center gap-3.5 rounded-2xl bg-soft px-4 py-3.5 text-left ring-2 transition-shadow ${vault ? 'ring-[#2f9e6b]/60' : 'ring-transparent'}`}>
        <span className="grid size-10 flex-none place-items-center rounded-xl bg-accent/15 text-accent">
          <IconFolder size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-medium">{shown ? shown.split(/[\\/]/).filter(Boolean).pop() : '…'}</div>
          <div className="truncate font-mono text-xs text-muted">{shown ? homeless(shown) : ''}</div>
        </div>
        {!vault && <span className="tag flex-none bg-accent/15 text-accent">{t('welcome.vault.suggested')}</span>}
      </div>

      {vault ? (
        <Status tone="ok">{t('welcome.vault.ready')}</Status>
      ) : state.kind === 'adopt' ? (
        <div className="mt-5 w-full text-left">
          <p className="m-0 text-[14px] leading-relaxed text-muted">{t('vaults.adoptBody')}</p>
          <div className="mt-4 flex flex-col gap-2">
            <button className={stepButton} onClick={() => adopt(state.path)}>{t('vaults.adopt')}</button>
            <button className={softButton} onClick={() => setState({ kind: 'idle' })}>{t('common.cancel')}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-5 flex w-full flex-col gap-2">
            <button className={bigButton} disabled={busy} onClick={useDefault}>
              {busy ? t('welcome.vault.waiting') : t('welcome.vault.use')}
            </button>
            {state.kind === 'denied' && (
              <button className={softButton} onClick={() => void openPrivacySettings('files')}>
                {t('settings.permission.openSystem')}
              </button>
            )}
          </div>
          {state.kind === 'idle' && <Status tone="info">{t('welcome.vault.permission')}</Status>}
          {state.kind === 'waiting' && <Status tone="wait">{t('welcome.vault.waitingHint')}</Status>}
          {state.kind === 'denied' && (
            <Status tone="error">
              <b className="font-semibold">{t('welcome.vault.denied')}.</b> {t('welcome.vault.deniedBody')}
            </Status>
          )}
          {state.kind === 'error' && <Status tone="error">{state.message}</Status>}
          <div className="mt-6 flex flex-wrap justify-center gap-x-6 gap-y-2">
            <button className={linkButton} disabled={busy} onClick={chooseOther}>{t('welcome.vault.other')}</button>
            <button className={linkButton} disabled={busy} onClick={openExisting}>{t('welcome.vault.existing')}</button>
          </div>
        </>
      )}
    </>
  )
}

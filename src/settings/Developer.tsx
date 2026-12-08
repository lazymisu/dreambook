import { useEffect, useState } from 'react'
import { collectDiagnostics, diagnosticsText, type Diagnostics } from '../diagnostics'
import { t } from '../i18n'
import { debugBuild, isTauri } from '../platform'
import { resetSettings, updateSettings, useSettings } from '../settings'
import { getFlag, KNOWN_FLAGS, remoteValue, type FlagKey } from '../flags'
import { Group, Row, rowButton, SectionTitle, Segmented } from './ui'

/** Cada flag conocido con su valor de PostHog y un override local para prenderlo o apagarlo en este dispositivo. */
function Flags() {
  const s = useSettings()
  const word = (v: boolean | undefined) => (v === undefined ? '–' : v ? t('settings.developer.flagOn') : t('settings.developer.flagOff'))
  return (
    <Group title={t('settings.developer.flags')} note={t('settings.developer.flagsHint')}>
      {(Object.keys(KNOWN_FLAGS) as FlagKey[]).map((key) => {
        const override = s.flags[key]
        return (
          <Row
            key={key}
            stack
            label={<span className="font-mono text-[14px]">{key}</span>}
            hint={`${t(`settings.developer.flagInfo.${key}`)} ${t('settings.developer.flagState', { remote: word(remoteValue(key)), value: word(getFlag(key)) })}`}
          >
            <Segmented<string>
              label={key}
              value={override === undefined ? 'auto' : String(override)}
              onChange={(v) => {
                const flags = { ...s.flags }
                if (v === 'auto') delete flags[key]
                else flags[key] = v === 'true'
                updateSettings({ flags })
              }}
              options={[
                { value: 'auto', label: t('settings.developer.flagAuto') },
                { value: 'false', label: t('settings.developer.flagOff') },
                { value: 'true', label: t('settings.developer.flagOn') },
              ]}
            />
          </Row>
        )
      })}
    </Group>
  )
}

const action = 'press flex min-h-12 w-full items-center border-0 bg-transparent px-4 text-left text-[15px] font-medium text-fg disabled:opacity-50'

/** Guarda el diagnóstico como .json: en la web se descarga; en escritorio, con el diálogo del sistema. */
async function exportDiagnostics(d: Diagnostics) {
  const name = `dreambook-diagnostico-${new Date().toISOString().slice(0, 10)}.json`
  const json = JSON.stringify(d, null, 2)
  if (!isTauri()) {
    const { download } = await import('../transfer')
    return download(new Blob([json], { type: 'application/json' }), name)
  }
  const [{ save }, { writeTextFile }] = await Promise.all([import('@tauri-apps/plugin-dialog'), import('@tauri-apps/plugin-fs')])
  const path = await save({ defaultPath: name, filters: [{ name: 'JSON', extensions: ['json'] }] })
  if (path) await writeTextFile(path, json)
  return !!path
}

export function Developer({ notify }: { notify: (text: string) => void }) {
  const s = useSettings()
  const desktop = isTauri()
  const [info, setInfo] = useState<Diagnostics>()
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    void collectDiagnostics().then(setInfo)
  }, [])

  const copy = () =>
    info &&
    navigator.clipboard.writeText(diagnosticsText(info)).then(
      () => notify(t('common.copied')),
      () => notify(t('common.copyFailed')),
    )

  const { boards, items, deleted, ...rest } = info ?? {}

  return (
    <>
      <SectionTitle>{t('settings.sections.developer')}</SectionTitle>
      <Group
        title={t('settings.developer.info')}
        note={
          <button className={`${rowButton} mt-1`} onClick={() => void copy()} disabled={!info}>
            {t('settings.developer.copyAll')}
          </button>
        }
      >
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 px-4 py-3.5 font-mono text-xs">
          {Object.entries(rest).map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="m-0 select-text break-all">{String(v)}</dd>
            </div>
          ))}
        </dl>
      </Group>

      <Group title={t('settings.developer.data')}>
        <Row label={t('settings.developer.boards')}><span className="font-mono text-sm tabular-nums">{boards ?? '–'}</span></Row>
        <Row label={t('settings.developer.items')}><span className="font-mono text-sm tabular-nums">{items ?? '–'}</span></Row>
        <Row label={t('settings.developer.deleted')}><span className="font-mono text-sm tabular-nums">{deleted ?? '–'}</span></Row>
        <Row label={t('settings.developer.reload')} hint={t('settings.developer.reloadHint')}>
          <button className={rowButton} onClick={() => location.reload()}>↻</button>
        </Row>
      </Group>

      <Group title={t('settings.developer.tools')}>
        {/* El inspector solo existe en builds de debug: en las publicadas no se puede abrir. */}
        {desktop && debugBuild && (
          <button className={action} onClick={() => void import('@tauri-apps/api/core').then(({ invoke }) => invoke('open_devtools'))}>
            {t('settings.developer.devtools')}
          </button>
        )}
        {desktop && (
          <button
            className={action}
            onClick={() =>
              void Promise.all([import('@tauri-apps/api/path'), import('@tauri-apps/plugin-opener')]).then(async ([{ appLogDir }, { revealItemInDir }]) =>
                revealItemInDir(await appLogDir()),
              )
            }
          >
            {t('settings.developer.logs')}
          </button>
        )}
        <button
          className={action}
          disabled={!info}
          onClick={() => info && void exportDiagnostics(info).then((done) => done !== false && notify(t('settings.developer.exported')))}
        >
          {t('settings.developer.exportDiagnostics')}
        </button>
        <button
          className={action}
          onClick={() => {
            updateSettings({ onboarding: { version: 0, forced: true } })
            location.hash = ''
            location.reload()
          }}
        >
          {t('settings.developer.replayWelcome')}
        </button>
        <button
          className={`${action} ${confirmReset ? 'text-[#e5484d]' : ''}`}
          onBlur={() => setConfirmReset(false)}
          onClick={() => {
            if (!confirmReset) return setConfirmReset(true)
            // La bienvenida ya hecha se conserva: restablecer no debe volver a mostrarla.
            const { onboarding, analyticsNoticeAt } = s
            resetSettings()
            updateSettings({ onboarding, analyticsNoticeAt })
            setConfirmReset(false)
            notify(t('settings.developer.resetDone'))
          }}
        >
          {confirmReset ? t('settings.developer.resetConfirm') : t('settings.developer.resetSettings')}
        </button>
      </Group>

      <Flags />
    </>
  )
}

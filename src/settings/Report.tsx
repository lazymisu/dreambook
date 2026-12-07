import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { collectDiagnostics, diagnosticsText, issueBody, issueUrl, type Diagnostics, type IssueKind as Kind } from '../diagnostics'
import { t } from '../i18n'
import { IconExternal } from '../icons'
import { ease } from '../ItemCard'
import { openExternal } from '../platform'
import { fieldBox, primaryButton } from '../Sheet'
import { Group, Row, SectionTitle, Segmented, Toggle } from './ui'

export function Report({ notify }: { notify: (text: string) => void }) {
  const [kind, setKind] = useState<Kind>('bug')
  const [title, setTitle] = useState('')
  const [what, setWhat] = useState('')
  const [steps, setSteps] = useState('')
  const [include, setInclude] = useState(true)
  const [preview, setPreview] = useState(false)
  const [diagnostics, setDiagnostics] = useState<Diagnostics>()

  useEffect(() => {
    void collectDiagnostics().then(setDiagnostics)
  }, [])

  const body = issueBody({ kind, what, steps, diagnostics: include ? diagnostics : undefined })
  const ready = !!title.trim() && !!what.trim()
  const field = `${fieldBox} !text-[15px]`

  return (
    <>
      <SectionTitle>{t('settings.sections.report')}</SectionTitle>
      <p className="m-0 mb-5 text-[15px] leading-relaxed text-muted">{t('settings.report.intro')}</p>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (ready) void openExternal(issueUrl(title.trim(), body, kind))
        }}
      >
        <Segmented<Kind>
          label={t('settings.report.kind')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'bug', label: t('settings.report.bug') },
            { value: 'idea', label: t('settings.report.idea') },
          ]}
        />
        <label className="flex flex-col gap-1.5">
          <span className="px-1 text-[13px] font-medium text-muted">{t('settings.report.titleLabel')}</span>
          <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === 'bug' ? t('settings.report.titleBug') : t('settings.report.titleIdea')} autoComplete="off" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="px-1 text-[13px] font-medium text-muted">{kind === 'bug' ? t('settings.report.what') : t('settings.report.whatIdea')}</span>
          <textarea className={`${field} resize-none`} rows={4} value={what} onChange={(e) => setWhat(e.target.value)} placeholder={kind === 'bug' ? t('settings.report.whatPlaceholder') : t('settings.report.whatIdeaPlaceholder')} />
        </label>
        {kind === 'bug' && (
          <label className="flex flex-col gap-1.5">
            <span className="px-1 text-[13px] font-medium text-muted">{t('settings.report.steps')}</span>
            <textarea className={`${field} resize-none`} rows={3} value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={t('settings.report.stepsPlaceholder')} />
          </label>
        )}
        <Group>
          <Row label={t('settings.report.include')} hint={t('settings.report.includeHint')} htmlFor="include-diagnostics">
            <Toggle id="include-diagnostics" checked={include} onChange={setInclude} />
          </Row>
          {include && (
            <div className="px-4 pb-3.5">
              <button type="button" className="press border-0 bg-transparent p-0 text-[13px] font-medium text-accent" onClick={() => setPreview(!preview)} aria-expanded={preview}>
                {preview ? t('settings.report.hide') : t('settings.report.preview')}
              </button>
              <AnimatePresence initial={false}>
                {preview && (
                  <motion.pre
                    className="m-0 overflow-hidden whitespace-pre-wrap break-all font-mono text-[11px] leading-relaxed text-muted"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1, marginTop: 8 }}
                    exit={{ height: 0, opacity: 0, marginTop: 0 }}
                    transition={{ duration: 0.25, ease }}
                  >
                    {diagnostics ? diagnosticsText(diagnostics) : '…'}
                  </motion.pre>
                )}
              </AnimatePresence>
            </div>
          )}
        </Group>
        <div className="flex flex-col gap-2">
          <button className={`${primaryButton} flex items-center justify-center gap-2 disabled:opacity-50`} disabled={!ready}>
            {t('settings.report.open')}
            <IconExternal size={17} />
          </button>
          <button
            type="button"
            disabled={!ready}
            className="press h-12 w-full rounded-2xl border-0 bg-soft text-[15px] font-medium text-fg disabled:opacity-50"
            onClick={() =>
              void navigator.clipboard.writeText(`# ${title.trim()}\n\n${body}`).then(
                () => notify(t('settings.report.copied')),
                () => notify(t('common.copyFailed')),
              )
            }
          >
            {t('settings.report.copy')}
          </button>
          <p className="m-0 mt-1 text-center text-xs text-muted">{t('settings.report.privateNote')}</p>
        </div>
      </form>
    </>
  )
}

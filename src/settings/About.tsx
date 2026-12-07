import { t } from '../i18n'
import { IconExternal } from '../icons'
import { openExternal } from '../platform'
import { Group, Row } from './ui'

export const REPO = 'https://github.com/lazymisu/dreambook'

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
      <Group>
        <button className="press flex min-h-14 w-full items-center gap-3 border-0 bg-transparent px-4 text-left text-[15px] font-medium text-fg" onClick={() => void openExternal(REPO)}>
          <span className="flex-1">{t('settings.about.repo')}</span>
          <IconExternal size={17} />
        </button>
      </Group>
      <Group>
        <Row label={t('settings.about.credits')} hint={t('settings.about.creditsBody')} />
      </Group>
    </>
  )
}

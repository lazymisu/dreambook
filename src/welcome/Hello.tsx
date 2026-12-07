import { t } from '../i18n'
import { Segmented } from '../settings/ui'
import { updateSettings, useSettings, type Language } from '../settings'
import { Body, Title } from './ui'

export function Hello() {
  const s = useSettings()
  return (
    <>
      <div className="relative mb-8 size-[96px]">
        <div className="glow pointer-events-none absolute -inset-16 opacity-60" aria-hidden />
        <img src="/icon.svg" alt="" className="relative size-[96px] rounded-[26px] shadow-[0_18px_40px_rgb(0_0_0/0.35)]" />
      </div>
      <Title>{t('welcome.hello.title')}</Title>
      <Body>{t('welcome.hello.body')}</Body>
      <div className="mt-8 w-full max-w-[320px]">
        <Segmented<Language>
          label={t('welcome.hello.language')}
          value={s.language}
          onChange={(language) => updateSettings({ language })}
          options={[
            { value: 'system', label: t('settings.system') },
            { value: 'es', label: 'Español' },
            { value: 'en', label: 'English' },
          ]}
        />
      </div>
    </>
  )
}

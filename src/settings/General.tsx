import { t } from '../i18n'
import { isTauri } from '../platform'
import { updateSettings, useSettings, type Language } from '../settings'
import { Group, Row, SectionTitle, Segmented, Toggle } from './ui'

const touch = () => matchMedia('(pointer: coarse)').matches

export function General() {
  const s = useSettings()
  return (
    <>
      <SectionTitle>{t('settings.sections.general')}</SectionTitle>
      <Group note={t('settings.languageHint', { device: touch() ? t('settings.deviceTouch') : t('settings.device') })}>
        <Row label={t('settings.language')} stack>
          <Segmented<Language>
            label={t('settings.language')}
            value={s.language}
            onChange={(language) => updateSettings({ language })}
            // Cada idioma se nombra en sí mismo, para encontrarlo aunque no entiendas el actual.
            options={[
              { value: 'system', label: t('settings.system') },
              { value: 'es', label: 'Español' },
              { value: 'en', label: 'English' },
            ]}
          />
        </Row>
      </Group>
      {isTauri() && (
        <Group>
          <Row label={t('settings.startup')} stack>
            <Segmented
              label={t('settings.startup')}
              value={s.startup}
              onChange={(startup) => updateSettings({ startup })}
              options={[
                { value: 'last', label: t('settings.startupLast') },
                { value: 'launcher', label: t('settings.startupLauncher') },
              ]}
            />
          </Row>
        </Group>
      )}
      <Group>
        <Row label={t('settings.linkPreviews')} hint={t('settings.linkPreviewsHint')} htmlFor="link-previews">
          <Toggle id="link-previews" checked={s.linkPreviews} onChange={(linkPreviews) => updateSettings({ linkPreviews })} />
        </Row>
      </Group>
    </>
  )
}

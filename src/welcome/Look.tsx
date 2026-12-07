import { t } from '../i18n'
import { IconPalette } from '../icons'
import { AccentPicker, ThemePicker } from '../settings/Appearance'
import { Art, Body, Title } from './ui'

export function Look() {
  return (
    <>
      <Art>
        <IconPalette size={32} />
      </Art>
      <Title>{t('welcome.look.title')}</Title>
      <Body>{t('welcome.look.body')}</Body>
      <div className="mt-7 w-full rounded-2xl bg-soft">
        <ThemePicker />
        <div className="flex justify-center border-t border-fg/[0.06]">
          <AccentPicker className="justify-center p-4" />
        </div>
      </div>
    </>
  )
}

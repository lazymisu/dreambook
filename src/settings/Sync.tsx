import { t } from '../i18n'
import { IconSync } from '../icons'
import { SectionTitle } from './ui'

/** Sección de muestra para la Fase 4 (sincronización). Solo se ve con el experimento activado. */
export function Sync() {
  return (
    <>
      <SectionTitle>{t('settings.sections.sync')}</SectionTitle>
      <div className="flex flex-col items-center rounded-2xl bg-soft px-6 py-10 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-accent/15 text-accent">
          <IconSync size={24} />
        </div>
        <span className="tag mt-4 bg-fg/10 text-muted">{t('settings.sync.soon')}</span>
        <p className="m-0 mt-3 max-w-sm text-[15px] leading-relaxed text-muted">{t('settings.sync.body')}</p>
      </div>
    </>
  )
}

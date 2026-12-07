import { motion } from 'motion/react'
import { t } from '../i18n'
import { track } from '../analytics'
import { ACCENTS, updateSettings, useSettings, type Settings, type Theme } from '../settings'

/** Cambia un ajuste de apariencia y lo registra (sirve para el experimento ajustes-sin-apariencia). */
const change = (patch: Partial<Settings>) => {
  updateSettings(patch)
  for (const [setting, value] of Object.entries(patch)) track('apariencia_cambiada', { setting, value: String(value) })
}
import { Group, Row, SectionTitle, Segmented, Toggle } from './ui'

// Colores fijos de cada tema para las miniaturas (no dependen del tema actual).
const PALETTE = {
  dark: { bg: '#09090c', card: '#15141b', line: '#f4f2f7' },
  light: { bg: '#f6f5f2', card: '#ffffff', line: '#121117' },
}

/** Miniatura de un tablero en ese tema; "sistema" la parte en diagonal. */
function Preview({ theme }: { theme: Theme }) {
  const half = (mode: 'dark' | 'light') => {
    const c = PALETTE[mode]
    return (
      <div className="absolute inset-0 p-2" style={{ background: c.bg, clipPath: theme === 'system' ? (mode === 'light' ? 'polygon(0 0, 100% 0, 0 100%)' : 'polygon(100% 0, 100% 100%, 0 100%)') : undefined }}>
        <div className="mb-1.5 h-1.5 w-8 rounded-full opacity-80" style={{ background: c.line }} />
        <div className="grid grid-cols-3 gap-1">
          {[14, 20, 11, 18, 12, 16].map((h, i) => (
            <div key={i} className="rounded-[4px]" style={{ height: h, background: i === 1 ? 'var(--accent)' : c.card, boxShadow: mode === 'light' ? '0 0 0 1px rgb(0 0 0/0.06)' : undefined }} />
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl">
      {theme !== 'dark' && half('light')}
      {theme !== 'light' && half('dark')}
    </div>
  )
}

/** Las tres miniaturas de tema; elegir una lo aplica al instante. */
export function ThemePicker() {
  const s = useSettings()
  const themes: { value: Theme; label: string }[] = [
    { value: 'system', label: t('settings.system') },
    { value: 'light', label: t('settings.light') },
    { value: 'dark', label: t('settings.dark') },
  ]
  return (
    <div role="radiogroup" aria-label={t('settings.theme')} className="grid grid-cols-3 gap-3 p-3">
      {themes.map((o) => (
        <button key={o.value} role="radio" aria-checked={s.theme === o.value} onClick={() => change({ theme: o.value })} className="press flex flex-col items-center gap-2 border-0 bg-transparent p-0 text-fg">
          <div className={`w-full rounded-[14px] p-[3px] ring-2 transition-shadow ${s.theme === o.value ? 'ring-accent' : 'ring-transparent'}`}>
            <Preview theme={o.value} />
          </div>
          <span className={`text-[13px] ${s.theme === o.value ? 'font-semibold' : 'text-muted'}`}>{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Las muestras de color de acento. */
export function AccentPicker({ className = 'p-4' }: { className?: string }) {
  const s = useSettings()
  return (
    <div role="radiogroup" aria-label={t('settings.accent')} className={`flex flex-wrap gap-3 ${className}`}>
      {ACCENTS.map((a) => (
        <button
          key={a}
          role="radio"
          aria-checked={s.accent === a}
          aria-label={t(`settings.accents.${a}`)}
          title={t(`settings.accents.${a}`)}
          onClick={() => change({ accent: a })}
          // Cada muestra toma su color con el mismo mecanismo que <html> (ver .accent-swatch en styles.css).
          data-accent={a}
          className="accent-swatch press relative grid size-10 place-items-center rounded-full border-0 p-0"
        >
          {s.accent === a && <motion.span layoutId="accent-ring" className="absolute -inset-[5px] rounded-full ring-2 ring-fg/70" transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }} />}
        </button>
      ))}
    </div>
  )
}

export function Appearance() {
  const s = useSettings()
  return (
    <>
      <SectionTitle>{t('settings.sections.appearance')}</SectionTitle>
      <Group title={t('settings.theme')}>
        <ThemePicker />
      </Group>
      <Group title={t('settings.accent')}>
        <AccentPicker />
      </Group>
      <Group>
        <Row label={t('settings.cardSize')} stack>
          <Segmented
            label={t('settings.cardSize')}
            value={s.cardSize}
            onChange={(cardSize) => change({ cardSize })}
            options={[
              { value: 'compacto', label: t('settings.compact') },
              { value: 'normal', label: t('settings.normal') },
              { value: 'grande', label: t('settings.large') },
            ]}
          />
        </Row>
        <Row label={t('settings.reduceMotion')} hint={t('settings.reduceMotionHint')} htmlFor="reduce-motion">
          <Toggle id="reduce-motion" checked={s.reduceMotion === 'always'} onChange={(on) => change({ reduceMotion: on ? 'always' : 'system' })} />
        </Row>
      </Group>
    </>
  )
}

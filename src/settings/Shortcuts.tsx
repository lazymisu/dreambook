import { t } from '../i18n'
import { isMac } from '../platform'
import { Group, Row, SectionTitle } from './ui'

/** Tecla dibujada; en Windows y Linux ⌘ se lee Ctrl. */
function Keys({ keys }: { keys: string[] }) {
  const mod = isMac() ? '⌘' : 'Ctrl'
  return (
    <span className="flex gap-1">
      {keys.map((k) => (
        <kbd key={k} className="grid h-7 min-w-7 place-items-center rounded-lg bg-fg/10 px-2 font-sans text-[13px] font-medium shadow-[inset_0_-1px_0_rgb(0_0_0/0.15)]">
          {k === 'mod' ? mod : k}
        </kbd>
      ))}
    </span>
  )
}

export function Shortcuts() {
  const keys: [string, string[]][] = [
    ['paste', ['mod', 'V']],
    ['add', ['mod', 'K']],
    ['search', ['mod', 'K']],
    ['settings', ['mod', ',']],
    ['close', ['esc']],
    ['shoot', ['␣']],
  ]
  const gestures = ['hold', 'drag', 'swipe', 'drop'] as const
  return (
    <>
      <SectionTitle>{t('settings.sections.shortcuts')}</SectionTitle>
      <Group>
        {keys.map(([k, combo]) => (
          <Row key={k} label={t(`settings.shortcuts.${k as 'paste'}`)}>
            <Keys keys={combo} />
          </Row>
        ))}
      </Group>
      <Group title={t('settings.shortcuts.gestures')}>
        {gestures.map((g) => (
          <Row key={g} label={t(`settings.shortcuts.${g}`)} hint={t(`settings.shortcuts.${g}Hint`)} />
        ))}
      </Group>
    </>
  )
}

// Bienvenida guiada del primer arranque: deja todo listo paso a paso (carpeta, permisos, apariencia)
// y termina con el aviso de estadísticas, al pie del último paso. Escritorio y web tienen pasos distintos. El progreso se guarda,
// así que si se cierra la app retoma donde quedó.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useEffect, useState, type ReactNode } from 'react'
import { analyticsConfigured, track } from './analytics'
import { useFlag } from './flags'
import { t } from './i18n'
import { IconBack } from './icons'
import { ease } from './ItemCard'
import { isTauri } from './platform'
import { getSettings, updateSettings, useSettings } from './settings'
import { Toggle } from './settings/ui'
import { CameraStep } from './welcome/CameraStep'
import { Hello } from './welcome/Hello'
import { InstallStep, installAvailable } from './welcome/InstallStep'
import { Look } from './welcome/Look'
import { StorageStep } from './welcome/StorageStep'
import { bigButton } from './welcome/ui'
import { VaultStep } from './welcome/VaultStep'

/** Sube este número para volver a mostrar la bienvenida a todos (por ejemplo, con un paso nuevo importante). */
export const WELCOME_VERSION = 1

export const welcomePending = () => getSettings().onboarding.version < WELCOME_VERSION
export const finishWelcome = () => updateSettings({ onboarding: { version: WELCOME_VERSION, doneAt: Date.now() } })

interface Step {
  id: string
  view: ReactNode
  /** Se puede saltar ("Ahora no"). */
  optional?: boolean
  /** Falta algo para seguir. */
  blocked?: boolean
}

interface Props {
  /** Escritorio: vault abierto (si ya hay uno). */
  vault?: string
  onVault: (path: string) => void
  onDone: () => void
}

export function Welcome({ vault, onVault, onDone }: Props) {
  const desktop = isTauri()
  const reduce = useReducedMotion()
  const [index, setIndex] = useState(() => getSettings().onboarding.step ?? 0)
  const [dir, setDir] = useState(1)
  // Quien ya tiene tableros (p. ej. al repetir la bienvenida) no va a "crear el primero".
  const [hasBoards, setHasBoards] = useState(false)
  const hideAppearance = useFlag('hide-appearance')

  const steps: Step[] = [
    { id: 'hello', view: <Hello /> },
    ...(desktop
      ? [
          { id: 'vault', view: <VaultStep vault={vault} onVault={onVault} />, blocked: !vault },
          { id: 'camera', view: <CameraStep />, optional: true },
        ]
      : [
          { id: 'storage', view: <StorageStep /> },
          ...(installAvailable() ? [{ id: 'install', view: <InstallStep />, optional: true }] : []),
        ]),
    // Flag `hide-appearance`: sin el paso de apariencia, igual que en Ajustes.
    ...(hideAppearance ? [] : [{ id: 'look', view: <Look /> }]),
  ]
  const i = Math.min(index, steps.length - 1)
  const step = steps[i]
  const last = i === steps.length - 1

  useEffect(() => {
    updateSettings({ onboarding: { ...getSettings().onboarding, step: i } })
  }, [i])

  useEffect(() => {
    if (!last) return
    void import('./db').then((db) => db.listBoards()).then((b) => setHasBoards(b.length > 0), () => {})
  }, [last, vault])

  const go = (to: number) => {
    setDir(to > i ? 1 : -1)
    setIndex(to)
  }
  const settings = useSettings()
  // Al terminar, el aviso de estadísticas ya se leyó (está en el último paso).
  const finish = () => {
    updateSettings({ analyticsNoticeAt: getSettings().analyticsNoticeAt ?? Date.now() })
    finishWelcome()
    track('welcome_completed', { count: steps.length })
    onDone()
  }
  const next = () => {
    if (step.blocked) return
    if (last) finish()
    else go(i + 1)
  }

  // Enter avanza (fuera de campos de texto); Escape no cierra: la bienvenida se completa o se salta paso a paso.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.defaultPrevented || (e.target as HTMLElement).closest('input, textarea, button')) return
      e.preventDefault()
      next()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const offset = reduce ? 0 : 48
  return (
    <motion.div
      role="dialog"
      aria-modal
      aria-label={t('welcome.label')}
      className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-bg"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
    >
      <div className="glow pointer-events-none absolute left-1/2 top-[-280px] size-[640px] -translate-x-1/2 opacity-25" aria-hidden />

      {/* Progreso: un punto por paso; el actual se alarga. */}
      <div className="relative flex h-[calc(56px+var(--safe-top))] flex-none items-end justify-center pb-3" aria-label={t('welcome.progress', { n: i + 1, total: steps.length })} role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={i + 1}>
        {i > 0 && (
          <button aria-label={t('common.back')} className="press absolute bottom-1.5 left-4 grid size-9 place-items-center rounded-full border-0 bg-transparent p-0 text-muted hover:text-fg" onClick={() => go(i - 1)}>
            <IconBack size={20} />
          </button>
        )}
        <div className="flex gap-1.5">
          {steps.map((s, k) => (
            <motion.span key={s.id} className={`h-1.5 rounded-full ${k <= i ? 'bg-fg' : 'bg-fg/20'}`} animate={{ width: k === i ? 22 : 6 }} transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }} />
          ))}
        </div>
      </div>

      <div className="no-scrollbar relative min-h-0 flex-1 overflow-y-auto">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.section
            key={step.id}
            custom={dir}
            className="mx-auto flex min-h-full w-full max-w-[460px] flex-col items-center justify-center px-6 py-8 text-center"
            initial={{ opacity: 0, x: dir * offset }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -dir * offset, transition: { duration: 0.15 } }}
            transition={{ duration: 0.32, ease }}
          >
            {step.view}
          </motion.section>
        </AnimatePresence>
      </div>

      <footer className="relative mx-auto flex w-full max-w-[460px] flex-none flex-col items-center gap-3 px-6 pb-[calc(24px+env(safe-area-inset-bottom))] pt-3">
        {last && analyticsConfigured() && (
          <label htmlFor="welcome-analytics" className="flex w-full items-center gap-3 rounded-2xl bg-soft px-4 py-3 text-left text-[13px] leading-snug text-muted">
            <span className="flex-1">{t('welcome.analytics')}</span>
            <Toggle id="welcome-analytics" checked={settings.analytics} onChange={(analytics) => updateSettings({ analytics })} />
          </label>
        )}
        <button className={`${bigButton} ${step.blocked ? 'invisible' : ''}`} disabled={step.blocked} onClick={next}>
          {i === 0 ? t('welcome.start') : last ? (hasBoards ? t('welcome.finishBoards') : t('welcome.finish')) : t('welcome.next')}
        </button>
        <button
          className={`press h-8 border-0 bg-transparent px-3 text-[14px] text-muted hover:text-fg ${step.optional ? '' : 'invisible'}`}
          tabIndex={step.optional ? 0 : -1}
          onClick={() => {
            // "Ahora no" en el último paso también termina.
            if (last) finish()
            else go(i + 1)
          }}
        >
          {t('welcome.skip')}
        </button>
      </footer>
    </motion.div>
  )
}

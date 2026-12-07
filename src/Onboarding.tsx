import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { t } from './i18n'
import { ease } from './ItemCard'

/** Alto visible real (descuenta el teclado en iOS, donde position: fixed no se ajusta). */
function useVisibleHeight() {
  const [h, setH] = useState<number>()
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => setH(vv.height)
    update()
    vv.addEventListener('resize', update)
    return () => vv.removeEventListener('resize', update)
  }, [])
  return h
}

const Arrow = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

/** Un solo paso: el nombre del primer tablero y una flecha. */
export function Onboarding({ onCreate }: { onCreate: (name: string) => Promise<void> }) {
  const [name, setName] = useState('')
  const [leaving, setLeaving] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [lift, setLift] = useState(0)
  const height = useVisibleHeight()
  const ready = name.trim().length > 0
  // Grande, pero sin cortar "Nombre del tablero" en teléfonos angostos.
  const size = typeof innerWidth === 'number' ? Math.min(34, Math.max(24, Math.round((innerWidth - 56 - 70) / 9.6))) : 34

  useEffect(() => input.current?.focus({ preventScroll: true }), [])

  const submit = async () => {
    if (!ready || leaving) return
    // El nombre sube hasta donde estará el título del tablero.
    const top = box.current?.getBoundingClientRect().top ?? 0
    setLift(top - 128)
    setLeaving(true)
    input.current?.blur()
    await new Promise((r) => setTimeout(r, 380))
    await onCreate(name.trim())
  }

  return (
    <main className="relative overflow-hidden" style={{ height: height ?? '100dvh' }}>
      <motion.div
        className="glow pointer-events-none absolute left-1/2 top-1/2 size-[560px] -translate-x-1/2 -translate-y-1/2 opacity-25"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: leaving ? 0 : 0.25, scale: 1 }}
        transition={{ duration: 0.8, ease }}
        aria-hidden
      />
      <form
        className="absolute inset-x-7 top-1/2 -translate-y-1/2"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <motion.div
          ref={box}
          initial={{ opacity: 0, y: 12 }}
          animate={leaving ? { opacity: 1, y: -lift, x: -4, scale: 40 / size } : { opacity: 1, y: 0, x: 0, scale: 1 }}
          transition={leaving ? { type: 'spring', duration: 0.42, bounce: 0.1 } : { duration: 0.45, ease, delay: 0.1 }}
          style={{ transformOrigin: 'left center' }}
          className="flex items-center gap-3.5"
        >
          <label htmlFor="first-board" className="sr-only">{t('common.boardName')}</label>
          <input
            ref={input}
            id="first-board"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('common.boardName')}
            enterKeyHint="go"
            autoComplete="off"
            autoCapitalize="sentences"
            className="h-14 min-w-0 flex-1 border-0 bg-transparent p-0 font-semibold tracking-[-0.035em] caret-accent outline-none placeholder:text-fg/25"
            style={{ fontSize: size }}
          />
          <motion.button
            type="submit"
            aria-label={t('onboarding.continue')}
            disabled={!ready}
            animate={{ opacity: leaving ? 0 : 1, scale: ready ? 1 : 0.9 }}
            transition={{ type: 'spring', duration: 0.3, bounce: 0.3 }}
            className={`press grid size-14 flex-none place-items-center rounded-full border-0 p-0 transition-colors duration-200 disabled:opacity-100 ${
              ready ? 'bg-fg text-bg shadow-[0_10px_30px_color-mix(in_srgb,var(--accent)_30%,transparent)]' : 'bg-fg/[0.07] text-fg/30'
            }`}
          >
            <Arrow />
          </motion.button>
        </motion.div>
        <motion.div
          className={`mt-3.5 h-[1.5px] origin-left rounded-full transition-colors duration-200 ${ready ? 'bg-accent' : 'bg-fg/15'}`}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1, opacity: leaving ? 0 : 1 }}
          transition={{ duration: 0.6, ease, delay: 0.15 }}
          aria-hidden
        />
      </form>
    </main>
  )
}

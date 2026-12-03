import { motion } from 'motion/react'
import { useState } from 'react'
import { IconLink, IconPlus } from './icons'
import { ease, Wave } from './ItemCard'

const SUGGESTIONS = ['Moodboard', 'Viaje', 'Branding', 'Mi casa', 'Recetas', 'Música']

/** Una referencia de muestra que flota en la escena. */
function Floating({ x, y, r, delay, children, className = '' }: { x: string; y: string; r: number; delay: number; children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      className={`absolute ${className}`}
      style={{ left: x, top: y }}
      initial={{ opacity: 0, y: 40, scale: 0.8, rotate: r * 2 }}
      animate={{ opacity: 1, y: 0, scale: 1, rotate: r }}
      transition={{ type: 'spring', duration: 0.7, bounce: 0.3, delay }}
      aria-hidden
    >
      <motion.div
        animate={{ y: [0, -8, 0], rotate: [0, r > 0 ? 1.5 : -1.5, 0] }}
        transition={{ duration: 5 + delay * 4, repeat: Infinity, ease: 'easeInOut', delay: delay + 0.6 }}
      >
        {children}
      </motion.div>
    </motion.div>
  )
}

const card = 'rounded-[20px] shadow-[0_18px_40px_rgb(0_0_0/0.35),0_0_0_1px_var(--line)]'

function Scene() {
  return (
    <div className="pointer-events-none relative mx-auto h-[min(46dvh,400px)] w-full max-w-md select-none">
      <div className="absolute left-1/2 top-1/2 size-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent opacity-30 blur-[80px]" />
      <Floating x="6%" y="12%" r={-8} delay={0.05}>
        <div className={`${card} flex h-36 w-28 items-end bg-[#e8a07a] p-2.5 font-mono text-[10px] text-black/70`}>#E8A07A</div>
      </Floating>
      <Floating x="36%" y="2%" r={4} delay={0.12}>
        <div className={`${card} w-40 bg-card p-3.5`}>
          <p className="m-0 text-[13px] leading-snug">La luz entra de lado y todo se vuelve más cálido.</p>
          <div className="mt-2 text-[10px] text-muted">Nota</div>
        </div>
      </Floating>
      <Floating x="70%" y="18%" r={9} delay={0.2}>
        <div className={`${card} grid size-24 place-items-center bg-accent`}>
          <span className="tag bg-black/30">GIF</span>
        </div>
      </Floating>
      <Floating x="12%" y="56%" r={5} delay={0.28}>
        <div className={`${card} w-44 bg-card p-3 font-mono text-[10px] leading-relaxed`}>
          <span className="text-[#c98a6b]">const</span> <span className="text-[#80a665]">sueño</span> = <span className="text-[#c98a6b]">'grande'</span>
        </div>
      </Floating>
      <Floating x="58%" y="52%" r={-6} delay={0.34}>
        <div className={`${card} flex w-36 items-center gap-2.5 bg-card p-3`}>
          <span className="grid size-8 flex-none place-items-center rounded-full bg-accent text-on-accent">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" /></svg>
          </span>
          <Wave seed="onboarding" progress={0.45} bars={12} height={20} />
        </div>
      </Floating>
      <Floating x="40%" y="78%" r={-3} delay={0.4}>
        <div className={`${card} flex items-center gap-2 bg-card px-3.5 py-2.5 text-xs`}>
          <IconLink size={14} />
          dezeen.com
        </div>
      </Floating>
      <Floating x="80%" y="74%" r={12} delay={0.46}>
        <div className={`${card} size-14 bg-[#2c5a8a]`} />
      </Floating>
    </div>
  )
}

export function Onboarding({ onCreate }: { onCreate: (name: string) => Promise<void> }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const words = ['Todo', 'lo', 'que', 'te', 'inspira,', 'en', 'un', 'lugar.']
  const submit = async (value: string) => {
    if (!value.trim() || busy) return
    setBusy(true)
    await onCreate(value.trim())
  }
  return (
    <main className="relative flex min-h-dvh flex-col overflow-x-clip pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(20px,env(safe-area-inset-top))]">
      <motion.div className="px-6 font-mono text-xs tracking-[0.14em] text-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
        DREAMBOOK
      </motion.div>

      <Scene />

      <div className="mx-auto mt-auto w-full max-w-md px-6">
        <h1 className="m-0 text-[38px] font-semibold leading-[1.02] tracking-[-0.045em]">
          {words.map((w, i) => (
            <motion.span
              key={i}
              className="inline-block whitespace-pre"
              initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.45, ease, delay: 0.35 + i * 0.045 }}
            >
              {w}{' '}
            </motion.span>
          ))}
        </h1>
        <motion.p
          className="mb-0 mt-3 text-[15px] leading-relaxed text-muted"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease, delay: 0.75 }}
        >
          Imágenes, colores, código, notas, enlaces y sonidos. Copias, pegas y queda en tus tableros.
        </motion.p>

        <motion.form
          className="mt-7"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease, delay: 0.9 }}
          onSubmit={(e) => {
            e.preventDefault()
            void submit(name)
          }}
        >
          <label htmlFor="first-board" className="mb-2 block text-[13px] text-muted">Ponle nombre a tu primer tablero</label>
          <div className="glass flex items-center gap-1.5 rounded-full p-1.5 focus-within:ring-2 focus-within:ring-accent/60">
            <input
              id="first-board"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Moodboard sala"
              enterKeyHint="go"
              autoComplete="off"
              className="h-[52px] min-w-0 flex-1 border-0 bg-transparent pl-4 text-[17px] outline-none placeholder:text-muted/70"
            />
            <motion.button
              type="submit"
              aria-label="Crear tablero"
              disabled={!name.trim() || busy}
              animate={{ scale: name.trim() ? 1 : 0.92 }}
              transition={{ type: 'spring', duration: 0.3, bounce: 0.3 }}
              className="press grid size-[52px] flex-none place-items-center rounded-full border-0 bg-fg p-0 text-bg"
            >
              <IconPlus />
            </motion.button>
          </div>
          <div className="no-scrollbar -mx-6 mt-3 flex gap-1.5 overflow-x-auto px-6">
            {SUGGESTIONS.map((s, i) => (
              <motion.button
                key={s}
                type="button"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, ease, delay: 1 + i * 0.04 }}
                onClick={() => void submit(s)}
                className="press flex-none rounded-full border-0 bg-soft px-3.5 py-2 text-[13px] text-fg"
              >
                {s}
              </motion.button>
            ))}
          </div>
        </motion.form>
      </div>
    </main>
  )
}

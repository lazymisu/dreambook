import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'

export interface HaloAction {
  key: string
  label: string
  icon: ReactNode
  run: () => void
  danger?: boolean
}

export interface HaloState {
  itemId: string
  rect: DOMRect
  actions: HaloAction[]
  points: { x: number; y: number }[]
  side: 1 | -1
}

const SIZE = 54
const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b)

/** Arco de acciones pegado al lado de la tarjeta con más espacio libre. */
export function haloLayout(rect: DOMRect, n: number) {
  const vw = innerWidth
  const vh = innerHeight
  const side: 1 | -1 = vw - rect.right >= rect.left ? 1 : -1
  const edge = side > 0 ? rect.right : rect.left
  const gap = 62
  const span = ((n - 1) * gap) / 2
  const cy = clamp(rect.top + rect.height / 2, 70 + span, vh - 70 - span)
  const points = Array.from({ length: n }, (_, i) => {
    const t = i - (n - 1) / 2
    const bulge = 26 - t * t * 5
    const x = clamp(edge + side * (SIZE / 2 + 10 + bulge), SIZE / 2 + 8, vw - SIZE / 2 - 8)
    return { x, y: cy + t * gap }
  })
  return { points, side }
}

/** Ángulo (rad) entre dos vectores: sirve para saber si el dedo apunta a una acción. */
export const angleBetween = (a: [number, number], b: [number, number]) => {
  const d = Math.hypot(...a) * Math.hypot(...b)
  return d ? Math.acos(clamp((a[0] * b[0] + a[1] * b[1]) / d, -1, 1)) : Math.PI
}

interface Props {
  state?: HaloState
  hot?: string
  onClose: () => void
}

export function Halo({ state, hot, onClose }: Props) {
  return (
    <AnimatePresence>
      {state && (
        <>
          <motion.div
            key="veil"
            className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.18 }}
            onPointerDown={onClose}
            onContextMenu={(e) => e.preventDefault()}
          />
          <div key="halo" role="menu" aria-label="Acciones del elemento">
            {state.actions.map((a, i) => {
              const p = state.points[i]
              const isHot = hot === a.key
              return (
                <motion.div
                  key={a.key}
                  className="group fixed z-[60]"
                  style={{ left: p.x - SIZE / 2, top: p.y - SIZE / 2 }}
                  initial={{ opacity: 0, scale: 0.4, x: -state.side * 36 }}
                  animate={{ opacity: 1, scale: isHot ? 1.16 : 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.5, x: -state.side * 24, transition: { duration: 0.12 } }}
                  transition={{ default: { type: 'spring', duration: 0.32, bounce: 0.25, delay: i * 0.025 }, scale: { type: 'spring', duration: 0.2, bounce: 0.3 } }}
                >
                  <button
                    role="menuitem"
                    aria-label={a.label}
                    autoFocus={i === 0}
                    className={`glass grid size-[54px] place-items-center rounded-full p-0 transition-colors duration-150 ${
                      isHot ? '!border-transparent !bg-accent text-on-accent' : a.danger ? 'text-[#ff8a8a]' : 'text-fg'
                    }`}
                    onClick={() => {
                      onClose()
                      a.run()
                    }}
                  >
                    {a.icon}
                  </button>
                  <span
                    className={`glass pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-medium transition-opacity duration-150 ${
                      isHot ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                    style={state.side > 0 ? { right: SIZE + 8 } : { left: SIZE + 8 }}
                  >
                    {a.label}
                  </span>
                </motion.div>
              )
            })}
          </div>
          <motion.p
            key="hint"
            className="pointer-events-none fixed inset-x-0 bottom-[calc(28px+env(safe-area-inset-bottom))] z-[60] m-0 text-center text-[13px] text-white/80"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, delay: 0.15 }}
          >
            <span className="touch-only">Desliza hasta una acción · mantén quieto para mover</span>
            <span className="mouse-only">Elige una acción · mantén presionado para mover</span>
          </motion.p>
        </>
      )}
    </AnimatePresence>
  )
}

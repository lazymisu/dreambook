import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { IconCamera, IconPencil, IconUpload } from './icons'

export type FanAction = 'write' | 'upload' | 'camera'

const ITEMS: { key: FanAction; label: string; icon: ReactNode; angle: number; big?: boolean }[] = [
  { key: 'write', label: 'Escribir', icon: <IconPencil />, angle: 212 },
  { key: 'camera', label: 'Cámara', icon: <IconCamera size={28} />, angle: 270, big: true },
  { key: 'upload', label: 'Subir', icon: <IconUpload />, angle: 328 },
]

/** Abanico de acciones que sale del botón +: escribir, cámara y subir. */
export function AddFan({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (a: FanAction) => void }) {
  const rx = Math.min(128, innerWidth / 2 - 50)
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="veil"
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.18 }}
            onPointerDown={onClose}
          />
          <div key="fan" role="menu" aria-label="Añadir" className="fixed bottom-[calc(22px+env(safe-area-inset-bottom)+70px)] left-1/2 z-[46] size-0">
            {ITEMS.map((it, i) => {
              const a = (it.angle * Math.PI) / 180
              const size = it.big ? 76 : 60
              return (
                <motion.div
                  key={it.key}
                  className="absolute -ml-11 flex w-22 flex-col items-center gap-2"
                  style={{ marginTop: -size / 2 }}
                  initial={{ x: 0, y: 40, scale: 0.3, opacity: 0 }}
                  animate={{ x: rx * Math.cos(a), y: 150 * Math.sin(a), scale: 1, opacity: 1 }}
                  exit={{ x: 0, y: 40, scale: 0.3, opacity: 0, transition: { duration: 0.16, delay: (ITEMS.length - i) * 0.015 } }}
                  transition={{ type: 'spring', duration: 0.38, bounce: 0.28, delay: i * 0.03 }}
                >
                  <button
                    role="menuitem"
                    aria-label={it.label}
                    autoFocus={i === 1}
                    onClick={() => onPick(it.key)}
                    className={`press grid place-items-center rounded-full p-0 ${it.big ? 'border-0 bg-accent text-on-accent shadow-[0_16px_40px_color-mix(in_srgb,var(--accent)_45%,transparent)]' : 'glass text-fg'}`}
                    style={{ width: size, height: size }}
                  >
                    {it.icon}
                  </button>
                  <span className="text-xs font-medium text-white/90">{it.label}</span>
                </motion.div>
              )
            })}
          </div>
        </>
      )}
    </AnimatePresence>
  )
}

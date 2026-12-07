// Piezas comunes de los pasos de la bienvenida.
import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { ease } from '../ItemCard'

/** Ícono grande del paso, con un halo del color de acento detrás. */
export function Art({ children }: { children: ReactNode }) {
  return (
    <div className="relative mb-7 grid size-[76px] place-items-center">
      <div className="glow pointer-events-none absolute -inset-10 opacity-40" aria-hidden />
      <div className="relative grid size-[76px] place-items-center rounded-[24px] bg-accent/15 text-accent ring-1 ring-accent/20">{children}</div>
    </div>
  )
}

export function Title({ children }: { children: ReactNode }) {
  return <h1 className="m-0 text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.035em]">{children}</h1>
}

export function Body({ children }: { children: ReactNode }) {
  return <p className="m-0 mt-3 text-pretty text-[16px] leading-relaxed text-muted">{children}</p>
}

/** Mensaje de estado bajo los botones: listo, esperando o con un problema. */
export function Status({ tone, children }: { tone: 'ok' | 'wait' | 'info' | 'error'; children: ReactNode }) {
  const color = tone === 'ok' ? 'text-[#2f9e6b]' : tone === 'error' ? 'text-[#e5484d]' : 'text-muted'
  return (
    <motion.div
      key={String(children)}
      className={`mt-4 flex items-start gap-2 text-[14px] leading-snug ${color}`}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease }}
      role="status"
    >
      {tone === 'ok' && <span aria-hidden>✓</span>}
      {tone === 'wait' && <span className="mt-[3px] size-3 flex-none animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      <span>{children}</span>
    </motion.div>
  )
}

export const bigButton = 'press flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-0 bg-accent px-5 text-[16px] font-semibold text-on-accent disabled:opacity-50'
/** Acción del paso (pedir un permiso, elegir carpeta): visible, pero sin competir con Continuar. */
export const stepButton = 'press flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-0 bg-fg/[0.08] px-5 text-[16px] font-semibold text-fg ring-1 ring-fg/10 disabled:opacity-60'
export const softButton = 'press flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-0 bg-soft px-5 text-[15px] font-medium text-fg disabled:opacity-50'
export const linkButton = 'press border-0 bg-transparent p-0 text-[15px] font-medium text-accent disabled:opacity-50'

// Piezas comunes de la pantalla de Ajustes: grupos, filas, selector segmentado e interruptor.
import { motion } from 'motion/react'
import { useId, type ReactNode } from 'react'

/** Título de sección grande (en escritorio, el panel derecho). */
export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="m-0 mb-5 text-[26px] font-semibold tracking-[-0.03em]">{children}</h2>
}

/** Grupo de filas en una tarjeta, con un título chico opcional y una nota debajo. */
export function Group({ title, note, children }: { title?: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-6">
      {title && <h3 className="m-0 mb-2 px-1 text-[13px] font-medium text-muted">{title}</h3>}
      <div className="divide-y divide-fg/[0.06] overflow-hidden rounded-2xl bg-soft">{children}</div>
      {note && <p className="m-0 mt-2 px-1 text-[13px] leading-relaxed text-muted">{note}</p>}
    </section>
  )
}

/** Fila: texto a la izquierda (con detalle opcional) y el control a la derecha, o debajo si no cabe. */
export function Row({ label, hint, children, stack = false, htmlFor }: { label: ReactNode; hint?: ReactNode; children?: ReactNode; stack?: boolean; htmlFor?: string }) {
  const Label = htmlFor ? 'label' : 'div'
  return (
    <div className={`flex gap-3 px-4 py-3.5 ${stack ? 'flex-col' : 'min-h-14 items-center justify-between'}`}>
      <Label htmlFor={htmlFor} className="min-w-0 flex-1">
        <div className="text-[15px] font-medium">{label}</div>
        {hint && <div className="mt-0.5 text-[13px] leading-relaxed text-muted">{hint}</div>}
      </Label>
      {children && <div className={stack ? '' : 'flex-none'}>{children}</div>}
    </div>
  )
}

/** Selector de opciones excluyentes; la pastilla se desliza a la elegida. */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  const id = useId()
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-fg/[0.07] p-1">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`press relative flex-1 whitespace-nowrap rounded-full border-0 bg-transparent px-3.5 py-1.5 text-[13px] ${value === o.value ? 'font-semibold text-bg' : 'text-fg'}`}
        >
          {value === o.value && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-full bg-fg" transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }} />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Interruptor tipo iOS. */
export function Toggle({ checked, onChange, id, label }: { checked: boolean; onChange: (v: boolean) => void; id?: string; label?: string }) {
  return (
    <button
      id={id}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-[30px] w-[50px] flex-none rounded-full border-0 p-0 transition-colors duration-200 ${checked ? 'bg-accent' : 'bg-fg/20'}`}
    >
      <motion.span
        className="absolute left-[3px] top-[3px] size-6 rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.25)]"
        animate={{ x: checked ? 20 : 0 }}
        transition={{ type: 'spring', duration: 0.25, bounce: 0.15 }}
      />
    </button>
  )
}

/** Botón chico para acciones dentro de una fila. */
export const rowButton = 'press whitespace-nowrap rounded-full border-0 bg-fg/10 px-3.5 py-1.5 text-[13px] font-medium text-fg disabled:opacity-50'

/** Estado de un permiso como una etiqueta de color. */
export function StatusTag({ state, children }: { state: 'granted' | 'prompt' | 'denied' | 'unknown'; children: ReactNode }) {
  const tone = state === 'granted' ? 'bg-[#2f9e6b]/15 text-[#2f9e6b]' : state === 'denied' ? 'bg-[#e5484d]/15 text-[#e5484d]' : 'bg-fg/10 text-muted'
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${tone}`}>{children}</span>
}

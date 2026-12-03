import { Drawer } from '@base-ui/react/drawer'
import type { ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  aside?: string
  children: ReactNode
}

/** Hoja inferior de vidrio: se cierra deslizando hacia abajo, tocando fuera o con Escape. */
export function Sheet({ open, onClose, title, aside, children }: Props) {
  return (
    <Drawer.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Drawer.VirtualKeyboardProvider>
        <Drawer.Portal>
          <Drawer.Backdrop className="backdrop" />
          <Drawer.Viewport className="sheet-viewport">
            <Drawer.Popup className="sheet glass">
              <div className="mx-auto mb-4 h-[5px] w-10 rounded-full bg-fg/20" aria-hidden />
              <Drawer.Content>
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <Drawer.Title className="m-0 min-w-0 truncate text-[26px] font-semibold tracking-[-0.03em]">{title}</Drawer.Title>
                  {aside && <span className="min-w-0 truncate text-[13px] text-muted">{aside}</span>}
                </div>
                {children}
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.VirtualKeyboardProvider>
    </Drawer.Root>
  )
}

export const sheetRow =
  'press flex min-h-14 w-full items-center gap-3.5 rounded-2xl border-0 bg-soft px-4 text-left text-base font-medium'
export const primaryButton =
  'press h-14 w-full rounded-2xl border-0 bg-accent text-[17px] font-semibold text-on-accent'
export const fieldBox =
  'w-full rounded-[18px] border-0 bg-soft px-4 py-3.5 text-[17px] outline-none ring-1 ring-line transition-shadow focus:ring-2 focus:ring-accent/70'

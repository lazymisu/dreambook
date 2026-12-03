import { Drawer } from '@base-ui/react/drawer'
import type { ReactNode } from 'react'

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

/** Hoja inferior: se cierra deslizando hacia abajo, tocando fuera o con Escape. */
export function Sheet({ open, onClose, title, children }: Props) {
  return (
    <Drawer.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Drawer.VirtualKeyboardProvider>
        <Drawer.Portal>
          <Drawer.Backdrop className="backdrop" />
          <Drawer.Viewport className="sheet-viewport">
            <Drawer.Popup className="sheet">
              <div className="grabber" aria-hidden />
              <Drawer.Content>
                <Drawer.Title className="sheet-title">{title}</Drawer.Title>
                {children}
              </Drawer.Content>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.VirtualKeyboardProvider>
    </Drawer.Root>
  )
}

import { Dialog } from '@base-ui/react/dialog'
import { useRef } from 'react'
import { canCopy, Content, useSource } from './ItemCard'
import type { Item } from './types'

function Actions({ item, onCopy, onDelete }: { item: Item; onCopy: () => void; onDelete: () => void }) {
  const src = useSource(item)
  return (
    <div className="detail-actions">
      {canCopy(item) && <button className="primary" onClick={onCopy}>Copiar</button>}
      {item.blob ? (
        <a className="button" href={src} download={item.name ?? 'dreambook'}>Descargar</a>
      ) : (
        /^https?:/.test(item.text ?? '') && (
          <a className="button" href={item.text} target="_blank" rel="noreferrer">Abrir enlace</a>
        )
      )}
      <button onClick={onDelete}>Borrar</button>
    </div>
  )
}

interface Props {
  item?: Item
  onClose: () => void
  onCopy: (item: Item) => void
  onDelete: (item: Item) => void
  toast: string
}

export function Detail({ item, onClose, onCopy, onDelete, toast }: Props) {
  // Se recuerda el último elemento para que no desaparezca durante la salida.
  const last = useRef(item)
  if (item) last.current = item
  const shown = last.current

  return (
    <Dialog.Root open={!!item} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="backdrop" />
        <Dialog.Popup className="detail">
          <div className="detail-bar">
            <Dialog.Title className="sheet-title">{shown?.name ?? 'Detalle'}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="Cerrar">✕</Dialog.Close>
          </div>
          {shown && (
            <>
              <div className="detail-body">
                <Content key={shown.id} item={shown} full />
              </div>
              <Actions item={shown} onCopy={() => onCopy(shown)} onDelete={() => onDelete(shown)} />
            </>
          )}
          {toast && <div className="toast" role="status">{toast}</div>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { draftFromText } from './detect'
import { IconCamera, IconClipboard, IconUpload } from './icons'
import { hostname, KIND } from './kinds'
import { fieldBox, primaryButton, Sheet, sheetRow } from './Sheet'
import type { Draft } from './types'

function Preview({ draft }: { draft: Draft }) {
  const lead =
    draft.kind === 'color' ? (
      <span className="size-[34px] flex-none rounded-[10px] ring-1 ring-line" style={{ background: draft.text }} />
    ) : (
      <span className="grid size-[34px] flex-none place-items-center rounded-[10px] bg-soft font-mono text-[11px] text-muted">
        {draft.kind === 'code' ? '</>' : draft.kind === 'link' ? '↗' : 'Aa'}
      </span>
    )
  const detail =
    draft.kind === 'link' || draft.kind === 'image' || draft.kind === 'video' || draft.kind === 'audio'
      ? hostname(draft.text)
      : draft.kind === 'code'
        ? 'Se mantiene la sangría'
        : draft.kind === 'color'
          ? 'Se verá el color, no el texto'
          : 'Texto libre'
  return (
    <div className="mt-2.5 flex items-center gap-2.5">
      {lead}
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">Se guardará como {KIND[draft.kind].one.toLowerCase()}</div>
        <div className="truncate text-xs text-muted">{detail}</div>
      </div>
      <span className="flex-none rounded-full bg-accent/15 px-2.5 py-1.5 font-mono text-[10px] tracking-[0.08em] text-accent">
        {KIND[draft.kind].one.toUpperCase()}
      </span>
    </div>
  )
}

interface Props {
  open: boolean
  onClose: () => void
  boardName: string
  onSave: (draft: Draft) => void
  onPaste: () => void
  onUpload: () => void
  onCamera: () => void
}

export function AddSheet({ open, onClose, boardName, onSave, onPaste, onUpload, onCamera }: Props) {
  const [note, setNote] = useState('')
  const draft = draftFromText(note)
  const mono = draft?.kind === 'color' || draft?.kind === 'code'
  return (
    <Sheet open={open} onClose={onClose} title="Añadir" aside={`a ${boardName}`}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft) return
          onSave(draft)
          setNote('')
        }}
      >
        <label htmlFor="idea" className="mb-2 block text-[13px] text-muted">Escribe o pega cualquier cosa</label>
        <div className={`${fieldBox} focus-within:ring-2 focus-within:ring-accent/70`}>
          <textarea
            id="idea"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Una idea, #C9B8FF, https://…"
            className={`block w-full resize-none border-0 bg-transparent p-0 outline-none placeholder:text-muted/70 ${mono ? 'font-mono' : ''}`}
            style={{ fontSize: mono ? 18 : 17 }}
          />
          <AnimatePresence mode="popLayout" initial={false}>
            {draft && (
              <motion.div
                key={draft.kind}
                initial={{ opacity: 0, filter: 'blur(6px)', y: 4 }}
                animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                exit={{ opacity: 0, filter: 'blur(6px)', transition: { duration: 0.12 } }}
                transition={{ duration: 0.15, ease: [0.23, 1, 0.32, 1] }}
              >
                <Preview draft={draft} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <button type="submit" disabled={!draft} className={`${primaryButton} mt-3`}>Guardar</button>
      </form>
      <div className="mt-5 flex flex-col gap-2">
        <button className={sheetRow} onClick={onPaste}>
          <span className="text-accent"><IconClipboard /></span>Pegar del portapapeles
        </button>
        <button className={sheetRow} onClick={onUpload}>
          <span className="text-accent"><IconUpload /></span>Subir desde galería o archivos
        </button>
        <button className={`${sheetRow} touch-only`} onClick={onCamera}>
          <span className="text-accent"><IconCamera /></span>Tomar foto
        </button>
      </div>
    </Sheet>
  )
}

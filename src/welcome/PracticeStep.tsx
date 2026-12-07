// Práctica: pegar algo y ver cómo lo entiende Dreambook, sin guardarlo todavía.
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useState } from 'react'
import { draftsFromClipboard, draftsFromTransfer } from '../capture'
import { t } from '../i18n'
import { IconClipboard, IconFile, IconLink } from '../icons'
import { Code, ease } from '../ItemCard'
import { hostname, kindName } from '../kinds'
import { isMac } from '../platform'
import type { Draft } from '../types'
import { Art, Body, Status, Title } from './ui'

const touch = () => matchMedia('(pointer: coarse)').matches

/** Vista previa de lo pegado, con el mismo aspecto que una tarjeta. */
function Preview({ draft }: { draft: Draft }) {
  const url = useMemo(() => (draft.blob ? URL.createObjectURL(draft.blob) : undefined), [draft])
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])
  const box = 'overflow-hidden rounded-[20px] bg-card shadow-[0_0_0_1px_var(--line),0_18px_40px_rgb(0_0_0/0.25)]'
  // Solo se dibuja lo pegado como archivo. Una imagen o video pegado como URL no se carga en la práctica
  // (sería una petición a un sitio ajeno desde el portapapeles): se muestra como enlace con su sitio.
  if (draft.kind === 'image' && url) return <img src={url} alt="" className={`${box} block max-h-[200px] max-w-full object-contain`} />
  if (draft.kind === 'video' && url) return <video src={url} muted autoPlay loop playsInline className={`${box} block max-h-[200px] max-w-full`} />
  if (draft.kind === 'color') return <div className={`${box} grid h-[120px] w-[200px] place-items-end p-3 font-mono text-sm`} style={{ background: draft.text }}><span className="rounded-full bg-black/40 px-2 py-0.5 text-white">{draft.text}</span></div>
  if (draft.kind === 'code') return <div className={`${box} max-h-[200px] w-full max-w-[320px] p-4 text-left text-[12px]`}><Code code={draft.text} className="font-mono leading-relaxed" /></div>
  if (draft.kind === 'link' || ((draft.kind === 'image' || draft.kind === 'video') && draft.text))
    return (
      <div className={`${box} flex w-full max-w-[320px] items-center gap-3 p-4 text-left`}>
        <IconLink size={18} />
        <span className="truncate text-[15px] font-medium">{hostname(draft.text)}</span>
      </div>
    )
  if (draft.kind === 'text') return <div className={`${box} line-clamp-5 w-full max-w-[320px] p-4 text-left text-[15px] leading-snug`}>{draft.text}</div>
  return (
    <div className={`${box} flex w-full max-w-[320px] items-center gap-3 p-4 text-left`}>
      <IconFile size={18} />
      <span className="truncate text-[15px] font-medium">{draft.name ?? kindName(draft.kind)}</span>
    </div>
  )
}

export function PracticeStep() {
  const [draft, setDraft] = useState<Draft | null>()
  const [n, setN] = useState(0)
  const keys = isMac() ? '⌘V' : 'Ctrl+V'

  const show = (drafts: Draft[]) => {
    setDraft(drafts[0] ?? null)
    setN((x) => x + 1)
    navigator.vibrate?.(8)
  }

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (!e.clipboardData) return
      e.preventDefault()
      show(draftsFromTransfer(e.clipboardData))
    }
    addEventListener('paste', onPaste)
    return () => removeEventListener('paste', onPaste)
  }, [])

  return (
    <>
      <Art>
        <IconClipboard size={32} />
      </Art>
      <Title>{t('welcome.practice.title')}</Title>
      <Body>{t('welcome.practice.body')}</Body>
      <button
        className="press relative mt-7 grid min-h-[200px] w-full place-items-center overflow-hidden rounded-3xl border-2 border-dashed border-fg/15 bg-soft/50 p-5"
        // En escritorio basta ⌘V; tocar la zona usa el portapapeles (pide permiso en algunos navegadores).
        onClick={() => void draftsFromClipboard().then(show, () => show([]))}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {draft ? (
            <motion.div
              key={n}
              className="flex flex-col items-center gap-3"
              initial={{ opacity: 0, y: -24, scale: 0.92 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.15 } }}
              transition={{ type: 'spring', duration: 0.4, bounce: 0.25 }}
            >
              <Preview draft={draft} />
              <span className="tag bg-accent text-on-accent">{kindName(draft.kind)}</span>
            </motion.div>
          ) : (
            <motion.div key="empty" className="flex flex-col items-center gap-2 text-muted" exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.2, ease }}>
              <IconClipboard size={26} />
              <span className="text-[15px] font-medium">{touch() ? t('welcome.practice.zoneTouch') : t('welcome.practice.zone', { keys })}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </button>
      {draft === null && <Status tone="error">{t('welcome.practice.nothing')}</Status>}
      {draft && <Status tone="ok">{t('welcome.practice.again')}</Status>}
      {!touch() && (
        <p className="m-0 mt-5 text-[13px] text-muted">
          {t('welcome.practice.tips')}: {t('welcome.practice.tipDrop')} · {t('welcome.practice.tipAdd', { keys: isMac() ? '⌘K' : 'Ctrl+K' })} · {t('welcome.practice.tipHold')}
        </p>
      )}
    </>
  )
}

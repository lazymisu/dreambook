import { AnimatePresence, motion } from 'motion/react'
import { t } from './i18n'
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { draftFromText } from './detect'
import { IconCamera, IconClipboard, IconLink, IconUpload } from './icons'
import { ease } from './ItemCard'
import { hostname, kindName } from './kinds'
import { fetchPreview } from './linkPreview'
import type { Draft, LinkPreview } from './types'

export interface SpotlightHandle {
  /** Debe llamarse dentro del mismo toque para que iOS abra el teclado. */
  focus: () => void
}

interface Props {
  open: boolean
  boardName: string
  onClose: () => void
  onSave: (draft: Draft) => void
  onPaste: () => void
  onCamera: () => void
  onUpload: () => void
}

const Spark = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
    <path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5 9 9M15 15l2.5 2.5M6.5 17.5 9 15M15 9l2.5-2.5" />
  </svg>
)
const Enter = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 5v6a3 3 0 0 1-3 3H5" />
    <path d="m9 10-4 4 4 4" />
  </svg>
)
export const Kbd = ({ children }: { children: React.ReactNode }) => (
  <span className="rounded-md bg-fg/10 px-1.5 py-0.5 font-mono text-[11px] text-fg/70">{children}</span>
)

/** Distancia del teclado al borde inferior (iOS no achica la ventana al abrirlo). */
export function useKeyboardInset() {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const update = () => setInset(Math.max(0, innerHeight - vv.height - vv.offsetTop))
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [])
  return inset
}

export const isDesktop = () => matchMedia('(pointer: fine) and (min-width: 768px)').matches

function Lead({ draft }: { draft?: Draft }) {
  if (draft?.kind === 'color') return <span className="size-[26px] flex-none rounded-lg ring-1 ring-fg/15" style={{ background: draft.text }} />
  const icon =
    draft?.kind === 'link' ? <IconLink size={18} /> : draft?.kind === 'code' ? <span className="font-mono text-[13px] font-semibold">{'</>'}</span> : <Spark />
  return <span className={`grid w-[26px] flex-none place-items-center ${draft ? 'text-accent' : 'text-muted'}`}>{icon}</span>
}

export const Spotlight = forwardRef<SpotlightHandle, Props>(function Spotlight({ open, boardName, onClose, onSave, onPaste, onCamera, onUpload }, ref) {
  const [text, setText] = useState('')
  const [picked, setPicked] = useState(0)
  const [preview, setPreview] = useState<{ url: string; data: LinkPreview | null }>()
  const input = useRef<HTMLTextAreaElement>(null)
  const inset = useKeyboardInset()
  const [desktop, setDesktop] = useState(isDesktop)

  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus({ preventScroll: true }) }), [])
  useEffect(() => {
    if (!open) return
    setDesktop(isDesktop())
    input.current?.focus({ preventScroll: true })
  }, [open])

  const detected = draftFromText(text)
  // Opciones como en Spotlight: lo detectado y una alternativa por si la detección no es lo que querías.
  const options = useMemo<Draft[]>(() => {
    if (!detected) return []
    const raw = text.trim()
    if (detected.kind === 'text') return raw.includes('\n') ? [detected, { kind: 'code', text: text.replace(/^\s*\n/, '').trimEnd() }] : [detected]
    return [detected, { kind: 'text', text: raw }]
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPicked(0), [detected?.kind])

  // Vista previa del enlace mientras escribes.
  const url = detected?.kind === 'link' ? detected.text! : undefined
  useEffect(() => {
    if (!url || preview?.url === url || !navigator.onLine) return
    const t = window.setTimeout(() => {
      fetchPreview(url).then((data) => setPreview({ url, data }), () => {})
    }, 350)
    return () => window.clearTimeout(t)
  }, [url, preview?.url])
  const linkPreview = url && preview?.url === url ? preview.data : undefined

  const close = () => {
    input.current?.blur()
    onClose()
  }
  const save = (i = picked) => {
    const d = options[i]
    if (!d) return
    onSave(d.kind === 'link' && linkPreview !== undefined ? { ...d, preview: linkPreview } : d)
    setText('')
    if (input.current) input.current.style.height = ''
    close()
  }
  const run = (fn: () => void) => {
    close()
    fn()
  }

  const has = text.trim().length > 0
  const orb = 'press glass grid size-[50px] flex-none place-items-center rounded-full p-0 text-fg'
  const position = desktop
    ? { top: '16vh', left: '50%', width: 'min(760px, calc(100vw - 48px))', x: '-50%' }
    : { bottom: inset ? inset + 10 : 'calc(22px + env(safe-area-inset-bottom))', left: 12, right: 12 }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            key="veil"
            className="fixed inset-0 z-40 bg-black/40 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            transition={{ duration: 0.18 }}
            onPointerDown={close}
          />
        )}
      </AnimatePresence>

      <motion.div
        role={open ? 'dialog' : undefined}
        aria-modal={open || undefined}
        aria-label={open ? t('common.add') : undefined}
        aria-hidden={!open}
        className={`fixed z-50 flex ${desktop ? 'flex-col' : 'flex-col-reverse'} gap-2.5 ${open ? '' : 'pointer-events-none'}`}
        style={position}
        initial={false}
        animate={{ opacity: open ? 1 : 0, y: open ? 0 : desktop ? -12 : 24, scale: open ? 1 : 0.97 }}
        transition={{ type: 'spring', duration: 0.32, bounce: 0.12 }}
      >
        {/* Cápsula */}
        <div className="flex items-end gap-2">
          {/* Misma altura que los botones de al lado (50 px en el celular, 60 en escritorio). Sin animación de
              layout: escalaba el texto al cambiar de ancho. */}
          <div className={`glass flex min-w-0 flex-1 items-center gap-2.5 ${desktop ? 'min-h-[60px] rounded-[30px] py-[10px] pl-4 pr-[10px]' : 'min-h-[50px] rounded-[25px] py-[5px] pl-3.5 pr-[5px]'}`}>
            <Lead draft={detected ?? undefined} />
            <label htmlFor="spotlight" className="sr-only">{t('spotlight.label')}</label>
            <textarea
              ref={input}
              id="spotlight"
              rows={1}
              tabIndex={open ? 0 : -1}
              value={text}
              placeholder={t('spotlight.placeholder')}
              enterKeyHint="done"
              autoComplete="off"
              onChange={(e) => {
                setText(e.target.value)
                // Crece con el contenido donde field-sizing no existe (Safari).
                const el = e.target
                el.style.height = 'auto'
                el.style.height = `${Math.min(el.scrollHeight, 112)}px`
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') close()
                else if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  save()
                } else if ((e.key === 'Tab' || e.key === 'ArrowDown' || e.key === 'ArrowUp') && options.length > 1) {
                  e.preventDefault()
                  setPicked((p) => (p + (e.key === 'ArrowUp' ? -1 : 1) + options.length) % options.length)
                }
              }}
              className={`max-h-28 min-h-10 min-w-0 flex-1 resize-none border-0 bg-transparent py-2 leading-6 outline-none [field-sizing:content] placeholder:text-muted ${
                detected?.kind === 'color' || detected?.kind === 'code' ? 'font-mono' : ''
              }`}
              style={{ fontSize: desktop ? 20 : 17 }}
            />
            {desktop && !has && (
              <span className="flex flex-none gap-1 pr-2">
                <Kbd>⌘</Kbd>
                <Kbd>K</Kbd>
              </span>
            )}
            <AnimatePresence initial={false}>
              {has && (
                <motion.button
                  key="save"
                  aria-label={t('common.save')}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6, transition: { duration: 0.1 } }}
                  transition={{ type: 'spring', duration: 0.28, bounce: 0.3 }}
                  className="press grid size-10 flex-none place-items-center rounded-full border-0 bg-fg p-0 text-bg"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => save()}
                >
                  <Enter />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
          {/* En escritorio los botones se quedan al escribir (nada cambia de tamaño); en el celular se pliegan
              animando su ancho, así la cápsula crece sin deformar el texto. */}
          <AnimatePresence initial={false}>
            {(desktop || !has) &&
              [
                { key: 'paste', label: t('common.paste'), icon: <IconClipboard size={20} />, fn: onPaste },
                { key: 'camera', label: t('common.camera'), icon: <IconCamera size={21} />, fn: onCamera },
                { key: 'upload', label: t('common.upload'), icon: <IconUpload size={20} />, fn: onUpload },
              ].map((b, i) => (
                <motion.button
                  key={b.key}
                  aria-label={b.label}
                  title={b.label}
                  tabIndex={open ? 0 : -1}
                  className={`${orb} ${desktop ? 'size-[60px]' : ''}`}
                  initial={{ opacity: 0, scale: 0.5, width: 0, marginLeft: -8 }}
                  animate={{ opacity: 1, scale: 1, width: desktop ? 60 : 50, marginLeft: 0 }}
                  exit={{ opacity: 0, scale: 0.5, width: 0, marginLeft: -8, transition: { duration: 0.18, ease } }}
                  transition={{ type: 'spring', duration: 0.32, bounce: 0.25, delay: open ? i * 0.03 : 0 }}
                  onClick={() => run(b.fn)}
                >
                  {b.icon}
                </motion.button>
              ))}
          </AnimatePresence>
        </div>

        {/* Resultados */}
        <AnimatePresence initial={false}>
          {has && options.length > 0 && (
            <motion.div
              key="results"
              role="listbox"
              aria-label={t('spotlight.howToSave')}
              initial={{ opacity: 0, y: desktop ? -8 : 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: 0.2, ease }}
              className="glass rounded-3xl p-2"
            >
              {options.map((d, i) => {
                const on = i === picked
                const isLink = d.kind === 'link'
                return (
                  <button
                    key={d.kind}
                    role="option"
                    aria-selected={on}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => save(i)}
                    className={`block w-full overflow-hidden rounded-2xl border-0 p-0 text-left transition-colors duration-150 ${on ? 'bg-accent/15' : 'bg-transparent'}`}
                  >
                    {isLink && linkPreview?.image && (
                      <img src={linkPreview.image} alt="" referrerPolicy="no-referrer" className="block max-h-32 w-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                    )}
                    <div className="flex items-center gap-3 p-2.5">
                      {d.kind === 'color' ? (
                        <span className="size-11 flex-none rounded-xl" style={{ background: d.text }} />
                      ) : (
                        !(isLink && linkPreview?.image) && (
                          <span className="grid size-11 flex-none place-items-center rounded-xl bg-fg/[0.07] text-fg/70">
                            {isLink ? <IconLink size={18} /> : d.kind === 'code' ? <span className="font-mono text-[13px]">{'</>'}</span> : <Spark />}
                          </span>
                        )
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-semibold">
                          {isLink ? (linkPreview?.title ?? hostname(d.text)) : i === 0 ? t('spotlight.saveKind', { kind: kindName(d.kind).toLowerCase() }) : t('spotlight.saveAs', { kind: kindName(d.kind).toLowerCase() })}
                        </div>
                        <div className="truncate text-xs text-muted">
                          {isLink ? `${linkPreview?.site ?? hostname(d.text)} · ${t('spotlight.inBoard', { board: boardName })}` : d.kind === 'color' ? `${d.text} · ${t('spotlight.inBoard', { board: boardName })}` : t('spotlight.inBoard', { board: boardName })}
                        </div>
                      </div>
                      {on && desktop && <Kbd>↵</Kbd>}
                      {!on && desktop && options.length > 1 && <Kbd>⇥</Kbd>}
                    </div>
                  </button>
                )
              })}
            </motion.div>
          )}
        </AnimatePresence>
        {desktop && open && (
          <div className="flex justify-center gap-4 text-xs text-muted" style={{ marginRight: 3 * 68 }}>
            <span><Kbd>↵</Kbd> {t('spotlight.hintSave')}</span>
            {options.length > 1 && <span><Kbd>⇥</Kbd> {t('spotlight.hintSwitch')}</span>}
            <span><Kbd>esc</Kbd> {t('spotlight.hintClose')}</span>
          </div>
        )}
      </motion.div>
    </>
  )
})

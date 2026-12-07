// Cámara en vivo para el escritorio (webcam). En el celular se usa la cámara del sistema con <input capture>,
// pero en escritorio ese atributo solo abre el selector de archivos.
import { AnimatePresence, motion } from 'motion/react'
import { t } from './i18n'
import { useEffect, useRef, useState } from 'react'
import { IconClose } from './icons'
import { ease } from './ItemCard'

interface Props {
  open: boolean
  onClose: () => void
  onCapture: (photo: Blob) => void
}

/** Hay cámara en vivo solo donde el selector de archivos no la abre: escritorio con getUserMedia. */
export const canUseWebcam = () => !!navigator.mediaDevices?.getUserMedia && matchMedia('(pointer: fine)').matches

export function Camera({ open, onClose, onCapture }: Props) {
  const video = useRef<HTMLVideoElement>(null)
  const [stream, setStream] = useState<MediaStream>()
  const [error, setError] = useState<string>()
  const [flash, setFlash] = useState(0)

  useEffect(() => {
    if (!open) return
    let live: MediaStream | undefined
    let cancelled = false
    setError(undefined)
    navigator.mediaDevices
      .getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop())
        live = s
        setStream(s)
      })
      .catch((e: DOMException) => {
        if (cancelled) return
        setError(e?.name === 'NotAllowedError' ? t('camera.denied') : e?.name === 'NotFoundError' ? t('camera.notFound') : t('camera.failed'))
      })
    return () => {
      cancelled = true
      live?.getTracks().forEach((t) => t.stop())
      setStream(undefined)
    }
  }, [open])

  useEffect(() => {
    if (video.current && stream) video.current.srcObject = stream
  }, [stream])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if ((e.key === ' ' || e.key === 'Enter') && stream) {
        e.preventDefault()
        shoot()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  const shoot = () => {
    const v = video.current
    if (!v || !v.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = v.videoWidth
    canvas.height = v.videoHeight
    canvas.getContext('2d')!.drawImage(v, 0, 0)
    setFlash((f) => f + 1)
    navigator.vibrate?.(10)
    canvas.toBlob((blob) => blob && onCapture(blob), 'image/jpeg', 0.92)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="camera"
          role="dialog"
          aria-modal
          aria-label={t('camera.label')}
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-6 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          transition={{ duration: 0.18 }}
          onPointerDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            className="glass relative flex w-[min(820px,100%)] flex-col items-center gap-4 rounded-[32px] p-3"
            initial={{ scale: 0.96, y: 10 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.97, opacity: 0 }}
            transition={{ duration: 0.28, ease }}
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-[24px] bg-black">
              {/* Espejada como un espejo; la foto se guarda tal como la ve la cámara. */}
              <video ref={video} autoPlay playsInline muted className="size-full -scale-x-100 object-cover" />
              {!stream && (
                <p className="absolute inset-0 m-0 grid place-items-center px-6 text-center text-[15px] text-white/70">{error ?? t('camera.opening')}</p>
              )}
              <AnimatePresence>
                {flash > 0 && (
                  <motion.div key={flash} className="pointer-events-none absolute inset-0 bg-white" initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.35, ease }} />
                )}
              </AnimatePresence>
            </div>
            <div className="relative flex w-full items-center justify-center pb-1">
              <button
                aria-label={t('camera.shoot')}
                title={t('camera.shootHint')}
                disabled={!stream}
                onClick={shoot}
                className="press grid size-[64px] place-items-center rounded-full border-0 bg-transparent p-0 ring-[3px] ring-fg/80 disabled:opacity-40"
              >
                <span className="size-[52px] rounded-full bg-fg" />
              </button>
              <button aria-label={t('common.close')} onClick={onClose} className="press glass absolute right-1 grid size-11 place-items-center rounded-full p-0 text-fg">
                <IconClose size={18} />
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

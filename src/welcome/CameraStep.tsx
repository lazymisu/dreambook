// Cámara (opcional). Al permitirla se ve un momento la imagen en vivo dentro de un círculo y se apaga.
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { t } from '../i18n'
import { IconCamera } from '../icons'
import { ease } from '../ItemCard'
import { cameraState, openPrivacySettings, requestCamera, type PermState } from '../permissions'
import { Art, stepButton, Body, softButton, Status, Title } from './ui'

export function CameraStep() {
  const [state, setState] = useState<PermState | 'waiting'>()
  const [stream, setStream] = useState<MediaStream>()
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    void cameraState().then(setState)
  }, [])

  useEffect(() => {
    if (!stream) return
    if (video.current) video.current.srcObject = stream
    const stop = window.setTimeout(() => setStream(undefined), 2200)
    return () => {
      window.clearTimeout(stop)
      stream.getTracks().forEach((track) => track.stop())
    }
  }, [stream])

  const allow = async () => {
    setState('waiting')
    const result = await requestCamera(true)
    setState(result.state === 'unknown' && !(await navigator.mediaDevices.enumerateDevices().catch(() => [])).some((d) => d.kind === 'videoinput') ? 'unknown' : result.state)
    if (result.stream) setStream(result.stream)
  }

  return (
    <>
      <div className="relative">
        <Art>
          <IconCamera size={32} />
        </Art>
        <AnimatePresence>
          {stream && (
            <motion.div
              className="absolute left-1/2 top-0 size-[76px] -translate-x-1/2 overflow-hidden rounded-full ring-2 ring-accent"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1.5, opacity: 1 }}
              exit={{ scale: 0.6, opacity: 0 }}
              transition={{ duration: 0.35, ease }}
            >
              <video ref={video} autoPlay playsInline muted className="size-full -scale-x-100 object-cover" />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <Title>{t('welcome.camera.title')}</Title>
      <Body>{t('welcome.camera.body')}</Body>
      <div className="mt-7 flex w-full flex-col gap-2">
        {state === 'denied' ? (
          <button className={softButton} onClick={() => void openPrivacySettings('camera')}>{t('settings.permission.openSystem')}</button>
        ) : state !== 'granted' ? (
          <button className={stepButton} disabled={state === 'waiting'} onClick={() => void allow()}>
            {state === 'waiting' ? t('welcome.camera.waiting') : t('welcome.camera.allow')}
          </button>
        ) : null}
      </div>
      {state === 'granted' && <Status tone="ok">{t('welcome.camera.allowed')}</Status>}
      {state === 'denied' && (
        <Status tone="error">
          <b className="font-semibold">{t('welcome.camera.denied')}.</b> {t('welcome.camera.deniedBody')}
        </Status>
      )}
    </>
  )
}

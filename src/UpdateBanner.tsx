// Aviso discreto cuando hay una versión nueva del escritorio. Nunca instala solo: espera el clic.
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { t } from './i18n'
import { installUpdate, useUpdate } from './updater'

export function UpdateBanner() {
  const update = useUpdate()
  // "Más tarde" lo oculta hasta el próximo arranque.
  const [dismissed, setDismissed] = useState<string>()
  const version = 'version' in update ? update.version : undefined
  const show = !!version && dismissed !== version

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+10px)] z-[75] flex justify-center px-4">
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, transition: { duration: 0.15 } }}
            transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }}
            className="glass pointer-events-auto relative flex max-w-full items-center gap-3 overflow-hidden rounded-full py-1.5 pl-4 pr-1.5 text-sm"
          >
            {update.status === 'downloading' && (
              <motion.span
                aria-hidden
                className="absolute inset-y-0 left-0 bg-accent/15"
                initial={{ width: 0 }}
                animate={{ width: `${Math.round((update.progress ?? 0) * 100)}%` }}
                transition={{ duration: 0.2 }}
              />
            )}
            <span className="relative truncate py-1">
              {update.status === 'available'
                ? t('update.available', { version })
                : update.status === 'downloading'
                  ? t('update.downloading', { version })
                  : t('update.restarting')}
            </span>
            {update.status === 'available' && (
              <>
                <button className="press relative flex-none rounded-full border-0 bg-transparent px-2 py-1.5 text-[13px] text-muted hover:text-fg" onClick={() => setDismissed(version)}>
                  {t('update.later')}
                </button>
                <button className="press relative flex-none rounded-full border-0 bg-accent px-3.5 py-1.5 text-[13px] font-medium text-on-accent" onClick={() => void installUpdate()}>
                  {t('update.install')}
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

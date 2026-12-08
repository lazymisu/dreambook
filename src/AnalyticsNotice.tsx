// Aviso único de funciones remotas para quien ya usaba Dreambook antes de que existieran. Hasta que se muestra
// no se envía nada; quien llega nuevo lo lee en la bienvenida.
import { AnimatePresence, motion } from 'motion/react'
import { analyticsConfigured } from './analytics'
import { t } from './i18n'
import { openSettings } from './nav'
import { updateSettings, useSettings } from './settings'

export function AnalyticsNotice({ ready }: { ready: boolean }) {
  const s = useSettings()
  const show = ready && analyticsConfigured() && s.analytics && !s.analyticsNoticeAt
  const seen = () => updateSettings({ analyticsNoticeAt: Date.now() })

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(104px+env(safe-area-inset-bottom))] z-[45] flex justify-center px-4">
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
            transition={{ type: 'spring', duration: 0.3, bounce: 0.15, delay: 1 }}
            className="glass pointer-events-auto flex max-w-[520px] flex-wrap items-center justify-end gap-x-3 gap-y-1 rounded-3xl py-2 pl-4 pr-2 text-sm"
          >
            <span className="min-w-0 flex-[1_1_240px] py-1 leading-snug">{t('analyticsNotice.text')}</span>
            <span className="flex flex-none gap-1">
              <button
                className="press rounded-full border-0 bg-transparent px-2.5 py-1.5 text-[13px] text-muted hover:text-fg"
                onClick={() => {
                  seen()
                  openSettings('general')
                }}
              >
                {t('analyticsNotice.settings')}
              </button>
              <button className="press rounded-full border-0 bg-accent px-3.5 py-1.5 text-[13px] font-medium text-on-accent" onClick={seen}>
                {t('analyticsNotice.ok')}
              </button>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

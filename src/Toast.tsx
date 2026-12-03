import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useRef, useState } from 'react'

export interface ToastData {
  id: number
  text: string
  swatch?: string
  action?: { label: string; run: () => void }
}

export function useToast() {
  const [toast, setToast] = useState<ToastData>()
  const timer = useRef<number>(undefined)
  const show = useCallback((t: Omit<ToastData, 'id'>) => {
    window.clearTimeout(timer.current)
    const data = { ...t, id: Date.now() + Math.random() }
    setToast(data)
    timer.current = window.setTimeout(() => setToast((cur) => (cur?.id === data.id ? undefined : cur)), t.action ? 5000 : 2600)
  }, [])
  const hide = useCallback(() => setToast(undefined), [])
  return { toast, show, hide }
}

export function Toast({ toast, onHide, top = false }: { toast?: ToastData; onHide: () => void; top?: boolean }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-4 ${
        top ? 'top-[calc(max(14px,env(safe-area-inset-top))+60px)]' : 'bottom-[calc(108px+env(safe-area-inset-bottom))]'
      }`}
    >
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: top ? -14 : 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }}
            className={`glass pointer-events-auto flex max-w-full items-center gap-3 rounded-full py-2 text-sm ${toast.action ? 'pl-4 pr-2' : 'px-4'}`}
          >
            {toast.swatch && <span className="size-[18px] flex-none rounded-md ring-1 ring-line" style={{ background: toast.swatch }} />}
            <span className="truncate py-1">{toast.text}</span>
            {toast.action && (
              <button
                className="press flex-none rounded-full bg-soft px-3 py-1.5 text-[13px] font-medium"
                onClick={() => {
                  toast.action!.run()
                  onHide()
                }}
              >
                {toast.action.label}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useEffect, useState } from 'react'
import { BoardView } from './BoardView'
import { Home } from './Home'
import { isMac, isTauri } from './platform'

// El hash es #tablero o #tablero/elemento, así "atrás" cierra el detalle.
const routeFromHash = () => location.hash.slice(1)

export function App() {
  const [route, setRoute] = useState(routeFromHash)
  const [boardId, itemId] = route.split('/')

  useEffect(() => {
    const onHash = () => setRoute(routeFromHash())
    // Evita que soltar un archivo fuera del tablero saque al usuario de la app.
    const block = (e: DragEvent) => e.preventDefault()
    addEventListener('hashchange', onHash)
    addEventListener('dragover', block)
    addEventListener('drop', block)
    return () => {
      removeEventListener('hashchange', onHash)
      removeEventListener('dragover', block)
      removeEventListener('drop', block)
    }
  }, [])

  useEffect(() => {
    if (!itemId) scrollTo(0, 0)
  }, [boardId]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MotionConfig reducedMotion="user">
      {/* macOS: franja invisible para mover la ventana desde la barra de título integrada. */}
      {isTauri() && isMac() && <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-[100] h-[var(--safe-top)]" />}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={boardId || 'home'}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.08 } }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
          {boardId ? <BoardView boardId={boardId} itemId={itemId} /> : <Home />}
        </motion.div>
      </AnimatePresence>
    </MotionConfig>
  )
}

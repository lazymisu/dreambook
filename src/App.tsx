import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { BoardView } from './BoardView'
import { Home } from './Home'
import { isMac, isTauri } from './platform'

// Solo en escritorio: el lanzador y los plugins de Tauri no pesan en la web.
const Vaults = lazy(() => import('./Vaults').then((m) => ({ default: m.Vaults })))
const desktop = isTauri()

// El hash es #tablero o #tablero/elemento, así "atrás" cierra el detalle.
const routeFromHash = () => location.hash.slice(1)

export function App() {
  const [route, setRoute] = useState(routeFromHash)
  const [boardId, itemId] = route.split('/')
  // Escritorio: ruta del vault abierto; `null` = lanzador; `undefined` = abriendo el último. En la web siempre ''.
  const [vault, setVault] = useState<string | null | undefined>(desktop ? undefined : '')

  useEffect(() => {
    if (!desktop) return
    void import('./vaultManager').then(async (v) => {
      const last = await v.lastVault().catch(() => undefined)
      if (last) return v.openVault(last).then(() => setVault(last), () => setVault(null))
      // Primer uso (ningún vault conocido): se crea uno en Documentos sin preguntar.
      const known = await v.recentVaults().catch(() => [])
      if (known.length) return setVault(null)
      await v.openDefaultVault().then(setVault, () => setVault(null))
    })
  }, [])

  const leaveVault = async () => {
    await (await import('./vaultManager')).clearLastVault()
    location.hash = ''
    setVault(null)
  }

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
      {desktop && isMac() && <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-[100] h-[var(--safe-top)]" />}
      {vault === null && (
        <Suspense>
          <Vaults
            onOpen={(path) => {
              location.hash = ''
              setVault(path)
            }}
          />
        </Suspense>
      )}
      <AnimatePresence mode="wait" initial={false}>
        {typeof vault === 'string' && (
          <motion.div
            // Con otro vault las vistas se montan de nuevo (se suscriben al store nuevo).
            key={`${vault}|${boardId || 'home'}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
          >
            {boardId ? <BoardView boardId={boardId} itemId={itemId} /> : <Home vault={vault || undefined} onLeaveVault={leaveVault} />}
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}

import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { BoardView } from './BoardView'
import { Home } from './Home'
import { currentLang, setLanguage } from './i18n'
import { isMac, isTauri } from './platform'
import { applyAppearance, resolvedTheme, useSettings } from './settings'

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
  const settings = useSettings()
  const [lang, setLang] = useState(currentLang)

  // Idioma: los textos se leen al renderizar, así que al cambiarlo las vistas se montan de nuevo (key).
  useEffect(() => {
    const apply = () => void setLanguage(settings.language).then(() => setLang(currentLang()))
    apply()
    if (settings.language !== 'system') return
    addEventListener('languagechange', apply)
    return () => removeEventListener('languagechange', apply)
  }, [settings.language])

  // Tema y acento: al cambiar el ajuste y, con "sistema", cuando cambia el del sistema.
  useEffect(() => {
    applyAppearance(settings)
    // En Tauri la ventana también cambia (semáforos y fondo); null = seguir al sistema.
    if (desktop)
      void import('@tauri-apps/api/window').then(({ getCurrentWindow }) =>
        getCurrentWindow().setTheme(settings.theme === 'system' ? null : resolvedTheme(settings.theme)).catch(() => {}),
      )
    if (settings.theme !== 'system') return
    const media = matchMedia('(prefers-color-scheme: light)')
    const onChange = () => applyAppearance(settings)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [settings])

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
    <MotionConfig reducedMotion={settings.reduceMotion === 'always' ? 'always' : 'user'}>
      {/* macOS: franja invisible para mover la ventana desde la barra de título integrada. */}
      {desktop && isMac() && <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-[100] h-[var(--safe-top)]" />}
      {vault === null && (
        <Suspense>
          <Vaults
            key={lang}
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
            key={`${lang}|${vault}|${boardId || 'home'}`}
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

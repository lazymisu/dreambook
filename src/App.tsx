import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { analyticsActive, initAnalytics, track } from './analytics'
import { AnalyticsNotice } from './AnalyticsNotice'
import { BoardView } from './BoardView'
import { finishWelcome, Welcome, welcomePending } from './Welcome'
import { Home } from './Home'
import { currentLang, setLanguage, t } from './i18n'
import macIcon from './assets/icon-mac.png'
import { REPO } from './diagnostics'
import { closeSettings, isSettingsRoute, openSettings } from './nav'
import { isMac, isTauri } from './platform'
import { applyAppearance, getSettings, resolvedTheme, useSettings } from './settings'
import { UpdateBanner } from './UpdateBanner'
import { checkOnStartup } from './updater'

// Solo en escritorio: el lanzador y los plugins de Tauri no pesan en la web.
const Vaults = lazy(() => import('./Vaults').then((m) => ({ default: m.Vaults })))
const Settings = lazy(() => import('./SettingsView').then((m) => ({ default: m.Settings })))
const desktop = isTauri()

// El hash es #tablero o #tablero/elemento, así "atrás" cierra el detalle.
const routeFromHash = () => {
  // Hasta la v0.1, Ajustes vivía en #ajustes: una pestaña o recarga vieja sigue llegando.
  if (/^#ajustes(\/|$)/.test(location.hash)) history.replaceState(history.state, '', location.hash.replace('#ajustes', '#settings'))
  return location.hash.slice(1)
}

export function App() {
  const [route, setRoute] = useState(routeFromHash)
  // Ajustes se abre encima de la vista donde estabas, que sigue montada debajo.
  const settingsOpen = isSettingsRoute(route)
  const [behind, setBehind] = useState(() => (settingsOpen ? '' : route))
  if (!settingsOpen && behind !== route) setBehind(route)
  const [boardId, itemId] = (settingsOpen ? behind : route).split('/')
  const section = settingsOpen ? route.split('/')[1] : undefined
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

  // Bienvenida: `undefined` mientras se decide si mostrarla.
  const [welcome, setWelcome] = useState<boolean>()

  // Arranque. Quien ya usa la app (tiene vaults o tableros) no ve la bienvenida, salvo que la pida
  // desde Ajustes → Desarrollador (`forced`).
  useEffect(() => {
    const { forced } = getSettings().onboarding
    const pending = welcomePending()
    if (!desktop) {
      if (!pending) return setWelcome(false)
      void import('./db').then(async (db) => {
        const used = (await db.listBoards().catch(() => [])).length > 0
        if (used && !forced) finishWelcome()
        setWelcome(!used || !!forced)
      })
      return
    }
    void import('./vaultManager').then(async (v) => {
      const known = await v.recentVaults().catch(() => [])
      if (pending && known.length && !forced) finishWelcome()
      const show = pending && (!known.length || !!forced)
      setWelcome(show)
      // "Elegir vault al abrir": siempre el lanzador.
      const last = getSettings().startup === 'launcher' ? undefined : await v.lastVault().catch(() => undefined)
      if (last) return v.openVault(last).then(() => setVault(last), () => setVault(null))
      // Sin vault y con bienvenida: ella lo elige. Sin bienvenida: el lanzador.
      if (!show) setVault(null)
    })
  }, [])

  // ⌘, / Ctrl+, abre Ajustes desde cualquier lugar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault()
        openSettings()
      }
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  // macOS: "Ajustes…" en el menú de la app, con su atajo. Se rehace al cambiar de idioma.
  useEffect(() => {
    if (!desktop || !isMac()) return
    void import('@tauri-apps/api/menu')
      .then(async ({ Menu, MenuItem, PredefinedMenuItem, Submenu }) => {
        const menu = await Menu.default()
        const [app] = await menu.items()
        if (app instanceof Submenu) {
          // "Acerca de Dreambook" con el ícono (en desarrollo macOS mostraría una carpeta) y lo mismo que Ajustes → Acerca de.
          const [about] = await app.items()
          const icon = new Uint8Array(await (await fetch(macIcon)).arrayBuffer())
          if (about) await app.remove(about)
          await app.insert(
            await PredefinedMenuItem.new({
              item: {
                About: {
                  name: 'Dreambook',
                  version: __APP_VERSION__,
                  shortVersion: __COMMIT__,
                  copyright: t('settings.about.copyright', { year: new Date().getFullYear() }),
                  credits: `${t('settings.about.tagline')}\n\n${t('settings.about.madeBy')} @lazymisu\n${REPO.replace('https://', '')}`,
                  icon,
                },
              },
            }),
            0,
          )
          await app.insert(
            [
              await PredefinedMenuItem.new({ item: 'Separator' }),
              await MenuItem.new({ id: 'settings', text: t('settings.menuItem'), accelerator: 'CmdOrCtrl+,' }),
            ],
            1,
          )
        }
        await menu.setAsAppMenu()
      })
      .catch((e) => console.error('menú de la app', e))
  }, [lang])

  // El clic en "Ajustes…" (o ⌘, que el menú intercepta) llega como evento desde Rust (lib.rs).
  useEffect(() => {
    if (!desktop) return
    let off: (() => void) | undefined
    let gone = false
    void import('@tauri-apps/api/event').then(({ listen }) =>
      listen('open-settings', () => {
        if (!isSettingsRoute(location.hash.slice(1))) openSettings()
      }).then((un) => (gone ? un() : (off = un))),
    )
    return () => {
      gone = true
      off?.()
    }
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

  useEffect(() => {
    checkOnStartup()
  }, [])

  // Estadísticas: arrancan cuando están activas y ya se mostró el aviso (bienvenida o banner).
  const opened = useRef(false)
  useEffect(() => {
    if (!analyticsActive()) return
    void initAnalytics()
    if (!opened.current) track('app_opened')
    opened.current = true
  }, [settings.analytics, settings.analyticsNoticeAt])

  const closeSettingsHere = useCallback(() => closeSettings(behind), [behind])

  return (
    <MotionConfig reducedMotion={settings.reduceMotion === 'always' ? 'always' : 'user'}>
      {/* macOS: franja invisible para mover la ventana desde la barra de título integrada. */}
      {desktop && isMac() && <div data-tauri-drag-region className="fixed inset-x-0 top-0 z-[100] h-[var(--safe-top)]" />}
      {desktop && <UpdateBanner key={lang} />}
      <AnalyticsNotice key={`notice-${lang}`} ready={welcome === false && typeof vault === 'string' && !settingsOpen} />
      <AnimatePresence>
        {welcome && (
          <Welcome
            vault={vault || undefined}
            onVault={(path) => {
              location.hash = ''
              setVault(path)
            }}
            onDone={() => setWelcome(false)}
          />
        )}
      </AnimatePresence>
      {vault === null && !welcome && (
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
      <AnimatePresence>
        {settingsOpen && (
          <Suspense key={`settings-${lang}`}>
            <Settings
              section={section}
              vault={vault ?? undefined}
              onClose={closeSettingsHere}
              onLeaveVault={
                vault
                  ? () => {
                      closeSettings()
                      void leaveVault()
                    }
                  : undefined
              }
            />
          </Suspense>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}

// Pantalla de Ajustes (⌘, / Ctrl+,). Ruta #ajustes/<sección>, así "atrás" la cierra.
// En escritorio es un panel con barra lateral; en el celular, una lista que entra a cada sección.
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, type ReactNode } from 'react'
import { t } from './i18n'
import { IconBack, IconBug, IconChevronRight, IconClose, IconCode, IconFolder, IconGear, IconInfo, IconKeyboard, IconPalette, IconShield, IconSync } from './icons'
import { ease } from './ItemCard'
import { openSettings } from './nav'
import { track } from './analytics'
import { useFlag, useIsDeveloper } from './flags'
import { About } from './settings/About'
import { Appearance } from './settings/Appearance'
import { Developer } from './settings/Developer'
import { General } from './settings/General'
import { Permissions } from './settings/Permissions'
import { Report } from './settings/Report'
import { Shortcuts } from './settings/Shortcuts'
import { Sync } from './settings/Sync'
import { VaultSection } from './settings/VaultSection'
import { isDesktop } from './Spotlight'
import { Toast, useToast } from './Toast'

export type SectionId = 'general' | 'appearance' | 'vault' | 'permissions' | 'shortcuts' | 'sync' | 'developer' | 'report' | 'about'

interface Props {
  section?: string
  /** Ruta del vault abierto (escritorio); '' en la web. */
  vault?: string
  onClose: () => void
  onLeaveVault?: () => void
}

interface Entry {
  id: SectionId
  label: string
  icon: ReactNode
}

export function Settings({ section, vault, onClose, onLeaveVault }: Props) {
  const sync = useFlag('sync')
  const developer = useIsDeveloper()
  // Experimento: ¿hace falta la sección Apariencia? En "test" no se muestra (la bienvenida la mantiene).
  const noAppearance = useFlag('ajustes-sin-apariencia') === 'test'
  const { toast, show, hide } = useToast()
  const desktop = isDesktop()
  const panel = useRef<HTMLDivElement>(null)

  const entries: Entry[] = [
    { id: 'general', label: t('settings.sections.general'), icon: <IconGear size={18} /> },
    ...(noAppearance ? [] : [{ id: 'appearance' as const, label: t('settings.sections.appearance'), icon: <IconPalette size={18} /> }]),
    { id: 'vault', label: vault ? t('settings.sections.vault') : t('settings.sections.storage'), icon: <IconFolder size={18} /> },
    { id: 'permissions', label: t('settings.sections.permissions'), icon: <IconShield size={18} /> },
    { id: 'shortcuts', label: t('settings.sections.shortcuts'), icon: <IconKeyboard size={18} /> },
    ...(sync ? [{ id: 'sync' as const, label: t('settings.sections.sync'), icon: <IconSync size={18} /> }] : []),
    // Solo quien desarrolla la app (flag `developer` o build de desarrollo).
    ...(developer ? [{ id: 'developer' as const, label: t('settings.sections.developer'), icon: <IconCode size={18} /> }] : []),
    { id: 'report', label: t('settings.sections.report'), icon: <IconBug size={18} /> },
    { id: 'about', label: t('settings.sections.about'), icon: <IconInfo size={18} /> },
  ]
  const known = entries.find((e) => e.id === section)?.id
  // En escritorio siempre hay una sección a la vista; en el celular, sin sección se ve la lista.
  const current: SectionId | undefined = known ?? (desktop ? 'general' : undefined)

  useEffect(() => track('ajustes_abiertos'), [])
  useEffect(() => {
    if (current) track('ajustes_seccion', { section: current })
  }, [current])

  // En escritorio cambiar de sección no suma pasos al historial: "atrás" cierra Ajustes de una vez.
  const go = (id: SectionId) => openSettings(id, desktop)

  useEffect(() => {
    panel.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      onClose()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  const content = (id: SectionId) => {
    switch (id) {
      case 'general':
        return <General />
      case 'appearance':
        return <Appearance />
      case 'vault':
        return <VaultSection vault={vault || undefined} notify={(text) => show({ text })} onLeaveVault={onLeaveVault} />
      case 'permissions':
        return <Permissions vault={vault || undefined} />
      case 'shortcuts':
        return <Shortcuts />
      case 'sync':
        return <Sync />
      case 'developer':
        return <Developer notify={(text) => show({ text })} />
      case 'report':
        return <Report notify={(text) => show({ text })} />
      case 'about':
        return <About />
    }
  }

  const closeButton = (
    <button aria-label={t('common.close')} className="press grid size-9 flex-none place-items-center rounded-full border-0 bg-fg/10 p-0 text-fg" onClick={onClose}>
      <IconClose size={16} />
    </button>
  )

  if (desktop)
    return (
      <motion.div
        className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-6 backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
        onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div
          ref={panel}
          tabIndex={-1}
          role="dialog"
          aria-modal
          aria-label={t('settings.title')}
          className="glass flex h-[min(620px,calc(100dvh-48px))] w-[min(880px,100%)] overflow-hidden rounded-[28px] outline-none"
          // Más opaco que el vidrio común: es una pantalla para leer, no un control flotante.
          style={{ background: 'color-mix(in srgb, var(--bg) 86%, transparent)' }}
          initial={{ scale: 0.97, y: 8 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ duration: 0.25, ease }}
        >
          <nav aria-label={t('settings.title')} className="flex w-56 flex-none flex-col gap-0.5 border-r border-fg/[0.06] p-3 pt-5">
            <h1 className="m-0 mb-3 px-3 text-[13px] font-semibold uppercase tracking-[0.12em] text-muted">{t('settings.title')}</h1>
            {entries.map((e) => (
              <button
                key={e.id}
                aria-current={current === e.id ? 'page' : undefined}
                onClick={() => go(e.id)}
                className={`press relative flex h-10 items-center gap-3 rounded-xl border-0 bg-transparent px-3 text-left text-[14px] ${current === e.id ? 'font-semibold text-fg' : 'text-muted hover:text-fg'}`}
              >
                {current === e.id && <motion.span layoutId="settings-nav" className="absolute inset-0 rounded-xl bg-fg/[0.08]" transition={{ type: 'spring', duration: 0.3, bounce: 0.15 }} />}
                <span className="relative">{e.icon}</span>
                <span className="relative">{e.label}</span>
              </button>
            ))}
          </nav>
          <div className="relative min-w-0 flex-1">
            <div className="absolute right-4 top-4 z-10">{closeButton}</div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current}
                className="no-scrollbar h-full overflow-y-auto px-9 pb-10 pt-8"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.08 } }}
                transition={{ duration: 0.2, ease }}
              >
                {current && content(current)}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
        <Toast toast={toast} onHide={hide} />
      </motion.div>
    )

  // Celular: pantalla completa; cada sección entra desde la derecha como en iOS.
  const entry = entries.find((e) => e.id === current)
  return (
    <motion.div
      ref={panel}
      tabIndex={-1}
      role="dialog"
      aria-modal
      aria-label={t('settings.title')}
      className="fixed inset-0 z-50 overflow-hidden bg-bg outline-none"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease }}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={current ?? 'list'}
          className="no-scrollbar absolute inset-0 overflow-y-auto px-5 pb-[calc(32px+env(safe-area-inset-bottom))] pt-[max(14px,var(--safe-top))]"
          initial={{ x: current ? '100%' : '-25%', opacity: current ? 1 : 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: current ? '100%' : '-25%', opacity: current ? 1 : 0 }}
          transition={{ duration: 0.32, ease }}
          style={{ background: 'var(--bg)' }}
        >
          <header className="mb-4 flex h-11 items-center justify-between">
            {current ? (
              <button aria-label={t('common.back')} className="press -ml-2 flex h-10 items-center gap-1 rounded-full border-0 bg-transparent pl-1 pr-3 text-[15px] text-fg" onClick={() => history.back()}>
                <IconBack size={20} />
                {t('settings.title')}
              </button>
            ) : (
              <span />
            )}
            {closeButton}
          </header>
          {current ? (
            <section aria-label={entry?.label}>{content(current)}</section>
          ) : (
            <>
              <h1 className="m-0 mb-6 text-[40px] font-semibold leading-none tracking-[-0.04em]">{t('settings.title')}</h1>
              <div className="divide-y divide-fg/[0.06] overflow-hidden rounded-2xl bg-soft">
                {entries.map((e) => (
                  <button key={e.id} onClick={() => go(e.id)} className="press flex min-h-14 w-full items-center gap-3.5 border-0 bg-transparent px-4 text-left text-base font-medium text-fg">
                    <span className="grid size-8 place-items-center rounded-[9px] bg-accent/15 text-accent">{e.icon}</span>
                    <span className="flex-1">{e.label}</span>
                    <span className="text-muted"><IconChevronRight size={18} /></span>
                  </button>
                ))}
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
      <Toast toast={toast} onHide={hide} />
    </motion.div>
  )
}

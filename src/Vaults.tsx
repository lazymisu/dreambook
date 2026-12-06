// Lanzador de vaults del escritorio (como el de Obsidian): recientes, crear y abrir una carpeta.
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { IconClose, IconFolder, IconPlus } from './icons'
import { ease } from './ItemCard'
import { timeAgo } from './kinds'
import { fieldBox, primaryButton, Sheet, sheetRow } from './Sheet'
import { createVaultFolder, forgetVault, hasOtherFiles, isVault, openVault, pickFolder, recentVaults, vaultName, type VaultRef } from './vaultManager'

/** Ruta abreviada para mostrar: el inicio de la carpeta del usuario como "~". */
const shortPath = (path: string) => path.replace(/^\/Users\/[^/]+|^\/home\/[^/]+|^[A-Z]:\\Users\\[^\\]+/, '~')

export function Vaults({ onOpen }: { onOpen: (path: string) => void }) {
  const [recent, setRecent] = useState<VaultRef[]>()
  const [error, setError] = useState<{ message: string; path?: string }>()
  const [busy, setBusy] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [parent, setParent] = useState<string>()
  const [adopt, setAdopt] = useState<string>()

  useEffect(() => void recentVaults().then(setRecent, () => setRecent([])), [])

  const open = async (path: string) => {
    if (busy) return
    setBusy(true)
    setError(undefined)
    try {
      await openVault(path)
      onOpen(path)
    } catch (e) {
      // Sin permiso o sin carpeta: se ofrece volver a elegirla con el diálogo (que da el permiso de nuevo).
      setError({ message: e instanceof Error ? e.message : 'No pude abrir esa carpeta', path })
    } finally {
      setBusy(false)
    }
  }

  const chooseFolder = async () => {
    try {
      const path = await pickFolder('Abrir carpeta como vault')
      if (!path) return
      if (!(await isVault(path)) && (await hasOtherFiles(path))) return setAdopt(path)
      await open(path)
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : String(e) })
    }
  }

  const create = async () => {
    if (!parent || !name.trim()) return
    try {
      const path = await createVaultFolder(parent, name.trim())
      setCreating(false)
      await open(path)
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : 'No pude crear el vault' })
    }
  }

  const forget = async (path: string) => {
    await forgetVault(path)
    setRecent((r) => r?.filter((v) => v.path !== path))
  }

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-5 pb-10 pt-[calc(var(--safe-top)+40px)]">
      <div className="pointer-events-none absolute left-1/2 top-[38%] size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent opacity-20 blur-[90px]" aria-hidden />

      <motion.div className="relative w-full max-w-[460px]" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease }}>
        <span className="font-mono text-xs tracking-[0.14em] text-muted">DREAMBOOK</span>
        <h1 className="mb-0 mt-3 text-[40px] font-semibold leading-none tracking-[-0.04em]">{recent?.length ? 'Tus vaults' : 'Elige dónde guardar'}</h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-muted">
          Un vault es una carpeta en tu computadora. Cada tablero es una subcarpeta y cada cosa que guardes, un archivo que puedes abrir con otras apps.
        </p>

        {!!recent?.length && (
          <ul className="m-0 mt-6 flex list-none flex-col gap-1.5 p-0" aria-label="Vaults recientes">
            {recent.map((v, i) => (
              <motion.li key={v.path} className="group relative" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease, delay: 0.05 + i * 0.03 }}>
                <button className="press glass flex w-full items-center gap-3.5 rounded-[20px] px-4 py-3 text-left disabled:opacity-60" disabled={busy} onClick={() => void open(v.path)}>
                  <span className="grid size-10 flex-none place-items-center rounded-xl bg-accent/15 text-accent">
                    <IconFolder size={19} />
                  </span>
                  <span className="min-w-0 flex-1 pr-8">
                    <span className="block truncate text-base font-semibold tracking-[-0.01em]">{v.name}</span>
                    <span className="block truncate text-[13px] text-muted">
                      {shortPath(v.path)} · {timeAgo(v.openedAt)}
                    </span>
                  </span>
                </button>
                <button
                  aria-label={`Quitar ${v.name} de la lista`}
                  title="Quitar de la lista (no borra la carpeta)"
                  className="press absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full border-0 bg-transparent p-0 text-muted opacity-0 transition-opacity hover:bg-soft hover:text-fg focus-visible:opacity-100 group-hover:opacity-100"
                  onClick={() => void forget(v.path)}
                >
                  <IconClose size={15} />
                </button>
              </motion.li>
            ))}
          </ul>
        )}

        <AnimatePresence>
          {error && (
            <motion.div
              role="alert"
              className="mt-4 rounded-[18px] bg-[#ff5d6c]/12 px-4 py-3 text-[14px] text-fg ring-1 ring-[#ff5d6c]/30"
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease }}
            >
              {error.message}.{' '}
              {error.path && (
                <button className="border-0 bg-transparent p-0 font-semibold text-accent underline-offset-2 hover:underline" onClick={() => void chooseFolder()}>
                  Buscar la carpeta
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="mt-6 flex gap-2.5">
          <button
            className="press flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full border-0 bg-fg text-base font-semibold text-bg"
            onClick={() => {
              setName('')
              setCreating(true)
            }}
          >
            <IconPlus size={18} />
            Crear vault
          </button>
          <button className="press glass flex h-[52px] flex-1 items-center justify-center gap-2 rounded-full text-base font-semibold" onClick={() => void chooseFolder()}>
            <IconFolder size={18} />
            Abrir carpeta
          </button>
        </div>
      </motion.div>

      <Sheet open={creating} onClose={() => setCreating(false)} title="Nuevo vault">
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            void create()
          }}
        >
          <label htmlFor="vault-name" className="text-[13px] text-muted">Nombre</label>
          <input id="vault-name" className={fieldBox} value={name} onChange={(e) => setName(e.target.value)} placeholder="Inspiración, Estudio…" autoComplete="off" autoFocus />
          <span className="mt-1 text-[13px] text-muted">Ubicación</span>
          <button type="button" className={sheetRow} onClick={async () => setParent((await pickFolder('¿Dónde crear el vault?')) ?? parent)}>
            <IconFolder size={19} />
            <span className={`min-w-0 flex-1 truncate ${parent ? '' : 'text-muted'}`}>{parent ? shortPath(parent) : 'Elegir carpeta…'}</span>
          </button>
          {parent && name.trim() && (
            <p className="m-0 truncate text-[13px] text-muted">
              Se creará {shortPath(parent)}/{name.trim()}
            </p>
          )}
          <button className={`${primaryButton} mt-1`} disabled={!parent || !name.trim()}>
            Crear vault
          </button>
        </form>
      </Sheet>

      <Sheet open={!!adopt} onClose={() => setAdopt(undefined)} title="¿Usar como vault?" aside={adopt && vaultName(adopt)}>
        <p className="mb-4 mt-0 text-[15px] leading-relaxed text-muted">
          Esta carpeta ya tiene archivos. Dreambook va a tratar cada subcarpeta como un tablero y sumará las imágenes, videos y notas que encuentre. No borra ni mueve nada: solo agrega archivos ocultos para recordar el orden y los datos de cada cosa.
        </p>
        <button
          className={primaryButton}
          onClick={() => {
            const path = adopt!
            setAdopt(undefined)
            void open(path)
          }}
        >
          Usar como vault
        </button>
      </Sheet>
    </main>
  )
}

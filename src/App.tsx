import { useCallback, useEffect, useState } from 'react'
import { BoardView } from './BoardView'
import { createBoard, deleteBoard, listBoards, listItems, renameBoard } from './db'
import type { Board } from './types'

type BoardWithCount = Board & { count: number }

const idFromHash = () => location.hash.slice(1)

export function App() {
  const [boards, setBoards] = useState<BoardWithCount[]>()
  const [currentId, setCurrentId] = useState(idFromHash)
  const [name, setName] = useState('')

  const refresh = useCallback(async () => {
    const list = await listBoards()
    setBoards(await Promise.all(list.map(async (b) => ({ ...b, count: (await listItems(b.id)).length }))))
  }, [])

  useEffect(() => void refresh(), [refresh, currentId])

  useEffect(() => {
    const onHash = () => setCurrentId(idFromHash())
    // Evita que soltar un archivo fuera del tablero saque al usuario de la app.
    const block = (e: DragEvent) => e.preventDefault()
    window.addEventListener('hashchange', onHash)
    window.addEventListener('dragover', block)
    window.addEventListener('drop', block)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('dragover', block)
      window.removeEventListener('drop', block)
    }
  }, [])

  if (!boards) return null
  const current = boards.find((b) => b.id === currentId)

  if (current) {
    return (
      <BoardView
        key={current.id}
        board={current}
        onBack={() => (location.hash = '')}
        onRename={async () => {
          const next = prompt('Nuevo nombre', current.name)?.trim()
          if (!next) return
          await renameBoard({ id: current.id, name: current.name, createdAt: current.createdAt }, next)
          await refresh()
        }}
        onDelete={async () => {
          if (!confirm(`¿Eliminar "${current.name}" y todo su contenido?`)) return
          await deleteBoard(current.id)
          location.hash = ''
        }}
      />
    )
  }

  return (
    <main>
      <header>
        <h1>Dreambook</h1>
      </header>
      <form
        className="composer"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!name.trim()) return
          const board = await createBoard(name.trim())
          setName('')
          await refresh()
          location.hash = board.id
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nombre del nuevo tablero" />
        <button className="primary" disabled={!name.trim()}>Crear tablero</button>
      </form>
      {boards.length ? (
        <div className="boards">
          {boards.map((b) => (
            <a key={b.id} href={`#${b.id}`}>
              <strong>{b.name}</strong>
              <span>{b.count === 1 ? '1 elemento' : `${b.count} elementos`}</span>
            </a>
          ))}
        </div>
      ) : (
        <p className="empty">Crea tu primer tablero para empezar a guardar inspiración.</p>
      )}
    </main>
  )
}

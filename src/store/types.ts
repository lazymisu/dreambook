import type { Board, Item } from '../types'

/** Una URL lista para usar en <img>/<video>; `release` libera recursos (object URLs). */
export interface Source {
  url: string
  release?: () => void
}

/**
 * Persistencia de bajo nivel. Guarda y devuelve todo, lápidas incluidas (`deletedAt`):
 * la lógica de la app (orden, borrado suave, deshacer) vive en `db.ts` y es la misma para cualquier store.
 */
export interface Store {
  listBoards(): Promise<Board[]>
  getBoard(id: string): Promise<Board | undefined>
  putBoard(board: Board): Promise<void>
  /** Elementos de un tablero, o de todos si no se indica. */
  listItems(boardId?: string): Promise<Item[]>
  putItems(items: Item[]): Promise<void>
  /** Contenido binario del elemento (se lee bajo demanda). */
  readBlob(item: Item): Promise<Blob | undefined>
  /** URL para mostrar el contenido binario. */
  sourceUrl(item: Item): Promise<Source | undefined>
  /** Avisa de cambios hechos fuera de esta vista: otra pestaña, el watcher de archivos o la sincronización. */
  subscribe(onChange: () => void): () => void
  /** Libera recursos (watcher de archivos) al cambiar de store. */
  close?(): void
}

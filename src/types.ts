export type ItemKind = 'image' | 'video' | 'audio' | 'color' | 'code' | 'text' | 'link' | 'file'

export interface Board {
  id: string
  name: string
  createdAt: number
}

export interface LinkPreview {
  title?: string
  description?: string
  image?: string
  site?: string
  icon?: string
}

/** Un elemento todavía sin tablero ni id. */
export interface Draft {
  kind: ItemKind
  /** Texto, código, color o URL remota. */
  text?: string
  /** Contenido binario (archivos e imágenes pegadas). */
  blob?: Blob
  name?: string
}

export interface Item extends Draft {
  id: string
  boardId: string
  createdAt: number
  /** Orden dentro del tablero (mayor = más arriba). Si falta se usa createdAt. */
  pos?: number
  /** Vista previa de un enlace. `null` = se intentó y no hay. */
  preview?: LinkPreview | null
}

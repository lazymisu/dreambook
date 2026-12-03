export type ItemKind = 'image' | 'video' | 'audio' | 'color' | 'code' | 'text' | 'link' | 'file'

export interface Board {
  id: string
  name: string
  createdAt: number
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
}

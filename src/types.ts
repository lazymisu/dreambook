export type ItemKind = 'image' | 'video' | 'audio' | 'color' | 'code' | 'text' | 'link' | 'file'

export interface Board {
  id: string
  name: string
  createdAt: number
  /** Orden manual en el inicio (mayor = antes). Si falta, el tablero se ordena por su última actividad. */
  pos?: number
  /** Último cambio (para sincronizar). */
  updatedAt?: number
  /** Lápida: el tablero se borró en esta fecha. */
  deletedAt?: number
  /** Versión asignada por el servidor de sincronización. */
  rev?: number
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
  /** Contenido binario (archivos e imágenes pegadas). En un vault no se carga: se lee bajo demanda. */
  blob?: Blob
  /** Tipo MIME y tamaño del contenido binario, para no tener que leerlo. */
  mime?: string
  size?: number
  /** Ruta del contenido dentro de la carpeta del vault. */
  file?: string
  name?: string
  /** Vista previa de un enlace. `null` = se intentó y no hay. */
  preview?: LinkPreview | null
}

export interface Item extends Draft {
  id: string
  boardId: string
  createdAt: number
  /** Orden dentro del tablero (mayor = más arriba). Si falta se usa createdAt. */
  pos?: number
  updatedAt?: number
  /** Lápida: el elemento se borró en esta fecha (se conserva para sincronizar y deshacer). */
  deletedAt?: number
  rev?: number
}

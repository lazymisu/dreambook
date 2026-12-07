import { useEffect, useState } from 'react'
import { useSettings, type CardSize } from './settings'

// Columnas según el ancho; el tamaño de tarjetas de Ajustes suma o resta una.
const base = () => (innerWidth < 640 ? 2 : innerWidth < 1024 ? 3 : 4)
const SHIFT: Record<CardSize, number> = { compacto: 1, normal: 0, grande: -1 }

export function useColumns() {
  const [n, setN] = useState(base)
  const { cardSize } = useSettings()
  useEffect(() => {
    const onResize = () => setN(base())
    addEventListener('resize', onResize)
    return () => removeEventListener('resize', onResize)
  }, [])
  return Math.max(1, n + SHIFT[cardSize])
}

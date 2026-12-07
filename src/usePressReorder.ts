// Mantener presionado una tarjeta: abre el halo de acciones (deslizar elige una). Seguir quieto un momento más
// la levanta para arrastrarla y ordenarla, intercambiando lugares. Es el gesto de los tableros en el inicio.
import { animate, useMotionValue } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { haloLayout, type HaloAction, type HaloState } from './Halo'

interface Press {
  id: string
  el: HTMLElement
  x0: number
  y0: number
  x: number
  y: number
  grabX: number
  grabY: number
  timer: number
  active: boolean
  dragging: boolean
  over?: string
  movedAt: number
  mode?: 'select' | 'drag'
  armTimer?: number
}

/** Lleva `a` al lugar de `b` y corre el resto, como al ordenar apps en el iPhone. */
export const moveTo = (ids: string[], a: string, b: string) => {
  const from = ids.indexOf(a)
  const to = ids.indexOf(b)
  if (from < 0 || to < 0 || from === to) return ids
  const out = [...ids]
  out.splice(from, 1)
  out.splice(to, 0, a)
  return out
}

interface Options<T> {
  list: T[]
  actionsFor: (t: T) => HaloAction[]
  onReorder: (ordered: T[]) => Promise<void>
  disabled?: boolean
}

/** Las tarjetas llevan `data-card={id}`. */
export function usePressReorder<T extends { id: string }>({ list, actionsFor, onReorder, disabled }: Options<T>) {
  const [menuFor, setMenuFor] = useState<HaloState>()
  const [hot, setHot] = useState<string>()
  const [armed, setArmed] = useState<string>()
  const [dragId, setDragId] = useState<string>()
  const [order, setOrder] = useState<string[]>()
  const menuRef = useRef<HaloState>(undefined)
  const hotRef = useRef<string>(undefined)
  menuRef.current = menuFor
  hotRef.current = hot
  const press = useRef<Press>(undefined)
  const suppressClick = useRef(false)
  const dragX = useMotionValue(0)
  const dragY = useMotionValue(0)

  const visible = useMemo(() => {
    if (!order) return list
    const byId = new Map(list.map((t) => [t.id, t]))
    return order.map((id) => byId.get(id)).filter((t): t is T => !!t)
  }, [list, order])

  const showMenu = useCallback(
    (t: T, el: HTMLElement) => {
      suppressClick.current = true
      const rect = el.getBoundingClientRect()
      const actions = actionsFor(t)
      setMenuFor({ itemId: t.id, rect, actions, ...haloLayout(rect, actions.length) })
    },
    [actionsFor],
  )
  const closeMenu = () => {
    setMenuFor(undefined)
    setHot(undefined)
    suppressClick.current = false
  }

  const followPointer = useCallback(() => {
    const p = press.current
    if (!p?.dragging) return
    // La tarjeta no lleva la traslación del arrastre en su caja: su posición es el punto de partida real.
    const base = document.querySelector(`[data-card="${p.id}"]`)?.getBoundingClientRect()
    if (!base) return
    dragX.set(p.x - p.grabX - base.left)
    dragY.set(p.y - p.grabY - base.top)
  }, [dragX, dragY])
  useLayoutEffect(followPointer, [order, followPointer])

  const endPress = useCallback(async () => {
    const p = press.current
    press.current = undefined
    if (!p) return
    window.clearTimeout(p.timer)
    window.clearTimeout(p.armTimer)
    setArmed(undefined)
    if (p.mode === 'select') {
      const action = menuRef.current?.actions.find((a) => a.key === hotRef.current)
      setHot(undefined)
      if (action) {
        setMenuFor(undefined)
        suppressClick.current = false
        action.run()
      }
      return
    }
    if (!p.dragging) return
    const final = visible
    await Promise.all([
      animate(dragX, 0, { type: 'spring', duration: 0.3, bounce: 0.15 }),
      animate(dragY, 0, { type: 'spring', duration: 0.3, bounce: 0.15 }),
    ])
    setDragId(undefined)
    if (order && order.join() !== list.map((t) => t.id).join()) await onReorder(final)
    setOrder(undefined)
  }, [visible, order, list, dragX, dragY, onReorder])

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const p = press.current
      if (!p) return
      p.x = e.clientX
      p.y = e.clientY
      const dist = Math.hypot(p.x - p.x0, p.y - p.y0)
      if (!p.active) {
        if (dist > 8) {
          window.clearTimeout(p.timer)
          press.current = undefined
        }
        return
      }
      if (!p.mode) {
        if (dist < 12) return
        window.clearTimeout(p.armTimer)
        p.mode = 'select'
      }
      if (p.mode === 'drag' && !p.dragging) {
        if (dist < 6) return
        p.dragging = true
        setArmed(undefined)
        setDragId(p.id)
        setOrder(list.map((t) => t.id))
      }
      if (p.mode === 'select') {
        const m = menuRef.current
        let best: string | undefined
        let bestD = 46
        m?.points.forEach((pt, i) => {
          const d = Math.hypot(pt.x - p.x, pt.y - p.y)
          if (d < bestD) {
            bestD = d
            best = m.actions[i].key
          }
        })
        if (best !== hotRef.current) {
          if (best) navigator.vibrate?.(5)
          setHot(best)
        }
        return
      }
      followPointer()
      // Solo cuenta el centro de la otra tarjeta y como mucho un cambio cada 160 ms, para que no tiemble.
      const el = document
        .elementsFromPoint(p.x, p.y)
        .map((n) => n.closest<HTMLElement>('[data-card]'))
        .find((n) => n && n.dataset.card !== p.id)
      const r = el?.getBoundingClientRect()
      const centered = r && Math.abs(p.x - (r.left + r.width / 2)) < r.width * 0.35 && Math.abs(p.y - (r.top + r.height / 2)) < r.height * 0.35
      const target = centered ? el!.dataset.card : undefined
      if (target && target !== p.over && performance.now() - p.movedAt > 160) {
        p.movedAt = performance.now()
        setOrder((o) => (o ? moveTo(o, p.id, target) : o))
      }
      p.over = target ?? (el ? p.over : undefined)
    }
    const up = () => void endPress()
    // Mientras hay una tarjeta levantada, el dedo no debe desplazar la página.
    const block = (e: TouchEvent) => press.current?.active && e.cancelable && e.preventDefault()
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    addEventListener('touchmove', block, { passive: false })
    return () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
      removeEventListener('pointercancel', up)
      removeEventListener('touchmove', block)
    }
  }, [list, followPointer, endPress])

  const pressStart = (t: T) => (e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || disabled) return
    const el = e.currentTarget
    const r = el.getBoundingClientRect()
    press.current = {
      id: t.id, el, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY,
      grabX: e.clientX - r.left, grabY: e.clientY - r.top, active: false, dragging: false, movedAt: 0,
      timer: window.setTimeout(() => {
        const p = press.current
        if (!p || p.id !== t.id) return
        p.active = true
        navigator.vibrate?.(8)
        showMenu(t, el)
        p.armTimer = window.setTimeout(() => {
          const q = press.current
          if (!q || q.id !== t.id || q.mode) return
          q.mode = 'drag'
          setMenuFor(undefined)
          setHot(undefined)
          setArmed(t.id)
          navigator.vibrate?.(14)
        }, 480)
      }, 380),
    }
  }

  /** true si el clic viene de soltar un gesto y no debe abrir la tarjeta. */
  const consumeClick = () => {
    if (!suppressClick.current) return false
    suppressClick.current = false
    return true
  }

  return { visible, menuFor, hot, armed, dragId, dragX, dragY, pressStart, consumeClick, showMenu, closeMenu, lifted: (id: string) => dragId === id || armed === id || menuFor?.itemId === id }
}

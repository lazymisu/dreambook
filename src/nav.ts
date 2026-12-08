// Navegación de Ajustes con el historial: abrirla apila un paso y cerrarla vuelve justo a donde estabas,
// aunque se hayan recorrido varias secciones en el celular. `history.state.settings` cuenta esos pasos.
const depth = () => ((history.state as { settings?: number } | null)?.settings ?? 0)
const notify = () => dispatchEvent(new HashChangeEvent('hashchange'))

export const settingsHash = (section?: string) => (section ? `#settings/${section}` : '#settings')
export const isSettingsRoute = (route: string) => route === 'settings' || route.startsWith('settings/')

/** Abre Ajustes (o cambia de sección). `replace` no suma un paso al historial. */
export function openSettings(section?: string, replace = false) {
  const d = depth()
  if (replace || (d && !section)) history.replaceState({ settings: d || 1 }, '', settingsHash(section))
  else history.pushState({ settings: d + 1 }, '', settingsHash(section))
  notify()
}

/** Cierra Ajustes; si se entró directo (recargando en #settings), vuelve a `fallback`. */
export function closeSettings(fallback = '') {
  const d = depth()
  if (d) return history.go(-d)
  history.replaceState(null, '', `#${fallback}`)
  notify()
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// PostHog falso: registra lo que se llama sin salir a la red.
const fake = vi.hoisted(() => ({
  init: vi.fn(),
  capture: vi.fn(),
  register: vi.fn(),
  getFeatureFlag: vi.fn(),
  opt_in_capturing: vi.fn(),
  opt_out_capturing: vi.fn(),
  flagsCallback: undefined as undefined | ((keys: string[], variants: Record<string, boolean | string>) => void),
  onFeatureFlags: vi.fn(),
}))
fake.onFeatureFlags.mockImplementation((cb) => (fake.flagsCallback = cb))
vi.mock('posthog-js', () => ({ default: fake }))

async function load({ key, notice = true, analytics = true }: { key?: string; notice?: boolean; analytics?: boolean }) {
  vi.resetModules()
  vi.stubEnv('VITE_POSTHOG_KEY', key ?? '')
  const settings = await import('./settings')
  settings.resetSettings()
  settings.updateSettings({ analytics, analyticsNoticeAt: notice ? 1 : undefined })
  return { analytics: await import('./analytics'), flags: await import('./flags'), settings }
}

beforeEach(() => {
  vi.clearAllMocks()
  fake.onFeatureFlags.mockImplementation((cb) => (fake.flagsCallback = cb))
})
afterEach(() => vi.unstubAllEnvs())

describe('estadísticas', () => {
  it('solo dejan pasar propiedades de la lista y valores cortos', async () => {
    const { analytics } = await load({})
    expect(analytics.cleanProps({ kind: 'image', source: 'pegar', text: 'secreto', name: 'Mi tablero', url: 'https://x.y', value: 'x'.repeat(80) })).toEqual({ kind: 'image', source: 'pegar' })
  })

  it('sin clave no cargan nada', async () => {
    const { analytics } = await load({})
    expect(analytics.analyticsActive()).toBe(false)
    analytics.track('app_abierta')
    await analytics.initAnalytics()
    expect(fake.init).not.toHaveBeenCalled()
  })

  it('antes del aviso o con el ajuste apagado no envían nada', async () => {
    for (const opts of [{ key: 'phc_prueba', notice: false }, { key: 'phc_prueba', analytics: false }]) {
      const { analytics } = await load(opts)
      analytics.track('app_abierta')
      await analytics.initAnalytics()
      expect(fake.init).not.toHaveBeenCalled()
    }
  })

  it('activas: inician en la UE, sin grabaciones ni autocaptura, y envían props limpias', async () => {
    const { analytics } = await load({ key: 'phc_prueba' })
    analytics.track('elemento_guardado', { kind: 'note', source: 'pegar', text: 'hola' } as never)
    await analytics.initAnalytics()
    const [key, config] = fake.init.mock.calls[0]
    expect(key).toBe('phc_prueba')
    expect(config).toMatchObject({ api_host: 'https://eu.i.posthog.com', autocapture: false, disable_session_recording: true, disable_external_dependency_loading: true })
    expect(fake.capture).toHaveBeenCalledWith('elemento_guardado', { kind: 'note', source: 'pegar' })
    // La URL (con ids de tableros) no sale.
    const event = config.before_send({ event: 'x', properties: { $current_url: 'tauri://localhost/#abc', kind: 'note' } })
    expect(event.properties).toEqual({ kind: 'note' })
  })
})

describe('flags', () => {
  it('sin PostHog vale el predeterminado y el override local gana', async () => {
    const { flags, settings } = await load({})
    expect(flags.getFlag('ajustes-sin-apariencia')).toBe('control')
    expect(flags.getFlag('developer')).toBe(false)
    settings.updateSettings({ flags: { 'ajustes-sin-apariencia': 'test' } })
    expect(flags.getFlag('ajustes-sin-apariencia')).toBe('test')
    // Un valor que no es una variante conocida se ignora.
    settings.updateSettings({ flags: { 'ajustes-sin-apariencia': 'rojo' } })
    expect(flags.getFlag('ajustes-sin-apariencia')).toBe('control')
  })

  it('usan el valor de PostHog y lo olvidan al apagar las estadísticas', async () => {
    const { analytics, flags } = await load({ key: 'phc_prueba' })
    await analytics.initAnalytics()
    fake.flagsCallback?.(['developer'], { developer: true, 'ajustes-sin-apariencia': 'test' })
    expect(flags.getFlag('developer')).toBe(true)
    expect(flags.getFlag('ajustes-sin-apariencia')).toBe('test')
    analytics.setAnalyticsEnabled(false)
    expect(fake.opt_out_capturing).toHaveBeenCalled()
    expect(flags.getFlag('developer')).toBe(false)
  })

  it('los flags locales no se leen de PostHog', async () => {
    const { analytics, flags } = await load({ key: 'phc_prueba' })
    await analytics.initAnalytics()
    fake.flagsCallback?.([], { sync: true })
    expect(flags.getFlag('sync')).toBe(false)
  })
})

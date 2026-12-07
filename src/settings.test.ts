import { describe, expect, it } from 'vitest'
import { DEFAULTS, getSettings, parseSettings, resetSettings, updateSettings } from './settings'

describe('ajustes', () => {
  it('sin nada guardado usa los valores por defecto', () => {
    expect(parseSettings(null)).toEqual(DEFAULTS)
  })

  it('un archivo viejo o roto no rompe nada', () => {
    expect(parseSettings('{no es json')).toEqual(DEFAULTS)
    expect(parseSettings('[1,2]')).toEqual(DEFAULTS)
    const old = parseSettings(JSON.stringify({ theme: 'light', onboarding: { version: 1 } }))
    expect(old.theme).toBe('light')
    expect(old.accent).toBe('violeta')
    expect(old.onboarding).toEqual({ version: 1 })
    expect(old.flags).toEqual({})
  })

  it('updateSettings mezcla y resetSettings vuelve al inicio', () => {
    updateSettings({ accent: 'verde' })
    expect(getSettings().accent).toBe('verde')
    expect(getSettings().theme).toBe('system')
    resetSettings()
    expect(getSettings()).toEqual(DEFAULTS)
  })
})

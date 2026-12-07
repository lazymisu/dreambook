import { describe, expect, it } from 'vitest'
import { homeless, issueBody, issueUrl } from './diagnostics'

describe('reportes', () => {
  it('las rutas no llevan el nombre de usuario', () => {
    expect(homeless('/Users/ana/Documents/Dreambook Vault')).toBe('~/Documents/Dreambook Vault')
    expect(homeless('C:\\Users\\ana\\Documents')).toBe('~\\Documents')
    expect(homeless('/home/ana/vault')).toBe('~/vault')
  })

  it('arma el cuerpo con pasos solo en los bugs y el diagnóstico al final', () => {
    const bug = issueBody({ kind: 'bug', what: ' Se cierra ', steps: '1. Pegar', diagnostics: { version: '0.1.0' } })
    expect(bug).toBe('### Qué pasó\n\nSe cierra\n\n### Pasos\n\n1. Pegar\n\n### Diagnóstico\n\n```\nversion: 0.1.0\n```')
    const idea = issueBody({ kind: 'idea', what: 'Carpetas', steps: 'ignorado' })
    expect(idea).toBe('### La idea\n\nCarpetas')
  })

  it('recorta cuerpos enormes para que la URL abra', () => {
    const body = issueBody({ kind: 'idea', what: 'x'.repeat(20000), steps: '' })
    expect(body.length).toBeLessThan(6100)
    expect(body.endsWith('(recortado)')).toBe(true)
  })

  it('la URL del issue lleva título, cuerpo y etiqueta', () => {
    const url = new URL(issueUrl('Falla & algo', 'cuerpo', 'bug'))
    expect(url.pathname).toBe('/lazymisu/dreambook/issues/new')
    expect(url.searchParams.get('title')).toBe('Falla & algo')
    expect(url.searchParams.get('body')).toBe('cuerpo')
    expect(url.searchParams.get('labels')).toBe('bug')
  })
})

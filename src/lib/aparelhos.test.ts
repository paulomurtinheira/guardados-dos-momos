import { describe, expect, it } from 'vitest'
import { AVATARES, descreverVisto, nomeDoAparelho, validarNome } from './aparelhos'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36'

describe('nomeDoAparelho', () => {
  it('reconhece iPhone, Windows, Mac e Android', () => {
    expect(nomeDoAparelho(IPHONE, false)).toBe('iPhone (navegador)')
    expect(nomeDoAparelho(WINDOWS, false)).toBe('Computador Windows (navegador)')
    expect(nomeDoAparelho(MAC, false)).toBe('Mac (navegador)')
    expect(nomeDoAparelho(ANDROID, false)).toBe('Telemóvel Android (navegador)')
  })

  it('diz se é a app instalada', () => {
    expect(nomeDoAparelho(IPHONE, true)).toBe('iPhone (app instalada)')
  })

  it('não falha com um navegador desconhecido', () => {
    expect(nomeDoAparelho('', false)).toBe('Aparelho (navegador)')
  })

  it('o iPhone não é confundido com Mac, apesar de "like Mac OS X"', () => {
    expect(nomeDoAparelho(IPHONE, false)).not.toContain('Mac')
  })
})

describe('descreverVisto', () => {
  const agora = new Date('2026-12-10T12:00:00Z')
  it('escolhe a unidade certa', () => {
    expect(descreverVisto('2026-12-10T11:59:30Z', agora)).toBe('agora mesmo')
    expect(descreverVisto('2026-12-10T11:55:00Z', agora)).toBe('há 5 min')
    expect(descreverVisto('2026-12-10T09:00:00Z', agora)).toBe('há 3 h')
    expect(descreverVisto('2026-12-09T09:00:00Z', agora)).toBe('há 1 dia')
    expect(descreverVisto('2026-12-05T12:00:00Z', agora)).toBe('há 5 dias')
  })

  it('uma data ilegível dá texto vazio; o futuro conta como agora', () => {
    expect(descreverVisto('xx', agora)).toBe('')
    expect(descreverVisto('2026-12-11T12:00:00Z', agora)).toBe('agora mesmo')
  })
})

describe('validarNome', () => {
  it('recusa vazio e demasiado longo', () => {
    expect(validarNome('   ')).not.toBeNull()
    expect(validarNome('x'.repeat(41))).not.toBeNull()
  })
  it('aceita nomes normais', () => {
    expect(validarNome('Paulo')).toBeNull()
    expect(validarNome(' Ana Maria ')).toBeNull()
  })
})

describe('avatares', () => {
  it('cabem no limite da base de dados e não se repetem', () => {
    expect(new Set(AVATARES).size).toBe(AVATARES.length)
    for (const a of AVATARES) expect(a.length).toBeLessThanOrEqual(12)
  })
})

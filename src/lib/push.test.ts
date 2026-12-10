import { describe, expect, it } from 'vitest'
import { chaveParaBytes, linhaDaSubscricao, suporteDeAvisos, type Ambiente } from './push'

const completo: Ambiente = {
  temServiceWorker: true,
  temPushManager: true,
  temNotification: true,
  eIos: false,
  emModoApp: false,
}

describe('suporteDeAvisos', () => {
  it('num navegador normal basta ter o suporte', () => {
    expect(suporteDeAvisos(completo)).toBe('disponivel')
    expect(suporteDeAvisos({ ...completo, temPushManager: false })).toBe('nao-suportado')
    expect(suporteDeAvisos({ ...completo, temServiceWorker: false })).toBe('nao-suportado')
    expect(suporteDeAvisos({ ...completo, temNotification: false })).toBe('nao-suportado')
  })

  it('no iPhone, no Safari, pede para instalar primeiro (mesmo sem PushManager)', () => {
    expect(suporteDeAvisos({ ...completo, eIos: true, temPushManager: false })).toBe('instalar-primeiro')
    expect(suporteDeAvisos({ ...completo, eIos: true })).toBe('instalar-primeiro')
  })

  it('no iPhone, com a app instalada, funciona', () => {
    expect(suporteDeAvisos({ ...completo, eIos: true, emModoApp: true })).toBe('disponivel')
  })

  it('no iPhone instalado mas antigo (sem PushManager) não é suportado', () => {
    expect(suporteDeAvisos({ ...completo, eIos: true, emModoApp: true, temPushManager: false })).toBe(
      'nao-suportado',
    )
  })
})

describe('chaveParaBytes', () => {
  it('converte base64 do endereço web (com - e _) em bytes', () => {
    // "??>>" em base64 normal é "Pz8+Pg==", e em base64url "Pz8-Pg"
    expect([...chaveParaBytes('Pz8-Pg')]).toEqual([63, 63, 62, 62])
    expect([...chaveParaBytes('_-8')]).toEqual([255, 239])
  })

  it('a chave pública do projeto tem 65 bytes e começa em 4', () => {
    const bytes = chaveParaBytes(
      'BKp4t8X1Uy9pnG2LoMeAWb2QmNVnHwBJhRWeb6Lx67eVWIlaoTKIzA_AGuys93uT5S0Alx9IAFBaNw3n4RyYBp0',
    )
    expect(bytes).toHaveLength(65)
    expect(bytes[0]).toBe(4)
  })
})

describe('linhaDaSubscricao', () => {
  it('tira o endereço e as duas chaves', () => {
    expect(
      linhaDaSubscricao({ endpoint: 'https://x', keys: { p256dh: 'a', auth: 'b' } }),
    ).toEqual({ endpoint: 'https://x', p256dh: 'a', auth: 'b' })
  })
  it('recusa subscrições incompletas', () => {
    expect(linhaDaSubscricao({ endpoint: 'https://x' })).toBeNull()
    expect(linhaDaSubscricao({ endpoint: 'https://x', keys: { p256dh: 'a' } })).toBeNull()
    expect(linhaDaSubscricao({ keys: { p256dh: 'a', auth: 'b' } })).toBeNull()
  })
})

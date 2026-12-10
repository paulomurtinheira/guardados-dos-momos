import { describe, expect, it } from 'vitest'
import { chaveDaSessao, eFalhaDeRede, eSessaoMorta, lerSessaoGuardada } from './sessao'

describe('chaveDaSessao', () => {
  it('usa a primeira parte do endereço, como o supabase-js', () => {
    expect(chaveDaSessao('https://abcdef.supabase.co')).toBe('sb-abcdef-auth-token')
  })
})

describe('lerSessaoGuardada', () => {
  const sessao = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'u1' } }

  it('lê uma sessão guardada, mesmo expirada', () => {
    expect(lerSessaoGuardada(JSON.stringify(sessao))?.user.id).toBe('u1')
  })

  it('devolve null sem nada guardado', () => {
    expect(lerSessaoGuardada(null)).toBeNull()
    expect(lerSessaoGuardada('')).toBeNull()
  })

  it('devolve null com lixo', () => {
    expect(lerSessaoGuardada('não é json')).toBeNull()
    expect(lerSessaoGuardada('42')).toBeNull()
    expect(lerSessaoGuardada('null')).toBeNull()
    expect(lerSessaoGuardada(JSON.stringify({ user: { id: 'u1' } }))).toBeNull()
    expect(lerSessaoGuardada(JSON.stringify({ ...sessao, user: {} }))).toBeNull()
  })
})

describe('eFalhaDeRede', () => {
  it('só reconhece a falha de rede do supabase-js', () => {
    expect(eFalhaDeRede({ name: 'AuthRetryableFetchError' })).toBe(true)
    expect(eFalhaDeRede({ name: 'AuthApiError' })).toBe(false)
    expect(eFalhaDeRede(null)).toBe(false)
  })
})

describe('eSessaoMorta', () => {
  it('utilizador apagado ou sessão recusada pelo servidor', () => {
    expect(eSessaoMorta({ status: 403, code: 'user_not_found' })).toBe(true)
    expect(eSessaoMorta({ status: 401 })).toBe(true)
    expect(eSessaoMorta({ code: 'session_not_found' })).toBe(true)
  })

  it('falha de rede, outros erros ou ausência de erro não contam', () => {
    expect(eSessaoMorta({ name: 'AuthRetryableFetchError', status: 0 })).toBe(false)
    expect(eSessaoMorta({ status: 500 })).toBe(false)
    expect(eSessaoMorta(null)).toBe(false)
    expect(eSessaoMorta(undefined)).toBe(false)
  })
})

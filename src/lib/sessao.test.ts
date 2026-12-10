import { describe, expect, it } from 'vitest'
import { chaveDaSessao, eFalhaDeRede, lerSessaoGuardada } from './sessao'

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

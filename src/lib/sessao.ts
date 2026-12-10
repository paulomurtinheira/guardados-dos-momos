// A sessão anónima do Supabase fica guardada no telemóvel (localStorage).
// Estas funções permitem abrir a app sem internet com a sessão já guardada.

import type { Session } from '@supabase/supabase-js'

/** O nome da entrada onde o supabase-js guarda a sessão (é o mesmo que ele usa por defeito). */
export function chaveDaSessao(urlDoProjeto: string): string {
  return `sb-${new URL(urlDoProjeto).hostname.split('.')[0]}-auth-token`
}

/**
 * Lê a sessão guardada, mesmo que o token de acesso já tenha expirado.
 * Devolve null se não houver nada ou se o conteúdo não for uma sessão.
 */
export function lerSessaoGuardada(texto: string | null): Session | null {
  if (!texto) return null
  try {
    const valor: unknown = JSON.parse(texto)
    if (typeof valor !== 'object' || valor === null) return null
    const sessao = valor as Partial<Session>
    const idValido = typeof sessao.user?.id === 'string' && sessao.user.id !== ''
    const temTokens = typeof sessao.access_token === 'string' && typeof sessao.refresh_token === 'string'
    return idValido && temTokens ? (sessao as Session) : null
  } catch {
    return null
  }
}

/**
 * A sessão guardada já não serve: o utilizador foi apagado da base de dados, ou a sessão foi
 * revogada. O servidor responde 401/403 (por exemplo "user_not_found"). Entrar de novo resolve.
 */
export function eSessaoMorta(
  erro: { name?: string; status?: number; code?: string } | null | undefined,
): boolean {
  if (!erro || eFalhaDeRede(erro)) return false
  return (
    erro.status === 401 ||
    erro.status === 403 ||
    erro.code === 'user_not_found' ||
    erro.code === 'session_not_found'
  )
}

/** Uma falha de rede (sem internet), e não uma sessão recusada pelo servidor. */
export function eFalhaDeRede(erro: { name?: string } | null | undefined): boolean {
  return erro?.name === 'AuthRetryableFetchError'
}

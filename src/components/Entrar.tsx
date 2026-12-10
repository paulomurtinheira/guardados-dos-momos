import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { mensagemDeErro } from '../lib/erros'

type Modo = 'entrar' | 'criar'

export function Entrar({ cliente }: { cliente: SupabaseClient }) {
  const [modo, setModo] = useState<Modo>('entrar')
  const [email, setEmail] = useState('')
  const [palavraPasse, setPalavraPasse] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    setAviso(null)
    setAEnviar(true)

    const credenciais = { email: email.trim(), password: palavraPasse }
    const { data, error } =
      modo === 'entrar'
        ? await cliente.auth.signInWithPassword(credenciais)
        : await cliente.auth.signUp(credenciais)

    setAEnviar(false)
    if (error) {
      setErro(mensagemDeErro(error))
    } else if (modo === 'criar' && !data.session) {
      // O projeto Supabase está configurado para pedir confirmação por email
      setAviso('Enviámos-te um email para confirmares a conta. Depois volta aqui e entra.')
      setModo('entrar')
    }
    // Se correu bem com sessão, o useSessao deteta-a e o ecrã muda sozinho
  }

  return (
    <section>
      <h1 className="pagina-titulo">Guardados dos Momos</h1>
      <p className="pagina-subtitulo">
        {modo === 'entrar' ? 'Entra no nosso cantinho.' : 'Cria a tua conta.'}
      </p>

      <form className="formulario" onSubmit={submeter}>
        <label className="campo">
          <span>Email</span>
          <input
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Palavra-passe</span>
          <input
            type="password"
            autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'}
            minLength={6}
            required
            value={palavraPasse}
            onChange={(e) => setPalavraPasse(e.target.value)}
          />
        </label>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}
        {aviso && <p className="aviso">{aviso}</p>}

        <button type="submit" className="botao" disabled={aEnviar}>
          {aEnviar ? 'Um momento…' : modo === 'entrar' ? 'Entrar' : 'Criar conta'}
        </button>
        <button
          type="button"
          className="botao-texto"
          onClick={() => {
            setModo(modo === 'entrar' ? 'criar' : 'entrar')
            setErro(null)
            setAviso(null)
          }}
        >
          {modo === 'entrar' ? 'Ainda não tenho conta' : 'Já tenho conta'}
        </button>
      </form>
    </section>
  )
}

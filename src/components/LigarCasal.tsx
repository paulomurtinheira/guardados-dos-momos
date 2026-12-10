import { useState, type FormEvent } from 'react'
import type { AcoesCasal } from '../hooks/useCasal'

type Modo = 'criar' | 'entrar'

interface LigarCasalProps {
  acoes: AcoesCasal
  aoSair: () => void
}

export function LigarCasal({ acoes, aoSair }: LigarCasalProps) {
  const [modo, setModo] = useState<Modo>('criar')
  const [nome, setNome] = useState('')
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    setAEnviar(true)
    const resultado =
      modo === 'criar' ? await acoes.criarCasal(nome) : await acoes.entrarCasal(codigo, nome)
    setAEnviar(false)
    setErro(resultado) // null quando correu bem: o ecrã muda sozinho
  }

  return (
    <section>
      <h1 className="pagina-titulo">Quase lá</h1>
      <p className="pagina-subtitulo">
        {modo === 'criar'
          ? 'Cria o vosso cantinho e convida a outra pessoa.'
          : 'Entra no cantinho que a outra pessoa criou.'}
      </p>

      <div className="alternar" role="tablist" aria-label="Como queres ligar?">
        <button
          type="button"
          role="tab"
          aria-selected={modo === 'criar'}
          onClick={() => setModo('criar')}
        >
          Criar casal
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={modo === 'entrar'}
          onClick={() => setModo('entrar')}
        >
          Tenho um código
        </button>
      </div>

      <form className="formulario" onSubmit={submeter}>
        <label className="campo">
          <span>O teu nome</span>
          <input
            type="text"
            autoComplete="given-name"
            maxLength={40}
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
          />
        </label>

        {modo === 'entrar' && (
          <label className="campo">
            <span>Código de convite</span>
            <input
              type="text"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              required
              placeholder="XXXXX-XXXXX"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
            />
          </label>
        )}

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button type="submit" className="botao" disabled={aEnviar}>
          {aEnviar ? 'Um momento…' : modo === 'criar' ? 'Criar o nosso casal' : 'Entrar no casal'}
        </button>
        <button type="button" className="botao-texto" onClick={aoSair}>
          Sair da conta
        </button>
      </form>
    </section>
  )
}

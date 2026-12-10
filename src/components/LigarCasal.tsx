import { useState, type FormEvent } from 'react'
import type { AcoesCasal } from '../hooks/useCasal'
import { CodigoCasal } from './CodigoCasal'

type Modo = 'criar' | 'entrar'

/** Primeira vez neste telemóvel: o nome e criar o casal, ou entrar com o código do casal. */
export function LigarCasal({ acoes }: { acoes: AcoesCasal }) {
  const [modo, setModo] = useState<Modo>('criar')
  const [nome, setNome] = useState('')
  const [codigo, setCodigo] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  // Depois de criar o casal, mostrar o código antes de entrar na app
  const [codigoNovo, setCodigoNovo] = useState<string | null>(null)

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    setAEnviar(true)
    if (modo === 'criar') {
      const resultado = await acoes.criarCasal(nome)
      if ('codigo' in resultado) setCodigoNovo(resultado.codigo)
      else setErro(resultado.erro)
    } else {
      setErro(await acoes.entrarCasal(codigo, nome)) // null quando correu bem: o ecrã muda sozinho
    }
    setAEnviar(false)
  }

  if (codigoNovo) {
    return (
      <section>
        <h1 className="pagina-titulo">Guarda este código</h1>
        <p className="pagina-subtitulo">É a chave do vosso cantinho.</p>
        <div className="cartao convite">
          <CodigoCasal codigo={codigoNovo} />
        </div>
        <p className="aviso aviso-codigo">
          Envia-o à outra pessoa e guarda-o também nas tuas notas. Se um dia desinstalares a app,
          é com este código e o teu nome ({nome.trim()}) que recuperas tudo.
        </p>
        <button type="button" className="botao" onClick={() => void acoes.recarregar()}>
          Já guardei, continuar
        </button>
      </section>
    )
  }

  return (
    <section>
      <h1 className="pagina-titulo">Bem-vindos</h1>
      <p className="pagina-subtitulo">
        {modo === 'criar'
          ? 'Diz-nos como te chamas e cria o vosso cantinho.'
          : 'Entra no cantinho que a outra pessoa criou.'}
      </p>

      <div className="alternar" role="tablist" aria-label="Como queres começar?">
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
          <>
            <label className="campo">
              <span>Código do casal</span>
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
            <p className="aviso">
              A recuperar o teu lugar (por exemplo, depois de reinstalar a app)? Escreve o mesmo
              nome que usaste da primeira vez.
            </p>
          </>
        )}

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button type="submit" className="botao" disabled={aEnviar}>
          {aEnviar ? 'Um momento…' : modo === 'criar' ? 'Criar o nosso casal' : 'Entrar no casal'}
        </button>
      </form>
    </section>
  )
}

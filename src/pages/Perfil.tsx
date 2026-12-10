import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { useAparelhos } from '../hooks/useAparelhos'
import { AVATARES, MAX_NOME, descreverVisto, type Aparelho } from '../lib/aparelhos'
import type { Membro } from '../lib/casal'

interface PerfilProps {
  cliente: SupabaseClient
  membros: Membro[]
  /** Id da pessoa que está a usar este aparelho. */
  eu: string | null
  guardarPerfil: (nome: string, avatar: string | null) => Promise<string | null>
  aoVoltar: () => void
}

/** O perfil de cada um (nome e emoji) e os aparelhos onde a pessoa entrou. */
export function Perfil({ cliente, membros, eu, guardarPerfil, aoVoltar }: PerfilProps) {
  const meu = membros.find((m) => m.id === eu)
  const outro = membros.find((m) => m.id !== eu)

  return (
    <section>
      <button type="button" className="botao-texto voltar" onClick={aoVoltar}>
        ← Voltar
      </button>
      <h1 className="pagina-titulo">Perfil</h1>
      <p className="pagina-subtitulo">Quem és tu e onde entraste</p>

      {meu && <FormularioPerfil key={`${meu.nome}|${meu.avatar}`} meu={meu} guardarPerfil={guardarPerfil} />}

      {outro && (
        <div className="cartao conta cor-lilas">
          <span className="cartao-rotulo">O teu par</span>
          <span className="cartao-valor">
            {outro.avatar ? `${outro.avatar} ` : ''}
            {outro.nome}
          </span>
        </div>
      )}

      <Aparelhos cliente={cliente} />
    </section>
  )
}

function FormularioPerfil({
  meu,
  guardarPerfil,
}: {
  meu: Membro
  guardarPerfil: PerfilProps['guardarPerfil']
}) {
  const [nome, setNome] = useState(meu.nome)
  const [avatar, setAvatar] = useState<string | null>(meu.avatar)
  const [erro, setErro] = useState<string | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const [guardado, setGuardado] = useState(false)
  const alterado = nome.trim() !== meu.nome || avatar !== meu.avatar

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    setGuardado(false)
    setAGuardar(true)
    const falha = await guardarPerfil(nome, avatar)
    setAGuardar(false)
    if (falha) return setErro(falha)
    setGuardado(true)
  }

  return (
    <form className="formulario" onSubmit={submeter}>
      <div className="campo">
        <span>O teu emoji</span>
        <div className="avatares" role="radiogroup" aria-label="O teu emoji">
          {AVATARES.map((a) => (
            <button
              key={a}
              type="button"
              role="radio"
              aria-checked={avatar === a}
              className="avatar-opcao"
              onClick={() => {
                setAvatar(avatar === a ? null : a)
                setGuardado(false)
              }}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      <label className="campo">
        <span>O teu nome</span>
        <input
          type="text"
          value={nome}
          maxLength={MAX_NOME}
          autoComplete="off"
          onChange={(e) => {
            setNome(e.target.value)
            setGuardado(false)
          }}
        />
      </label>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}
      {guardado && <p className="aviso">Guardado 💗</p>}
      <button type="submit" className="botao" disabled={aGuardar || !alterado}>
        {aGuardar ? 'A guardar…' : 'Guardar perfil'}
      </button>
    </form>
  )
}

function Aparelhos({ cliente }: { cliente: SupabaseClient }) {
  const [estado, acoes] = useAparelhos(cliente)
  const [erro, setErro] = useState<string | null>(null)
  const [aMudarNome, setAMudarNome] = useState(false)
  const [novoNome, setNovoNome] = useState('')
  const [aConfirmar, setAConfirmar] = useState<string | null>(null)

  if (estado.tipo === 'a-carregar') return <p className="aviso">🤍 A carregar os aparelhos…</p>
  if (estado.tipo === 'erro') {
    return (
      <>
        <p className="mensagem-ecra">{estado.mensagem}</p>
        <button type="button" className="botao" onClick={() => void acoes.recarregar()}>
          Tentar outra vez
        </button>
      </>
    )
  }

  async function mudarNome(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    const falha = await acoes.renomear(novoNome)
    if (falha) return setErro(falha)
    setAMudarNome(false)
  }

  async function tirar(aparelho: Aparelho) {
    setErro(null)
    setAConfirmar(null)
    setErro(await acoes.remover(aparelho))
  }

  return (
    <>
      <h2 className="capitulo-titulo">Os teus aparelhos</h2>
      <p className="aviso">
        Os sítios onde entraste com o teu nome. Se vires algum que já não usas (um telemóvel antigo, por
        exemplo), tira-o da lista.
      </p>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      <ul className="lista-dates">
        {estado.aparelhos.map((a) => (
          <li key={a.id} className={`cartao aparelho${a.este ? ' aparelho-este' : ''}`}>
            <span className="date-titulo">
              {a.nome ?? 'Aparelho sem nome'}
              {a.este && <span className="etiqueta"> · este</span>}
            </span>
            <span className="date-detalhe">
              {a.este ? 'A usar agora' : `Visto ${descreverVisto(a.vistoEm)}`} · entrou em{' '}
              {new Date(a.criadoEm).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' })}
            </span>

            {a.este && !aMudarNome && (
              <div className="presente-acoes">
                <button
                  type="button"
                  className="chip"
                  onClick={() => {
                    setNovoNome(a.nome ?? '')
                    setAMudarNome(true)
                  }}
                >
                  Mudar o nome
                </button>
              </div>
            )}
            {a.este && aMudarNome && (
              <form className="formulario" onSubmit={mudarNome}>
                <input
                  type="text"
                  value={novoNome}
                  maxLength={MAX_NOME}
                  aria-label="Nome deste aparelho"
                  onChange={(e) => setNovoNome(e.target.value)}
                />
                <div className="presente-acoes">
                  <button type="submit" className="chip">
                    Guardar
                  </button>
                  <button type="button" className="chip" onClick={() => setAMudarNome(false)}>
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            {!a.este && aConfirmar !== a.id && (
              <div className="presente-acoes">
                <button type="button" className="chip" onClick={() => setAConfirmar(a.id)}>
                  Tirar da lista
                </button>
              </div>
            )}
            {!a.este && aConfirmar === a.id && (
              <div className="presente-acoes">
                <span className="date-detalhe">Tirar este aparelho?</span>
                <button type="button" className="chip" onClick={() => void tirar(a)}>
                  Sim, tirar
                </button>
                <button type="button" className="chip" onClick={() => setAConfirmar(null)}>
                  Não
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

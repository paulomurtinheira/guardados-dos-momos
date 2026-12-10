import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { useNotas } from '../hooks/useNotas'
import { MAX_TEXTO_NOTA, MAX_TITULO_NOTA, previa, validarNota, type Nota } from '../lib/notas'
import { formatarMomento } from '../lib/texto'

interface NotasProps {
  cliente: SupabaseClient
  aoVoltar?: () => void
}

type Ecra = { tipo: 'lista' } | { tipo: 'formulario'; id: string | null }

export function Notas({ cliente, aoVoltar }: NotasProps) {
  const [estado, acoes] = useNotas(cliente)
  const [ecra, setEcra] = useState<Ecra>({ tipo: 'lista' })

  if (estado.tipo === 'a-carregar') return <p className="mensagem-ecra">🤍 A carregar…</p>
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

  if (ecra.tipo === 'formulario') {
    const atual = ecra.id ? (estado.notas.find((n) => n.id === ecra.id) ?? null) : null
    // A nota foi apagada (por exemplo, pela outra pessoa) enquanto estava aberta
    if (ecra.id && !atual) {
      setEcra({ tipo: 'lista' })
      return null
    }
    return (
      <FormularioNota
        // key: ao trocar de nota, o formulário recomeça com os valores dela
        key={atual?.id ?? 'nova'}
        inicial={atual}
        aoGuardar={async (dados) => {
          const falha = await acoes.guardar(dados, atual ?? undefined)
          if (!falha) setEcra({ tipo: 'lista' })
          return falha
        }}
        aoApagar={
          atual
            ? async () => {
                const falha = await acoes.apagar(atual)
                if (!falha) setEcra({ tipo: 'lista' })
                return falha
              }
            : undefined
        }
        aoCancelar={() => setEcra({ tipo: 'lista' })}
      />
    )
  }

  return (
    <section>
      {aoVoltar && (
        <button type="button" className="botao-texto voltar" onClick={aoVoltar}>
          ← Voltar
        </button>
      )}
      <h1 className="pagina-titulo">Notas</h1>
      <p className="pagina-subtitulo">Ideias, planos e coisas para lembrar</p>

      <button type="button" className="botao botao-novo" onClick={() => setEcra({ tipo: 'formulario', id: null })}>
        + Nova nota
      </button>

      {estado.notas.length === 0 ? (
        <div className="vazio">
          <span className="vazio-icone" aria-hidden="true">
            🗒️
          </span>
          <span>Ainda não há notas. Escrevam a primeira.</span>
        </div>
      ) : (
        <ul className="lista-dates">
          {estado.notas.map((n) => (
            <li key={n.id}>
              <button type="button" className="date-cartao" onClick={() => setEcra({ tipo: 'formulario', id: n.id })}>
                <span className="date-texto">
                  <span className="date-titulo">{n.titulo}</span>
                  <span className="date-detalhe">{previa(n.texto) || 'Sem texto'}</span>
                  <span className="date-detalhe">{formatarMomento(n.atualizadoEm)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

interface FormularioNotaProps {
  inicial: Nota | null
  aoGuardar: (dados: { titulo: string; texto: string }) => Promise<string | null>
  aoApagar?: () => Promise<string | null>
  aoCancelar: () => void
}

function FormularioNota({ inicial, aoGuardar, aoApagar, aoCancelar }: FormularioNotaProps) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '')
  const [texto, setTexto] = useState(inicial?.texto ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [aEnviar, setAEnviar] = useState(false)
  const [aConfirmarApagar, setAConfirmarApagar] = useState(false)

  async function submeter(evento: FormEvent) {
    evento.preventDefault()
    const dados = { titulo, texto }
    const problema = validarNota(dados)
    if (problema) return setErro(problema)
    setErro(null)
    setAEnviar(true)
    const falha = await aoGuardar(dados)
    setAEnviar(false)
    setErro(falha) // null quando correu bem: o ecrã muda sozinho
  }

  return (
    <section>
      <h1 className="pagina-titulo">{inicial ? 'Editar nota' : 'Nova nota'}</h1>
      <p className="pagina-subtitulo">
        {inicial ? 'Se a outra pessoa também a editar, fica a última a guardar.' : 'Os dois podem ler e editar.'}
      </p>

      <form className="formulario" onSubmit={submeter}>
        <label className="campo">
          <span>Nome</span>
          <input
            type="text"
            required
            maxLength={MAX_TITULO_NOTA}
            placeholder="Ideias de viagem"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Texto</span>
          <textarea rows={12} maxLength={MAX_TEXTO_NOTA} value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <button type="submit" className="botao" disabled={aEnviar}>
          {aEnviar ? 'A guardar…' : 'Guardar'}
        </button>
        <button type="button" className="botao-texto" onClick={aoCancelar} disabled={aEnviar}>
          Cancelar
        </button>

        {aoApagar &&
          (aConfirmarApagar ? (
            <button
              type="button"
              className="botao-texto botao-perigo"
              disabled={aEnviar}
              onClick={async () => {
                setAEnviar(true)
                setErro(await aoApagar())
                setAEnviar(false)
              }}
            >
              Tens a certeza? Apagar para sempre
            </button>
          ) : (
            <button type="button" className="botao-texto" onClick={() => setAConfirmarApagar(true)}>
              Apagar esta nota
            </button>
          ))}
      </form>
    </section>
  )
}

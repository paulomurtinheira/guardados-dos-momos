import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { useListas } from '../hooks/useListas'
import { confetti } from '../lib/confetti'
import { MAX_ITEM, MAX_TITULO_LISTA, progresso, type Lista } from '../lib/listas'

interface ListasProps {
  cliente: SupabaseClient
  /** Sem isto não há botão de voltar (quando a página está dentro de um painel). */
  aoVoltar?: () => void
}

export function Listas({ cliente, aoVoltar }: ListasProps) {
  const [estado, acoes] = useListas(cliente)
  const [aberta, setAberta] = useState<string | null>(null)
  const [novoTitulo, setNovoTitulo] = useState('')
  const [novoItem, setNovoItem] = useState('')
  const [titulo, setTitulo] = useState<string | null>(null) // não nulo = a renomear
  const [erro, setErro] = useState<string | null>(null)
  const [aTrabalhar, setATrabalhar] = useState(false)
  const [aConfirmarApagar, setAConfirmarApagar] = useState(false)

  async function correr(acao: () => Promise<string | null>) {
    setErro(null)
    setATrabalhar(true)
    const falha = await acao()
    setATrabalhar(false)
    setErro(falha)
    return falha === null
  }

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

  const lista: Lista | null = aberta ? (estado.listas.find((l) => l.id === aberta) ?? null) : null

  // A lista foi apagada (por exemplo, pela outra pessoa) enquanto estava aberta
  if (aberta && !lista) {
    setAberta(null)
    return null
  }

  if (lista) {
    const { feitos, total } = progresso(lista)

    async function acrescentar(evento: FormEvent) {
      evento.preventDefault()
      if (!lista) return
      if (await correr(() => acoes.acrescentarItem(lista, novoItem))) setNovoItem('')
    }

    return (
      <section>
        <button
          type="button"
          className="botao-texto voltar"
          onClick={() => {
            setAberta(null)
            setErro(null)
            setTitulo(null)
            setAConfirmarApagar(false)
          }}
        >
          ← Voltar
        </button>

        {titulo === null ? (
          <>
            <h1 className="pagina-titulo">{lista.titulo}</h1>
            <p className="pagina-subtitulo">{total === 0 ? 'Ainda vazia' : `${feitos} de ${total} riscados`}</p>
          </>
        ) : (
          <form
            className="formulario"
            onSubmit={async (e) => {
              e.preventDefault()
              if (await correr(() => acoes.renomear(lista, titulo))) setTitulo(null)
            }}
          >
            <label className="campo">
              <span>Nome da lista</span>
              <input type="text" maxLength={MAX_TITULO_LISTA} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
            </label>
            <button type="submit" className="botao" disabled={aTrabalhar}>
              Guardar nome
            </button>
          </form>
        )}

        <form className="adicionar-item" onSubmit={acrescentar}>
          <input
            type="text"
            maxLength={MAX_ITEM}
            placeholder="Acrescentar…"
            aria-label="Novo item"
            value={novoItem}
            onChange={(e) => setNovoItem(e.target.value)}
          />
          <button type="submit" className="chip" disabled={aTrabalhar || novoItem.trim() === ''}>
            +
          </button>
        </form>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        <ul className="itens">
          {lista.itens.map((i) => (
            <li key={i.id} className={i.feito ? 'item-feito' : ''}>
              <button
                type="button"
                className="item-texto"
                aria-pressed={i.feito}
                onClick={(e) => {
                  if (!i.feito) confetti({ x: e.clientX, y: e.clientY })
                  void correr(() => acoes.alternarItem(i))
                }}
              >
                <span className="item-caixa" aria-hidden="true">
                  {i.feito ? '✓' : ''}
                </span>
                {i.texto}
              </button>
              <button
                type="button"
                className="item-tirar"
                aria-label={`Apagar ${i.texto}`}
                onClick={() => void correr(() => acoes.apagarItem(i))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>

        {titulo === null && (
          <button type="button" className="botao-texto" onClick={() => setTitulo(lista.titulo)}>
            Mudar o nome
          </button>
        )}
        {aConfirmarApagar ? (
          <button
            type="button"
            className="botao-texto botao-perigo"
            disabled={aTrabalhar}
            onClick={async () => {
              if (await correr(() => acoes.apagar(lista))) setAberta(null)
            }}
          >
            Tens a certeza? Apagar a lista para sempre
          </button>
        ) : (
          <button type="button" className="botao-texto" onClick={() => setAConfirmarApagar(true)}>
            Apagar esta lista
          </button>
        )}
      </section>
    )
  }

  async function criar(evento: FormEvent) {
    evento.preventDefault()
    setErro(null)
    setATrabalhar(true)
    const resultado = await acoes.criar(novoTitulo)
    setATrabalhar(false)
    if ('erro' in resultado) return setErro(resultado.erro)
    setNovoTitulo('')
    setAberta(resultado.id)
  }

  return (
    <section>
      {aoVoltar && (
        <button type="button" className="botao-texto voltar" onClick={aoVoltar}>
          ← Voltar
        </button>
      )}
      <h1 className="pagina-titulo">Listas</h1>
      <p className="pagina-subtitulo">Compras, filmes, sítios a visitar…</p>

      <form className="adicionar-item" onSubmit={criar}>
        <input
          type="text"
          maxLength={MAX_TITULO_LISTA}
          placeholder="Nova lista (ex.: Filmes para ver)"
          aria-label="Nome da nova lista"
          value={novoTitulo}
          onChange={(e) => setNovoTitulo(e.target.value)}
        />
        <button type="submit" className="chip" disabled={aTrabalhar || novoTitulo.trim() === ''}>
          +
        </button>
      </form>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {estado.listas.length === 0 ? (
        <div className="vazio">
          <span className="vazio-icone" aria-hidden="true">
            📝
          </span>
          <span>Ainda não há listas. Criem a primeira acima.</span>
        </div>
      ) : (
        <ul className="lista-dates">
          {estado.listas.map((l) => {
            const { feitos, total } = progresso(l)
            return (
              <li key={l.id}>
                <button type="button" className="date-cartao" onClick={() => setAberta(l.id)}>
                  <span className="date-texto">
                    <span className="date-titulo">{l.titulo}</span>
                    <span className="date-detalhe">{total === 0 ? 'Vazia' : `${feitos} de ${total} riscados`}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

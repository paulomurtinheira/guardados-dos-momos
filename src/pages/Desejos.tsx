import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { Ecra, Erro, Vazio } from '../components/Ecra'
import { useHoje } from '../hooks/useHoje'
import { useTabela } from '../hooks/useTabela'
import { confetti } from '../lib/confetti'
import { paraIso } from '../lib/datas'
import { mensagemDeErro } from '../lib/erros'
import {
  CATEGORIAS,
  desejoDaLinha,
  emojiDaCategoria,
  porRealizar,
  realizados,
  validarDesejo,
  type CategoriaId,
  type Desejo,
  type LinhaDesejo,
} from '../lib/desejos'
import { formatarData } from '../lib/texto'

export function Desejos({ cliente, aoVoltar }: { cliente: SupabaseClient; aoVoltar?: () => void }) {
  const [estado, acoes] = useTabela<LinhaDesejo, Desejo>(cliente, 'desejos', 'id, titulo, categoria, feito_em, criado_em', desejoDaLinha)
  const hoje = useHoje()
  const [titulo, setTitulo] = useState('')
  const [categoria, setCategoria] = useState<CategoriaId>('viagem')
  const [filtro, setFiltro] = useState<CategoriaId | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const desejos = estado.tipo === 'pronto' ? estado.itens : []
  const filtrar = (ds: Desejo[]) => (filtro ? ds.filter((d) => d.categoria === filtro) : ds)

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const problema = validarDesejo(titulo)
    if (problema) return setErro(problema)
    const falha = await acoes.inserir({ titulo: titulo.trim(), categoria })
    if (falha) return setErro(falha)
    setTitulo('')
  }

  async function feito(d: Desejo) {
    setErro(null)
    setAviso(null)
    const falha = await acoes.atualizar(d.id, { feito_em: paraIso(hoje) })
    if (falha) return setErro(falha)
    confetti()
  }

  async function paraMemoria(d: Desejo) {
    setErro(null)
    setAviso(null)
    if (!d.feitoEm) return
    const { error } = await cliente.from('memorias').insert({ titulo: d.titulo, dia: paraIso(d.feitoEm) })
    if (error) return setErro(mensagemDeErro(error))
    setAviso(`"${d.titulo}" ficou guardado nas Memórias. Podes juntar-lhe fotos lá.`)
  }

  return (
    <Ecra titulo="Desejos" subtitulo="O que queremos viver a dois" aoVoltar={aoVoltar} estado={estado} aoTentar={() => void acoes.recarregar()}>
      <form className="formulario" onSubmit={criar}>
        <label className="campo">
          <span>Novo desejo</span>
          <input type="text" value={titulo} maxLength={80} placeholder="Ver a aurora boreal" onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <div className="alternar" role="radiogroup" aria-label="Categoria">
          {CATEGORIAS.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={categoria === c.id} aria-pressed={categoria === c.id} onClick={() => setCategoria(c.id)}>
              {c.emoji}
            </button>
          ))}
        </div>
        <Erro texto={erro} />
        <button type="submit" className="botao">
          + Acrescentar
        </button>
      </form>
      {aviso && <p className="aviso">{aviso}</p>}

      <div className="alternar" role="group" aria-label="Filtrar">
        <button type="button" aria-pressed={filtro === null} onClick={() => setFiltro(null)}>
          Todos
        </button>
        {CATEGORIAS.map((c) => (
          <button key={c.id} type="button" aria-pressed={filtro === c.id} onClick={() => setFiltro(filtro === c.id ? null : c.id)}>
            {c.emoji}
          </button>
        ))}
      </div>

      {desejos.length === 0 ? (
        <Vazio icone="🌠" texto="Ainda não há desejos. Acrescentem o primeiro." />
      ) : (
        <>
          <ul className="lista-dates">
            {filtrar(porRealizar(desejos)).map((d) => (
              <li key={d.id} className="cartao desejo">
                <span className="date-titulo">
                  {emojiDaCategoria(d.categoria)} {d.titulo}
                </span>
                <div className="presente-acoes">
                  <button type="button" className="chip" onClick={() => void feito(d)}>
                    Já fizemos ✓
                  </button>
                  <button type="button" className="chip" onClick={async () => setErro(await acoes.apagar(d.id))}>
                    Apagar
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {filtrar(realizados(desejos)).length > 0 && <h2 className="capitulo-titulo">Já realizados</h2>}
          <ul className="lista-dates">
            {filtrar(realizados(desejos)).map((d) => (
              <li key={d.id} className="cartao desejo cor-menta">
                <span className="date-titulo">
                  {emojiDaCategoria(d.categoria)} {d.titulo}
                </span>
                <span className="date-detalhe">{d.feitoEm ? formatarData(d.feitoEm) : ''}</span>
                <div className="presente-acoes">
                  <button type="button" className="chip" onClick={() => void paraMemoria(d)}>
                    Guardar como memória
                  </button>
                  <button type="button" className="chip" onClick={async () => setErro(await acoes.apagar(d.id))}>
                    Apagar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Ecra>
  )
}

import type { SupabaseClient } from '@supabase/supabase-js'
import { useState, type FormEvent } from 'react'
import { Ecra, Erro, Vazio } from '../components/Ecra'
import { useHoje } from '../hooks/useHoje'
import { useTabela } from '../hooks/useTabela'
import { lerIso, paraIso } from '../lib/datas'
import {
  colunasSegredo,
  meusSegredos,
  reveladosParaMim,
  segredoDaLinha,
  validarSegredo,
  type LinhaSegredo,
  type Segredo,
} from '../lib/segredos'
import { formatarData } from '../lib/texto'

export function Cofre({ cliente, eu, aoVoltar }: { cliente: SupabaseClient; eu: string | null; aoVoltar?: () => void }) {
  const [estado, acoes] = useTabela<LinhaSegredo, Segredo>(cliente, 'segredos', 'id, dono_id, titulo, texto, revela_em, criado_em', segredoDaLinha)
  const hoje = useHoje()
  const [editar, setEditar] = useState<Segredo | 'novo' | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const segredos = estado.tipo === 'pronto' ? estado.itens : []
  const meus = meusSegredos(segredos, eu)
  const revelados = reveladosParaMim(segredos, eu, hoje)

  if (editar) {
    return (
      <Formulario
        inicial={editar === 'novo' ? null : editar}
        aoCancelar={() => setEditar(null)}
        aoGuardar={async (dados) => {
          const cols = colunasSegredo(dados)
          const falha = editar === 'novo' ? await acoes.inserir(cols) : await acoes.atualizar(editar.id, cols)
          if (!falha) setEditar(null)
          return falha
        }}
      />
    )
  }

  return (
    <Ecra titulo="Cofre" subtitulo="Surpresas que só tu vês (até o dia chegar)" aoVoltar={aoVoltar} estado={estado} aoTentar={() => void acoes.recarregar()}>
      <button type="button" className="botao" onClick={() => setEditar('novo')}>
        + Nova surpresa
      </button>
      <Erro texto={erro} />

      {revelados.length > 0 && <h2 className="capitulo-titulo">Reveladas para ti 🎁</h2>}
      <ul className="lista-dates">
        {revelados.map((s) => (
          <li key={s.id} className="cartao cor-lilas">
            <span className="date-titulo">🎁 {s.titulo}</span>
            {s.texto && <p className="recado-texto">{s.texto}</p>}
          </li>
        ))}
      </ul>

      <h2 className="capitulo-titulo">As tuas surpresas</h2>
      {meus.length === 0 ? (
        <Vazio icone="🔒" texto="Nenhuma surpresa guardada. O teu par não vê nada daqui." />
      ) : (
        <ul className="lista-dates">
          {meus.map((s) => (
            <li key={s.id} className="cartao">
              <span className="date-titulo">🔒 {s.titulo}</span>
              <span className="date-detalhe">
                {s.revelaEm ? `O teu par vê a partir de ${formatarData(s.revelaEm)}` : 'Só tu vês'}
              </span>
              {s.texto && <p className="recado-texto">{s.texto}</p>}
              <div className="presente-acoes">
                <button type="button" className="chip" onClick={() => setEditar(s)}>
                  Editar
                </button>
                <button type="button" className="chip" onClick={async () => setErro(await acoes.apagar(s.id))}>
                  Apagar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Ecra>
  )
}

function Formulario({
  inicial,
  aoCancelar,
  aoGuardar,
}: {
  inicial: Segredo | null
  aoCancelar: () => void
  aoGuardar: (dados: { titulo: string; texto: string; revelaEm: ReturnType<typeof lerIso> }) => Promise<string | null>
}) {
  const [titulo, setTitulo] = useState(inicial?.titulo ?? '')
  const [texto, setTexto] = useState(inicial?.texto ?? '')
  const [dia, setDia] = useState(inicial?.revelaEm ? paraIso(inicial.revelaEm) : '')
  const [erro, setErro] = useState<string | null>(null)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const dados = { titulo, texto, revelaEm: dia ? lerIso(dia) : null }
    const problema = validarSegredo(dados)
    if (problema) return setErro(problema)
    const falha = await aoGuardar(dados)
    if (falha) setErro(falha)
  }

  return (
    <section>
      <h1 className="pagina-titulo">{inicial ? 'Editar surpresa' : 'Nova surpresa'}</h1>
      <p className="pagina-subtitulo">Só tu vês, a não ser que escolhas um dia para revelar.</p>
      <form className="formulario" onSubmit={guardar}>
        <label className="campo">
          <span>Nome</span>
          <input type="text" value={titulo} maxLength={80} placeholder="Jantar surpresa de aniversário" onChange={(e) => setTitulo(e.target.value)} />
        </label>
        <label className="campo">
          <span>Planos e ideias</span>
          <textarea rows={6} maxLength={3000} value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <label className="campo">
          <span>Mostrar ao meu par no dia (opcional)</span>
          <input type="date" value={dia} onChange={(e) => setDia(e.target.value)} />
        </label>
        <Erro texto={erro} />
        <button type="submit" className="botao">
          Guardar
        </button>
        <button type="button" className="botao-texto" onClick={aoCancelar}>
          Cancelar
        </button>
      </form>
    </section>
  )
}

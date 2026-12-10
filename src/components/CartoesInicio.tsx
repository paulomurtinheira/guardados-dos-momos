import type { SupabaseClient } from '@supabase/supabase-js'
import { useTabela, itensOuVazio } from '../hooks/useTabela'
import { cartaDaLinha, porLer, type Carta, type LinhaCarta } from '../lib/cartas'
import { contagemDaLinha, descreverFalta, diasAte, porVir, type Contagem, type LinhaContagem } from '../lib/contagens'
import { compararDias, lerIso, type Dia } from '../lib/datas'
import type { DateCasal, EstadoDate } from '../lib/dates'
import { humorDaLinha, humorDoDia, type Humor, type LinhaHumor } from '../lib/humor'
import type { Memoria } from '../lib/memorias'
import type { Destino } from '../lib/navegacao'
import { nesteDia } from '../lib/nesteDia'
import { perguntaDoDia, respostaDaLinha, type LinhaResposta, type Resposta } from '../lib/perguntas'
import type { Membro } from '../lib/casal'
import { plural } from '../lib/texto'

interface Base {
  cliente: SupabaseClient
  hoje: Dia
  aoAbrir: (destino: Destino) => void
}

/** "Neste dia, há N anos": memórias e dates do mesmo dia em anos anteriores. */
export function CartaoNesteDia({ cliente, hoje }: Pick<Base, 'cliente' | 'hoje'>) {
  const [memorias] = useTabela<{ id: string; titulo: string; dia: string }, Memoria>(cliente, 'memorias', 'id, titulo, dia', (l) => {
    const dia = lerIso(l.dia)
    return dia ? { id: l.id, titulo: l.titulo, texto: null, dia, criadoEm: '', fotos: [] } : null
  })
  const [dates] = useTabela<{ id: string; titulo: string; estado: EstadoDate; quando: string | null }, DateCasal>(cliente, 'dates', 'id, titulo, estado, quando', (l) => ({
    id: l.id,
    titulo: l.titulo,
    local: null,
    nota: null,
    estado: l.estado,
    quando: l.quando ? lerIso(l.quando) : null,
    foto: null,
    criadoEm: '',
  }))
  const lembrancas = nesteDia(itensOuVazio(memorias), itensOuVazio(dates), hoje)
  if (lembrancas.length === 0) return null

  return (
    <div className="cartao cor-rosa tilt-esq neste-dia">
      <span className="cartao-rotulo">📅 Neste dia</span>
      {lembrancas.slice(0, 3).map((l) => (
        <span key={`${l.tipo}${l.id}`} className="cartao-valor">
          Há {l.anos} {plural(l.anos, 'ano', 'anos')}: {l.titulo}
        </span>
      ))}
    </div>
  )
}

/** As contagens decrescentes mais próximas. */
export function CartaoContagens({ cliente, hoje, aoAbrir }: Base) {
  const [estado] = useTabela<LinhaContagem, Contagem>(cliente, 'contagens', 'id, titulo, dia, emoji', contagemDaLinha)
  const proximas = porVir(itensOuVazio(estado), hoje).slice(0, 2)
  if (proximas.length === 0) return null

  return (
    <button type="button" className="cartao cor-menta tilt-dir cartao-botao" onClick={() => aoAbrir({ separador: 'organizar', painel: 'contagens' })}>
      <span className="cartao-rotulo">⏳ A contar os dias</span>
      {proximas.map((c) => (
        <span key={c.id} className="cartao-valor">
          {c.emoji ?? '⏳'} {c.titulo}: {descreverFalta(diasAte(c, hoje))}
        </span>
      ))}
    </button>
  )
}

/** O humor de hoje e a pergunta do dia, lado a lado. */
export function CartaoHoje({ cliente, hoje, aoAbrir, membros, eu }: Base & { membros: Membro[]; eu: string | null }) {
  const [humores] = useTabela<LinhaHumor, Humor>(cliente, 'humores', 'id, membro_id, dia, emoji, nota', humorDaLinha)
  const [respostas] = useTabela<LinhaResposta, Resposta>(cliente, 'respostas', 'id, membro_id, dia, pergunta, texto', respostaDaLinha)
  const outro = membros.find((m) => m.id !== eu)
  const meuHumor = humorDoDia(itensOuVazio(humores), eu, hoje)
  const humorDele = humorDoDia(itensOuVazio(humores), outro?.id ?? null, hoje)
  const deHoje = itensOuVazio(respostas).filter((r) => compararDias(r.dia, hoje) === 0)
  const respondi = deHoje.some((r) => r.membroId === eu)
  const respondeu = deHoje.some((r) => r.membroId !== eu)

  return (
    <div className="cartoes-hoje">
      <button type="button" className="cartao cor-amarelo cartao-botao" onClick={() => aoAbrir({ separador: 'nos', painel: 'humor' })}>
        <span className="cartao-rotulo">Humor de hoje</span>
        <span className="cartao-valor">
          {meuHumor ? meuHumor.emoji : '🙂?'} {outro && humorDele ? ` ${outro.nome} ${humorDele.emoji}` : ''}
        </span>
        <span className="cartao-detalhe">{meuHumor ? 'Toca para mudar' : 'Como estás?'}</span>
      </button>
      <button type="button" className="cartao cor-lilas cartao-botao" onClick={() => aoAbrir({ separador: 'nos', painel: 'pergunta' })}>
        <span className="cartao-rotulo">Pergunta do dia</span>
        <span className="cartao-valor">{respondi ? '✓' : '💭'}</span>
        <span className="cartao-detalhe">
          {respondi ? (respondeu ? 'Vê as respostas' : 'À espera do teu par') : respondeu ? 'O teu par já respondeu!' : perguntaDoDia(hoje).slice(0, 28) + '…'}
        </span>
      </button>
    </div>
  )
}

/** Aviso de cartas novas por ler. */
export function CartaoCartas({ cliente, hoje, aoAbrir, eu }: Base & { eu: string | null }) {
  const [estado] = useTabela<LinhaCarta, Carta>(cliente, 'cartas', 'id, de_id, titulo, texto, abre_em, lida_em, criado_em', cartaDaLinha)
  const novas = porLer(itensOuVazio(estado), eu, hoje)
  if (novas.length === 0) return null

  return (
    <button type="button" className="cartao recado-novo cartao-botao" onClick={() => aoAbrir({ separador: 'nos', painel: 'cartas' })}>
      <span className="cartao-rotulo">💌 {novas.length === 1 ? 'Tens uma carta nova' : `Tens ${novas.length} cartas novas`}</span>
      <span className="cartao-valor">{novas[0].titulo}</span>
      <span className="cartao-detalhe">Toca para abrir</span>
    </button>
  )
}

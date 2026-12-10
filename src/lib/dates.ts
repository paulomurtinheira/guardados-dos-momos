import { compararDias, lerIso, paraIso, type Dia } from './datas'

export type EstadoDate = 'ideia' | 'marcado' | 'feito'

export interface DateCasal {
  id: string
  titulo: string
  local: string | null
  nota: string | null
  estado: EstadoDate
  /** Dia marcado (estado "marcado") ou dia em que foi (estado "feito"). */
  quando: Dia | null
  /** Caminho da foto no armazenamento. */
  foto: string | null
  criadoEm: string
}

/** Linha da tabela `dates` tal como chega da base de dados. */
export interface LinhaDate {
  id: string
  titulo: string
  local: string | null
  nota: string | null
  estado: EstadoDate
  quando: string | null
  foto: string | null
  criado_em: string
}

export function dateDaLinha(linha: LinhaDate): DateCasal {
  return {
    id: linha.id,
    titulo: linha.titulo,
    local: linha.local,
    nota: linha.nota,
    estado: linha.estado,
    quando: linha.quando ? lerIso(linha.quando) : null,
    foto: linha.foto,
    criadoEm: linha.criado_em,
  }
}

/** O que a pessoa escreve no formulário. */
export interface DadosDate {
  titulo: string
  local: string
  nota: string
  estado: EstadoDate
  quando: Dia | null
}

/** Devolve a mensagem do primeiro problema, ou null se está tudo bem. */
export function validarDate(dados: DadosDate, hoje: Dia): string | null {
  if (dados.titulo.trim() === '') return 'Escreve o nome do date.'
  if (dados.estado !== 'ideia' && !dados.quando) return 'Escolhe o dia.'
  if (dados.estado === 'feito' && dados.quando && compararDias(dados.quando, hoje) > 0) {
    return 'Um date que já fizeram não pode estar no futuro.'
  }
  return null
}

/** As colunas a guardar na base de dados. Textos vazios ficam sem valor. */
export function colunasParaGuardar(dados: DadosDate) {
  const vazioParaNulo = (texto: string) => (texto.trim() === '' ? null : texto.trim())
  return {
    titulo: dados.titulo.trim(),
    local: vazioParaNulo(dados.local),
    nota: vazioParaNulo(dados.nota),
    estado: dados.estado,
    // uma ideia ainda não tem dia
    quando: dados.estado === 'ideia' || !dados.quando ? null : paraIso(dados.quando),
  }
}

/** Marcados primeiro (do mais próximo para o mais longe), depois as ideias (as mais novas primeiro). */
export function proximos(dates: DateCasal[]): DateCasal[] {
  const marcados = dates
    .filter((d) => d.estado === 'marcado' && d.quando)
    .sort((a, b) => compararDias(a.quando!, b.quando!))
  const ideias = dates
    .filter((d) => d.estado === 'ideia')
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
  return [...marcados, ...ideias]
}

/** Os que já fizeram, do mais recente para o mais antigo. */
export function feitos(dates: DateCasal[]): DateCasal[] {
  return dates
    .filter((d) => d.estado === 'feito')
    .sort((a, b) => {
      const porDia = a.quando && b.quando ? compararDias(b.quando, a.quando) : 0
      return porDia !== 0 ? porDia : b.criadoEm.localeCompare(a.criadoEm)
    })
}

// Datas de calendário (sem horas). Trabalhar com {ano, mes, dia} em vez de Date
// evita erros de fuso horário e de mudança de hora ao contar dias.

export interface Dia {
  ano: number
  mes: number // 1 a 12
  dia: number
}

const MS_POR_DIA = 86_400_000

const emMs = (d: Dia) => Date.UTC(d.ano, d.mes - 1, d.dia)

export function diaDeHoje(agora: Date = new Date()): Dia {
  return { ano: agora.getFullYear(), mes: agora.getMonth() + 1, dia: agora.getDate() }
}

/** Lê "AAAA-MM-DD" (formato do input type="date"). Devolve null se for inválida. */
export function lerIso(iso: string): Dia | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!partes) return null
  const d: Dia = { ano: Number(partes[1]), mes: Number(partes[2]), dia: Number(partes[3]) }
  // Date.UTC "corrige" datas impossíveis (30 de fevereiro vira março): rejeitá-las
  const t = new Date(emMs(d))
  const valida =
    t.getUTCFullYear() === d.ano && t.getUTCMonth() === d.mes - 1 && t.getUTCDate() === d.dia
  return valida ? d : null
}

export function paraIso(d: Dia): string {
  const dois = (n: number) => String(n).padStart(2, '0')
  return `${String(d.ano).padStart(4, '0')}-${dois(d.mes)}-${dois(d.dia)}`
}

/** Negativo se a vem antes de b, zero se forem o mesmo dia. */
export function compararDias(a: Dia, b: Dia): number {
  return emMs(a) - emMs(b)
}

export function diasEntre(de: Dia, ate: Dia): number {
  return Math.round((emMs(ate) - emMs(de)) / MS_POR_DIA)
}

function ultimoDiaDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate()
}

/**
 * Soma meses mantendo o dia. Se o mês de destino for mais curto, usa o último
 * dia dele (31 de janeiro + 1 mês = 28 ou 29 de fevereiro).
 */
export function somarMeses(d: Dia, meses: number): Dia {
  const total = d.ano * 12 + (d.mes - 1) + meses
  const ano = Math.floor(total / 12)
  const mes = (total % 12) + 1
  return { ano, mes, dia: Math.min(d.dia, ultimoDiaDoMes(ano, mes)) }
}

/** Meses inteiros já passados desde `inicio` (0 se `hoje` ainda não chegou ao primeiro mês). */
export function mesesCompletos(inicio: Dia, hoje: Dia): number {
  let meses = (hoje.ano - inicio.ano) * 12 + (hoje.mes - inicio.mes)
  if (compararDias(somarMeses(inicio, meses), hoje) > 0) meses--
  return Math.max(meses, 0)
}

export interface Duracao {
  anos: number
  meses: number
  dias: number
}

export function decompor(inicio: Dia, hoje: Dia): Duracao {
  const total = mesesCompletos(inicio, hoje)
  return {
    anos: Math.floor(total / 12),
    meses: total % 12,
    dias: Math.max(diasEntre(somarMeses(inicio, total), hoje), 0),
  }
}

export interface ProximoMesversario {
  /** Quantos meses se completam nessa data (12 = 1 ano). */
  n: number
  data: Dia
  /** 0 se for hoje. */
  diasAte: number
}

export function proximoMesversario(inicio: Dia, hoje: Dia): ProximoMesversario {
  const completos = mesesCompletos(inicio, hoje)
  const eHoje = completos >= 1 && compararDias(somarMeses(inicio, completos), hoje) === 0
  const n = eHoje ? completos : completos + 1
  const data = somarMeses(inicio, n)
  return { n, data, diasAte: diasEntre(hoje, data) }
}

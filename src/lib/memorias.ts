import { compararDias, lerIso, paraIso, type Dia } from './datas'

/** Fotos por memória. O esquema da base de dados impõe o mesmo limite. */
export const MAX_FOTOS = 6

export interface FotoMemoria {
  id: string
  /** Caminho do ficheiro no armazenamento. */
  caminho: string
  ordem: number
}

export interface Memoria {
  id: string
  titulo: string
  texto: string | null
  dia: Dia
  criadoEm: string
  fotos: FotoMemoria[]
}

/** Linhas das tabelas `memorias` e `memoria_fotos` tal como chegam da base de dados. */
export interface LinhaMemoria {
  id: string
  titulo: string
  texto: string | null
  dia: string
  criado_em: string
}

export interface LinhaFotoMemoria {
  id: string
  memoria_id: string
  caminho: string
  ordem: number
}

/** Junta cada memória às suas fotos (por ordem). Linhas com um dia ilegível são ignoradas. */
export function memoriasDasLinhas(memorias: LinhaMemoria[], fotos: LinhaFotoMemoria[]): Memoria[] {
  const fotosPorMemoria = new Map<string, FotoMemoria[]>()
  for (const f of fotos) {
    const lista = fotosPorMemoria.get(f.memoria_id) ?? []
    lista.push({ id: f.id, caminho: f.caminho, ordem: f.ordem })
    fotosPorMemoria.set(f.memoria_id, lista)
  }
  const resultado: Memoria[] = []
  for (const m of memorias) {
    const dia = lerIso(m.dia)
    if (!dia) continue
    resultado.push({
      id: m.id,
      titulo: m.titulo,
      texto: m.texto,
      dia,
      criadoEm: m.criado_em,
      fotos: (fotosPorMemoria.get(m.id) ?? []).sort((a, b) => a.ordem - b.ordem),
    })
  }
  return resultado
}

/** O que a pessoa escreve no formulário. */
export interface DadosMemoria {
  titulo: string
  texto: string
  dia: Dia | null
}

/** Devolve a mensagem do primeiro problema, ou null se está tudo bem. */
export function validarMemoria(dados: DadosMemoria, hoje: Dia): string | null {
  if (dados.titulo.trim() === '') return 'Dá um nome a esta memória.'
  if (!dados.dia) return 'Escolhe o dia.'
  if (compararDias(dados.dia, hoje) > 0) return 'Uma memória não pode ser do futuro.'
  return null
}

/** As colunas a guardar na base de dados. Só se chama depois de `validarMemoria`. */
export function colunasMemoria(dados: DadosMemoria) {
  return {
    titulo: dados.titulo.trim(),
    texto: dados.texto.trim() === '' ? null : dados.texto.trim(),
    dia: dados.dia ? paraIso(dados.dia) : '',
  }
}

/** Do mais recente para o mais antigo; no mesmo dia, a criada mais tarde primeiro. */
export function ordenarMemorias(memorias: Memoria[]): Memoria[] {
  return [...memorias].sort((a, b) => compararDias(b.dia, a.dia) || b.criadoEm.localeCompare(a.criadoEm))
}

export interface CapituloMes {
  /** "2026-12": serve de chave. */
  chave: string
  /** "dezembro de 2026" */
  titulo: string
  memorias: Memoria[]
}

const formatoMes = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' })

export function tituloDoMes(dia: Dia): string {
  return formatoMes.format(new Date(dia.ano, dia.mes - 1, 1))
}

/** O livro: um capítulo por mês, do mais recente para o mais antigo. */
export function agruparPorMes(memorias: Memoria[]): CapituloMes[] {
  const capitulos: CapituloMes[] = []
  for (const m of ordenarMemorias(memorias)) {
    const chave = `${m.dia.ano}-${String(m.dia.mes).padStart(2, '0')}`
    const ultimo = capitulos[capitulos.length - 1]
    if (ultimo && ultimo.chave === chave) {
      ultimo.memorias.push(m)
    } else {
      capitulos.push({ chave, titulo: tituloDoMes(m.dia), memorias: [m] })
    }
  }
  return capitulos
}

/** Dias do mês (28 a 31). */
export function diasDoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate()
}

/**
 * A grelha de um mês para o calendário: semanas de segunda a domingo, com `null` nas casas
 * antes do dia 1 e depois do último dia.
 */
export function grelhaDoMes(ano: number, mes: number): Array<Array<number | null>> {
  const antes = (new Date(Date.UTC(ano, mes - 1, 1)).getUTCDay() + 6) % 7 // segunda = 0
  const casas: Array<number | null> = [
    ...Array<null>(antes).fill(null),
    ...Array.from({ length: diasDoMes(ano, mes) }, (_, i) => i + 1),
  ]
  while (casas.length % 7 !== 0) casas.push(null)
  const semanas: Array<Array<number | null>> = []
  for (let i = 0; i < casas.length; i += 7) semanas.push(casas.slice(i, i + 7))
  return semanas
}

/** As memórias de um mês, por dia do mês. */
export function memoriasDoMesPorDia(memorias: Memoria[], ano: number, mes: number): Map<number, Memoria[]> {
  const porDia = new Map<number, Memoria[]>()
  for (const m of ordenarMemorias(memorias)) {
    if (m.dia.ano !== ano || m.dia.mes !== mes) continue
    porDia.set(m.dia.dia, [...(porDia.get(m.dia.dia) ?? []), m])
  }
  return porDia
}

/** Quantas fotos ainda se podem acrescentar. */
export function fotosQueFaltam(jaTem: number): number {
  return Math.max(0, MAX_FOTOS - jaTem)
}

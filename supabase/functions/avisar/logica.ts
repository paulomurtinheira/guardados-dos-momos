// Lógica da função "avisar": decide quem recebe que aviso. Não toca na rede nem na base de dados:
// quem a chama (index.ts, ou os testes) dá-lhe a `Base` e o `enviar`.
//
// A função é pública (qualquer um pode chamá-la), por isso NUNCA confia no que vem no pedido:
// recebe só o tipo e o id, e lê tudo o resto da base de dados. Cada aviso é enviado uma vez só
// (a chave fica guardada em avisos_enviados), por isso repetir o pedido não faz nada.

export interface Aviso {
  titulo: string
  corpo: string
  /** Avisos com a mesma etiqueta substituem-se no ecrã em vez de se acumularem. */
  etiqueta: string
}

export interface Subscricao {
  id: string
  endpoint: string
  p256dh: string
  auth: string
  novidades: boolean
}

export interface Membro {
  id: string
  nome: string
  casal_id: string
}

export type Linha = Record<string, string | null>

export type ResultadoEnvio = 'ok' | 'expirada' | 'falhou'

/** O que a função precisa de ler e escrever na base de dados. */
export interface Base {
  /** Uma linha de uma tabela, ou null. `campos` é a lista de colunas. */
  linha: (tabela: string, id: string, campos: string) => Promise<Linha | null>
  membrosDoCasal: (casalId: string) => Promise<Membro[]>
  subscricoesDe: (membroIds: string[]) => Promise<Array<Subscricao & { membro_id: string }>>
  casaisComNamoro: () => Promise<Array<{ id: string; namoro: string }>>
  datesMarcadosEm: (iso: string) => Promise<Array<{ id: string; casal_id: string; titulo: string }>>
  /** Regista que este aviso vai ser enviado. false se já tinha sido registado. */
  reservar: (chave: string) => Promise<boolean>
  esquecerSubscricao: (id: string) => Promise<void>
}

export type Enviar = (sub: Subscricao, aviso: Aviso) => Promise<ResultadoEnvio>

export interface Relatorio {
  erro?: string
  /** Porque não se enviou nada (por exemplo, já tinha sido enviado). */
  motivo?: string
  enviados: number
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Corta o texto para caber num aviso, sem partir emojis a meio. */
export function curto(texto: string, max: number): string {
  const limpo = texto.replace(/\s+/g, ' ').trim()
  const letras = [...limpo]
  return letras.length <= max ? limpo : `${letras.slice(0, max - 1).join('').trimEnd()}…`
}

interface Hoje {
  iso: string
  ano: number
  mes: number
  dia: number
  /** Hora em Lisboa (0 a 23). */
  hora: number
}

/** A data e a hora de agora em Lisboa (os avisos diários seguem o relógio de lá). */
export function hojeEmLisboa(agora: Date): Hoje {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Lisbon',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(agora)
  const valor = (tipo: string) => Number(partes.find((p) => p.type === tipo)?.value)
  const ano = valor('year')
  const mes = valor('month')
  const dia = valor('day')
  const dois = (n: number) => String(n).padStart(2, '0')
  return { iso: `${ano}-${dois(mes)}-${dois(dia)}`, ano, mes, dia, hora: valor('hour') }
}

/**
 * Quantos meses de namoro se completam hoje, ou null se hoje não for dia de mesversário.
 * Se o mês for mais curto que o dia (namoro a 31, mês de 30), conta o último dia do mês.
 */
export function mesversarioHoje(namoroIso: string, hoje: Pick<Hoje, 'ano' | 'mes' | 'dia'>): number | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(namoroIso)
  if (!partes) return null
  const [ano, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])]
  const meses = (hoje.ano - ano) * 12 + (hoje.mes - mes)
  if (meses < 1) return null
  const ultimoDia = new Date(Date.UTC(hoje.ano, hoje.mes, 0)).getUTCDate()
  return Math.min(dia, ultimoDia) === hoje.dia ? meses : null
}

export function avisoDeMesversario(meses: number, nomes: string[]): Aviso {
  const juntos = nomes.join(' & ')
  const anos = meses / 12
  return Number.isInteger(anos)
    ? { titulo: `💗 ${anos === 1 ? '1 ano' : `${anos} anos`} juntos!`, corpo: juntos, etiqueta: 'mesversario' }
    : { titulo: `💗 Hoje fazem ${meses} meses!`, corpo: juntos, etiqueta: 'mesversario' }
}

interface RegraEvento {
  tabela: string
  /** Coluna com quem fez a coisa; o aviso vai para a outra pessoa. */
  autor: string
  campos: string
  /** Se true, só vai para quem não desligou as "novidades". Os recados vão sempre. */
  novidade: boolean
  aviso: (linha: Linha, nome: string) => Omit<Aviso, 'etiqueta'>
}

const aspas = (texto: string | null) => `“${curto(texto ?? '', 60)}”`

const EVENTOS: Record<string, RegraEvento> = {
  recado: {
    tabela: 'recados',
    autor: 'de_id',
    campos: 'id,casal_id,de_id,texto',
    novidade: false,
    aviso: (l, nome) => ({ titulo: `💌 ${nome}`, corpo: curto(l.texto ?? '', 140) }),
  },
  memoria: {
    tabela: 'memorias',
    autor: 'criado_por',
    campos: 'id,casal_id,criado_por,titulo',
    novidade: true,
    aviso: (l, nome) => ({ titulo: '📖 Memória nova', corpo: `${nome} guardou ${aspas(l.titulo)}` }),
  },
  date: {
    tabela: 'dates',
    autor: 'criado_por',
    campos: 'id,casal_id,criado_por,titulo',
    novidade: true,
    aviso: (l, nome) => ({ titulo: '🎟️ Date novo', corpo: `${nome} acrescentou ${aspas(l.titulo)}` }),
  },
  presente: {
    tabela: 'presentes',
    autor: 'dono_id',
    campos: 'id,casal_id,dono_id,titulo',
    novidade: true,
    aviso: (l, nome) => ({ titulo: '🎁 Ideia de presente', corpo: `${nome} acrescentou ${aspas(l.titulo)}` }),
  },
  nota: {
    tabela: 'notas',
    autor: 'criado_por',
    campos: 'id,casal_id,criado_por,titulo',
    novidade: true,
    aviso: (l, nome) => ({ titulo: '🗒️ Nota nova', corpo: `${nome} escreveu ${aspas(l.titulo)}` }),
  },
}

/** Envia o aviso a estas subscrições e esquece as que já não existem. Devolve quantas chegaram. */
async function enviarA(subs: Subscricao[], aviso: Aviso, enviar: Enviar, base: Base): Promise<number> {
  let enviados = 0
  for (const sub of subs) {
    const resultado = await enviar(sub, aviso)
    if (resultado === 'ok') enviados++
    // O telemóvel desligou os avisos ou desinstalou a app: já não vale a pena guardar
    else if (resultado === 'expirada') await base.esquecerSubscricao(sub.id)
  }
  return enviados
}

async function tratarEvento(tipo: string, id: unknown, base: Base, enviar: Enviar): Promise<Relatorio> {
  const regra = EVENTOS[tipo]
  if (!regra) return { erro: 'tipo_invalido', enviados: 0 }
  if (typeof id !== 'string' || !UUID.test(id)) return { erro: 'id_invalido', enviados: 0 }

  const linha = await base.linha(regra.tabela, id, regra.campos)
  if (!linha?.casal_id) return { motivo: 'nao_encontrado', enviados: 0 }
  if (!(await base.reservar(`${tipo}:${id}`))) return { motivo: 'repetido', enviados: 0 }

  const membros = await base.membrosDoCasal(linha.casal_id)
  const autor = membros.find((m) => m.id === linha[regra.autor])
  const destinatarios = membros.filter((m) => m.id !== autor?.id)
  const subs = await base.subscricoesDe(destinatarios.map((m) => m.id))
  const querem = subs.filter((s) => !regra.novidade || s.novidades)

  const { titulo, corpo } = regra.aviso(linha, autor?.nome ?? 'Alguém')
  return { enviados: await enviarA(querem, { titulo, corpo, etiqueta: `${tipo}-${id}` }, enviar, base) }
}

/** Os avisos de todos os dias: mesversário e lembrete de dates marcados para hoje. */
async function tratarDiario(agora: Date, base: Base, enviar: Enviar): Promise<Relatorio> {
  const hoje = hojeEmLisboa(agora)
  // Chamar a meio da noite não acorda ninguém: só se envia a partir das 8h em Lisboa
  if (hoje.hora < 8) return { motivo: 'cedo_demais', enviados: 0 }

  let enviados = 0

  for (const casal of await base.casaisComNamoro()) {
    const meses = mesversarioHoje(casal.namoro, hoje)
    if (meses === null || !(await base.reservar(`mes:${casal.id}:${hoje.iso}`))) continue
    const membros = await base.membrosDoCasal(casal.id)
    const subs = await base.subscricoesDe(membros.map((m) => m.id))
    enviados += await enviarA(subs, avisoDeMesversario(meses, membros.map((m) => m.nome)), enviar, base)
  }

  for (const date of await base.datesMarcadosEm(hoje.iso)) {
    if (!(await base.reservar(`lembrete:${date.id}:${hoje.iso}`))) continue
    const membros = await base.membrosDoCasal(date.casal_id)
    const subs = await base.subscricoesDe(membros.map((m) => m.id))
    const aviso = { titulo: '🎟️ Hoje há date!', corpo: curto(date.titulo, 100), etiqueta: `lembrete-${date.id}` }
    enviados += await enviarA(subs, aviso, enviar, base)
  }

  return { enviados }
}

/** Ponto de entrada: o corpo do pedido é {"tipo": "...", "id": "..."} ou {"tipo": "diario"}. */
export async function tratarPedido(
  pedido: unknown,
  base: Base,
  enviar: Enviar,
  agora: Date = new Date(),
): Promise<Relatorio> {
  const { tipo, id } = (typeof pedido === 'object' && pedido !== null ? pedido : {}) as {
    tipo?: unknown
    id?: unknown
  }
  if (tipo === 'diario') return tratarDiario(agora, base, enviar)
  if (typeof tipo === 'string' && Object.hasOwn(EVENTOS, tipo)) return tratarEvento(tipo, id, base, enviar)
  return { erro: 'tipo_invalido', enviados: 0 }
}

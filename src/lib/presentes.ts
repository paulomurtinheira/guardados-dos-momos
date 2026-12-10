export interface Presente {
  id: string
  /** Quem quer receber o presente. */
  donoId: string
  titulo: string
  link: string | null
  nota: string | null
  recebido: boolean
  criadoEm: string
}

/** Linha da tabela `presentes` tal como chega da base de dados. */
export interface LinhaPresente {
  id: string
  dono_id: string
  titulo: string
  link: string | null
  nota: string | null
  recebido_em: string | null
  criado_em: string
}

export function presenteDaLinha(linha: LinhaPresente): Presente {
  return {
    id: linha.id,
    donoId: linha.dono_id,
    titulo: linha.titulo,
    link: linha.link,
    nota: linha.nota,
    recebido: linha.recebido_em !== null,
    criadoEm: linha.criado_em,
  }
}

/** O que a pessoa escreve no formulário. */
export interface DadosPresente {
  titulo: string
  link: string
  nota: string
}

export type ResultadoLink = { ok: true; link: string | null } | { ok: false }

/**
 * Limpa o link que a pessoa colou. Vazio fica sem link; sem "https://" acrescenta-se.
 * Só se aceitam endereços http(s): nunca "javascript:" ou outros.
 */
export function normalizarLink(texto: string): ResultadoLink {
  const limpo = texto.trim()
  if (limpo === '') return { ok: true, link: null }
  const comProtocolo = /^[a-z][a-z0-9+.-]*:/i.test(limpo) ? limpo : `https://${limpo}`
  if (comProtocolo.length > 500) return { ok: false }
  try {
    const url = new URL(comProtocolo)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false }
    if (!url.hostname.includes('.')) return { ok: false }
    return { ok: true, link: comProtocolo }
  } catch {
    return { ok: false }
  }
}

/** Devolve a mensagem do primeiro problema, ou null se está tudo bem. */
export function validarPresente(dados: DadosPresente): string | null {
  if (dados.titulo.trim() === '') return 'Escreve o que gostavas de receber.'
  if (!normalizarLink(dados.link).ok) return 'Esse link não parece certo. Cola o endereço da página.'
  return null
}

/** As colunas a guardar na base de dados. Textos vazios ficam sem valor. */
export function colunasPresente(dados: DadosPresente) {
  const resultado = normalizarLink(dados.link)
  return {
    titulo: dados.titulo.trim(),
    link: resultado.ok ? resultado.link : null,
    nota: dados.nota.trim() === '' ? null : dados.nota.trim(),
  }
}

/** "www.loja.pt/produto?x=1" -> "loja.pt". Para mostrar no lugar do link comprido. */
export function nomeDoSite(link: string): string {
  try {
    return new URL(link).hostname.replace(/^www\./, '')
  } catch {
    return link
  }
}

/** Só devolve o link se for http(s): é o que se pode pôr num <a href> sem risco. */
export function linkSeguro(link: string | null): string | undefined {
  if (!link) return undefined
  const resultado = normalizarLink(link)
  return resultado.ok && resultado.link ? resultado.link : undefined
}

/** Os mais novos primeiro. */
function maisNovosPrimeiro(a: Presente, b: Presente) {
  return b.criadoEm.localeCompare(a.criadoEm)
}

/** A lista de uma pessoa: o que ainda quer, e à parte o que já recebeu. */
export function listaDe(presentes: Presente[], donoId: string) {
  const dele = presentes.filter((p) => p.donoId === donoId)
  return {
    por_receber: dele.filter((p) => !p.recebido).sort(maisNovosPrimeiro),
    recebidos: dele.filter((p) => p.recebido).sort(maisNovosPrimeiro),
  }
}

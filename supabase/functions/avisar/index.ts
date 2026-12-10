// Função "avisar" do Supabase (Edge Function): envia os avisos para o telemóvel.
// Chamada pela base de dados quando alguém guarda um recado, memória, date, presente ou nota,
// e todos os dias de manhã (mesversário e lembrete de dates). A lógica está em logica.ts.
//
// Precisa de um segredo no Supabase (Edge Functions → Secrets): VAPID_PRIVATE_KEY.
// A chave pública e o endereço da base de dados vão automaticamente / estão aqui em baixo.
// Deve ser publicada SEM verificação de JWT (--no-verify-jwt): a base de dados chama-a sem sessão
// e a lógica não confia em nada do pedido.

import webpush from 'npm:web-push@3.6.7'
import { tratarPedido, type Base, type Enviar, type Linha } from './logica.ts'

const URL_BASE = Deno.env.get('SUPABASE_URL')!
// O Supabase dá a chave secret à função sozinho (SUPABASE_SECRET_KEYS, um JSON com as chaves).
// A chave antiga (SUPABASE_SERVICE_ROLE_KEY) fica como alternativa para projetos mais antigos.
function chaveDeServico(): string {
  try {
    const chaves = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>
    const primeira = Object.values(chaves)[0]
    if (primeira) return primeira
  } catch {
    // cai na chave antiga
  }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
}
const CHAVE_SERVICO = chaveDeServico()

// Pública por desenho: é a mesma que a app usa para pedir licença ao telemóvel
const VAPID_PUBLICA = 'BKp4t8X1Uy9pnG2LoMeAWb2QmNVnHwBJhRWeb6Lx67eVWIlaoTKIzA_AGuys93uT5S0Alx9IAFBaNw3n4RyYBp0'
const VAPID_ASSUNTO = 'https://paulomurtinheira.github.io/guardados-dos-momos/'

webpush.setVapidDetails(VAPID_ASSUNTO, VAPID_PUBLICA, Deno.env.get('VAPID_PRIVATE_KEY')!)

async function rest(caminho: string, init: RequestInit = {}): Promise<Response> {
  const resposta = await fetch(`${URL_BASE}/rest/v1/${caminho}`, {
    ...init,
    headers: {
      apikey: CHAVE_SERVICO,
      // As chaves sb_secret_ não são JWT: vão só em "apikey". A chave antiga também vai em Authorization
      ...(CHAVE_SERVICO.startsWith('sb_secret_') ? {} : { Authorization: `Bearer ${CHAVE_SERVICO}` }),
      'Content-Type': 'application/json',
      ...init.headers,
    },
  })
  if (!resposta.ok && init.method !== 'DELETE') {
    throw new Error(`${caminho}: ${resposta.status} ${await resposta.text()} (chave ${CHAVE_SERVICO.slice(0, 7)}…)`)
  }
  return resposta
}

const ler = async <T>(caminho: string): Promise<T[]> => (await rest(caminho)).json()

// Só ids em formato uuid chegam aqui (validado em logica.ts); os ids em listas vêm da própria base
const lista = (ids: string[]) => `(${ids.join(',')})`

const base: Base = {
  linha: async (tabela, id, campos) => (await ler<Linha>(`${tabela}?select=${campos}&id=eq.${id}`))[0] ?? null,
  membrosDoCasal: (casalId) => ler(`membros?select=id,nome,casal_id&casal_id=eq.${casalId}`),
  subscricoesDe: async (ids) =>
    ids.length === 0
      ? []
      : ler(`subscricoes_push?select=id,membro_id,endpoint,p256dh,auth,novidades&membro_id=in.${lista(ids)}`),
  casaisComNamoro: () => ler('casais?select=id,namoro&namoro=not.is.null'),
  datesMarcadosEm: (iso) => ler(`dates?select=id,casal_id,titulo&estado=eq.marcado&quando=eq.${iso}`),
  reservar: async (chave) => {
    const resposta = await rest('avisos_enviados', {
      method: 'POST',
      headers: { Prefer: 'resolution=ignore-duplicates,return=representation' },
      body: JSON.stringify({ chave }),
    })
    return ((await resposta.json()) as unknown[]).length > 0
  },
  esquecerSubscricao: async (id) => {
    await rest(`subscricoes_push?id=eq.${id}`, { method: 'DELETE' })
  },
}

const enviar: Enviar = async (sub, aviso) => {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify({ titulo: aviso.titulo, corpo: aviso.corpo, etiqueta: aviso.etiqueta }),
      { TTL: 60 * 60 * 24, urgency: 'normal' },
    )
    return 'ok'
  } catch (erro) {
    const codigo = (erro as { statusCode?: number }).statusCode
    return codigo === 404 || codigo === 410 ? 'expirada' : 'falhou'
  }
}

const json = (corpo: unknown, estado = 200) =>
  new Response(JSON.stringify(corpo), { status: estado, headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (pedido) => {
  if (pedido.method !== 'POST') return json({ erro: 'metodo_invalido' }, 405)
  let corpo: unknown
  try {
    corpo = await pedido.json()
  } catch {
    return json({ erro: 'json_invalido' }, 400)
  }
  try {
    const relatorio = await tratarPedido(corpo, base, enviar)
    return json(relatorio, relatorio.erro ? 400 : 200)
  } catch (erro) {
    console.error(erro)
    return json({ erro: 'falhou' }, 500)
  }
})

// Traduz os erros do Supabase (em inglês ou códigos das nossas funções) para português.

const REGRAS: Array<[trecho: string, mensagem: string]> = [
  ['codigo_invalido', 'Esse código não existe. Confirma-o com quem to enviou.'],
  [
    'casal_cheio',
    'Esse casal já tem duas pessoas. Se estás a recuperar o teu lugar, escreve o mesmo nome que usaste da primeira vez.',
  ],
  ['ja_tem_casal', 'Este telemóvel já pertence a um casal.'],
  ['aparelhos_user_id_fkey', 'A ligação deste telemóvel expirou. Fecha a app e abre-a outra vez.'],
  ['sem_sessao', 'A ligação expirou. Fecha a app e abre-a outra vez.'],
  ['dia_invalido', 'Esse dia não serve. Confirma a data do telemóvel.'],
  ['casais_ordem_das_datas', 'Só se pode começar a namorar depois de se conhecerem.'],
  ['membros_nome_unico', 'Já há alguém com esse nome neste casal.'],
  ['anonymous sign-ins are disabled', 'A app ainda não está pronta para entrar sem conta.'],
  ['signups not allowed', 'A app ainda não está pronta para entrar sem conta.'],
  ['rate limit', 'Demasiadas tentativas. Espera um pouco e tenta outra vez.'],
  ['failed to fetch', 'Sem ligação à internet.'],
  ['networkerror', 'Sem ligação à internet.'],
  ['load failed', 'Sem ligação à internet.'],
]

export function mensagemDeErro(erro: { message?: string } | null | undefined): string {
  const texto = (erro?.message ?? '').toLowerCase()
  const regra = REGRAS.find(([trecho]) => texto.includes(trecho))
  return regra ? regra[1] : 'Algo correu mal. Tenta outra vez.'
}

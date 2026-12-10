// Traduz os erros do Supabase (em inglês ou códigos das nossas funções) para português.

const REGRAS: Array<[trecho: string, mensagem: string]> = [
  ['codigo_invalido', 'Esse código não existe. Confirma-o com quem to enviou.'],
  ['casal_cheio', 'Esse casal já tem duas pessoas.'],
  ['ja_tem_casal', 'Esta conta já pertence a um casal.'],
  ['sem_sessao', 'A sessão expirou. Entra outra vez.'],
  ['casais_ordem_das_datas', 'Só se pode começar a namorar depois de se conhecerem.'],
  ['invalid login credentials', 'Email ou palavra-passe errados.'],
  ['user already registered', 'Já existe uma conta com este email.'],
  ['at least 6 characters', 'A palavra-passe tem de ter pelo menos 6 caracteres.'],
  ['unable to validate email', 'Esse email não parece válido.'],
  ['signups not allowed', 'Já não se podem criar contas novas.'],
  ['email not confirmed', 'Falta confirmar o email.'],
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

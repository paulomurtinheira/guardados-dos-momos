import { diasEntre, lerIso, type Dia } from './datas'

export const MAX_RESPOSTA = 500

/** Uma pergunta por dia, sempre a mesma para os dois (depende só do dia). */
export const PERGUNTAS = [
  'Qual foi o teu momento preferido desta semana?',
  'Qual é a primeira coisa de que te lembras de nós?',
  'Que pequena coisa que eu faço te deixa feliz?',
  'Onde gostavas de acordar amanhã, se pudesses escolher?',
  'Qual é a tua memória preferida de nós os dois?',
  'O que é que aprendeste comigo?',
  'Qual é o teu cheiro preferido, e porquê?',
  'Se tivéssemos um dia inteiro livre, o que fazíamos?',
  'Qual é a música que te lembra mim?',
  'Qual foi a coisa mais parva que já rimos juntos?',
  'O que é que mais admiras em mim?',
  'Que viagem gostavas de fazer comigo?',
  'Qual é o teu prato preferido para cozinharmos juntos?',
  'O que te faz sentir mais amado(a)?',
  'Qual foi o melhor date que já tivemos?',
  'Qual é o teu maior sonho neste momento?',
  'Que filme gostavas de ver comigo outra vez?',
  'O que é que te faz rir sempre?',
  'Qual é a tua tradição preferida (ou que gostavas de criar) a dois?',
  'Se pudesses guardar um momento de hoje para sempre, qual era?',
  'O que é que te deixa nervoso(a) no futuro, e o que te deixa entusiasmado(a)?',
  'Qual é o lugar onde te sentes mais em casa?',
  'O que é que gostavas que eu soubesse mais de ti?',
  'Qual é a primeira coisa que fazes quando te lembras de mim?',
  'Qual foi a melhor surpresa que já tiveste?',
  'Que dia da semana é o teu preferido, e porquê?',
  'O que é que mais gostas de fazer ao fim de semana comigo?',
  'Se fôssemos personagens de um filme, qual era o filme?',
  'Qual é o teu hábito meu que mais gostas?',
  'O que é que te inspira em mim?',
  'Qual é a tua recordação de infância preferida?',
  'Que coisa nova gostavas de experimentar a dois?',
  'Qual foi o dia em que mais senti que éramos uma equipa?',
  'Qual é a tua sobremesa preferida?',
  'O que é que te fez sorrir hoje?',
  'Qual é o conselho que me darias hoje?',
  'Onde nos vês daqui a cinco anos?',
  'Qual é a coisa de que mais te orgulhas em ti?',
  'Qual é a tua palavra preferida, e porquê?',
  'O que é que te acalma quando o dia corre mal?',
  'Qual foi o primeiro sítio onde nos sentimos mesmo juntos?',
  'Que frase minha ficou contigo?',
  'Que presente sonhas receber um dia?',
  'Qual é a tua estação do ano preferida, e porquê?',
  'O que é que gostavas de agradecer ao teu eu de há um ano?',
  'Qual é o teu cantinho preferido da nossa casa (ou do nosso mundo)?',
  'Que desafio gostavas de superar comigo?',
  'Qual foi a conversa mais bonita que já tivemos?',
  'O que é que mais te faz falta quando estamos longe?',
  'Qual é o teu plano perfeito para uma noite de chuva?',
  'Que animal te lembra mim, e porquê?',
  'Qual é o teu segredo para um bom dia?',
  'Qual foi o momento em que tiveste a certeza de que gostavas de mim?',
  'O que é que gostavas de fazer mais vezes juntos?',
  'Qual é a tua fotografia preferida de nós?',
  'O que é que nos torna diferentes de outros casais?',
  'Qual é a tua palavra de carinho preferida?',
  'Se me pudesses escrever uma carta hoje, o que dizia a primeira linha?',
  'O que é que te faz sentir seguro(a) comigo?',
  'Qual é o teu momento do dia preferido?',
  'Que coisa pequena podemos fazer amanhã para tornar o dia especial?',
] as const

const REFERENCIA: Dia = { ano: 2024, mes: 1, dia: 1 }

/** A pergunta de um dia. */
export function perguntaDoDia(dia: Dia): string {
  const n = diasEntre(REFERENCIA, dia)
  return PERGUNTAS[((n % PERGUNTAS.length) + PERGUNTAS.length) % PERGUNTAS.length]
}

export interface Resposta {
  id: string
  membroId: string
  dia: Dia
  pergunta: string
  texto: string
}

export interface LinhaResposta {
  id: string
  membro_id: string
  dia: string
  pergunta: string
  texto: string
}

export function respostaDaLinha(l: LinhaResposta): Resposta | null {
  const dia = lerIso(l.dia)
  return dia ? { id: l.id, membroId: l.membro_id, dia, pergunta: l.pergunta, texto: l.texto } : null
}

export function validarResposta(texto: string): string | null {
  const t = texto.trim()
  if (t === '') return 'Escreve a tua resposta.'
  if (t.length > MAX_RESPOSTA) return `A resposta pode ter no máximo ${MAX_RESPOSTA} letras.`
  return null
}

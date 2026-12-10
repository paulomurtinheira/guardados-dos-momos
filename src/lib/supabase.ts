import { createClient } from '@supabase/supabase-js'
import { chaveDaSessao } from './sessao'

// A URL e a chave "publishable" são públicas por desenho (vão sempre dentro da app).
// Quem protege os dados são as regras de acesso da base de dados (supabase/schema.sql).
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const supabase = url && chave ? createClient(url, chave) : null

/** Onde o supabase-js guarda a sessão neste telemóvel. */
export const chaveSessao = url ? chaveDaSessao(url) : ''

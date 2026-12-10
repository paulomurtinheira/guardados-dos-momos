import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// Corre supabase/schema.sql numa base Postgres local (PGlite) que imita os papéis
// e a função auth.uid() do Supabase, e verifica as regras de acesso.

const SCHEMA = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

const PAULO = '00000000-0000-0000-0000-000000000001'
const ELA = '00000000-0000-0000-0000-000000000002'
const INTRUSO = '00000000-0000-0000-0000-000000000003'
const OUTRO = '00000000-0000-0000-0000-000000000004'

const SIMULACAO_SUPABASE = `
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  -- o Supabase dá tudo por defeito; o esquema tem de retirar o que não é preciso
  alter default privileges in schema public grant all on tables to anon, authenticated;
  insert into auth.users (id) values
    ('${PAULO}'), ('${ELA}'), ('${INTRUSO}'), ('${OUTRO}');
`

let db: PGlite

/** Executa SQL como a pessoa com este id (ou como anónimo, com null). */
async function como<T = Record<string, unknown>>(
  uid: string | null,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  await db.exec('reset role')
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? ''])
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}`)
  try {
    return (await db.query<T>(sql, params)).rows
  } finally {
    await db.exec('reset role')
  }
}

beforeAll(async () => {
  db = new PGlite()
  await db.exec(SIMULACAO_SUPABASE)
  await db.exec(SCHEMA)
})

afterAll(async () => {
  await db.close()
})

describe('esquema', () => {
  it('pode ser corrido mais de uma vez', async () => {
    await expect(db.exec(SCHEMA)).resolves.not.toThrow()
  })
})

describe('ligação do casal', () => {
  let codigo = ''

  it('criar_casal devolve um código e torna a pessoa membro', async () => {
    const [{ criar_casal }] = await como<{ criar_casal: string }>(
      PAULO,
      `select public.criar_casal('Paulo') as criar_casal`,
    )
    codigo = criar_casal
    expect(codigo).toMatch(/^[0-9A-F]{10}$/)

    const membros = await como(PAULO, 'select nome from public.membros')
    expect(membros).toEqual([{ nome: 'Paulo' }])
  })

  it('quem já tem casal não pode criar outro nem entrar noutro', async () => {
    await expect(como(PAULO, `select public.criar_casal('Paulo')`)).rejects.toThrow(/ja_tem_casal/)
    await expect(como(PAULO, `select public.entrar_casal($1, 'Paulo')`, [codigo])).rejects.toThrow(
      /ja_tem_casal/,
    )
  })

  it('quem não é do casal não vê nada', async () => {
    expect(await como(INTRUSO, 'select * from public.casais')).toEqual([])
    expect(await como(INTRUSO, 'select * from public.membros')).toEqual([])
  })

  it('anónimos não vêem nada nem usam as funções', async () => {
    await expect(como(null, 'select * from public.casais')).rejects.toThrow(/permission denied/)
    await expect(como(null, 'select * from public.membros')).rejects.toThrow(/permission denied/)
    await expect(como(null, `select public.criar_casal('X')`)).rejects.toThrow(/permission denied/)
    await expect(como(null, `select public.entrar_casal($1, 'X')`, [codigo])).rejects.toThrow(
      /permission denied/,
    )
  })

  it('código errado é recusado', async () => {
    await expect(como(INTRUSO, `select public.entrar_casal('0000000000', 'Intruso')`)).rejects.toThrow(
      /codigo_invalido/,
    )
  })

  it('não se pode inserir diretamente em membros nem em casais', async () => {
    const casalId = (await como<{ id: string }>(PAULO, 'select id from public.casais'))[0].id
    await expect(
      como(INTRUSO, `insert into public.membros (user_id, casal_id, nome) values ($1, $2, 'X')`, [
        INTRUSO,
        casalId,
      ]),
    ).rejects.toThrow(/permission denied/)
    await expect(
      como(INTRUSO, `insert into public.casais (codigo_convite) values ('ABCDEFGHIJ')`),
    ).rejects.toThrow(/permission denied/)
  })

  it('a namorada entra com o código, mesmo em minúsculas e com hífen', async () => {
    const formatado = `${codigo.slice(0, 5)}-${codigo.slice(5)}`.toLowerCase()
    await como(ELA, `select public.entrar_casal($1, 'Ela')`, [formatado])

    const paulo = await como(PAULO, 'select nome from public.membros order by nome')
    const ela = await como(ELA, 'select nome from public.membros order by nome')
    expect(paulo).toEqual([{ nome: 'Ela' }, { nome: 'Paulo' }])
    expect(ela).toEqual(paulo)
  })

  it('o casal fecha com duas pessoas', async () => {
    await expect(como(INTRUSO, `select public.entrar_casal($1, 'Intruso')`, [codigo])).rejects.toThrow(
      /casal_cheio/,
    )
    expect(await como(INTRUSO, 'select * from public.membros')).toEqual([])
  })

  it('nomes vazios ou compridos são recusados', async () => {
    await expect(como(OUTRO, `select public.criar_casal('   ')`)).rejects.toThrow(/check/)
    await expect(como(OUTRO, `select public.criar_casal($1)`, ['x'.repeat(41)])).rejects.toThrow(/check/)
  })
})

describe('dados do casal', () => {
  it('os dois podem ver e editar as datas', async () => {
    const atualizado = await como(
      PAULO,
      `update public.casais set conhecemos = '2024-09-10', namoro = '2024-10-18' returning id`,
    )
    expect(atualizado).toHaveLength(1)

    const vistoPorEla = await como<{ conhecemos: string; namoro: string }>(
      ELA,
      `select conhecemos::text, namoro::text from public.casais`,
    )
    expect(vistoPorEla).toEqual([{ conhecemos: '2024-09-10', namoro: '2024-10-18' }])

    const editadoPorEla = await como(ELA, `update public.casais set namoro = '2024-10-19' returning id`)
    expect(editadoPorEla).toHaveLength(1)
  })

  it('o namoro não pode ser anterior ao dia em que se conheceram', async () => {
    await expect(
      como(PAULO, `update public.casais set namoro = '2024-01-01'`),
    ).rejects.toThrow(/casais_ordem_das_datas/)
  })

  it('ninguém muda o código de convite', async () => {
    await expect(
      como(PAULO, `update public.casais set codigo_convite = 'AAAAAAAAAA'`),
    ).rejects.toThrow(/permission denied/)
  })

  it('quem não é do casal não consegue editar', async () => {
    const afetados = await como(INTRUSO, `update public.casais set namoro = '2000-01-01' returning id`)
    expect(afetados).toEqual([])
  })

  it('cada pessoa só edita o seu próprio nome', async () => {
    expect(await como(PAULO, `update public.membros set nome = 'Paulo M.' where user_id = $1 returning nome`, [PAULO])).toHaveLength(1)
    expect(await como(PAULO, `update public.membros set nome = 'Hackeado' where user_id = $1 returning nome`, [ELA])).toEqual([])
  })

  it('ninguém muda a que casal pertence', async () => {
    await expect(
      como(PAULO, `update public.membros set casal_id = gen_random_uuid() where user_id = $1`, [PAULO]),
    ).rejects.toThrow(/permission denied/)
  })

  it('ninguém apaga casais nem membros', async () => {
    await expect(como(PAULO, 'delete from public.casais')).rejects.toThrow(/permission denied/)
    await expect(como(PAULO, 'delete from public.membros')).rejects.toThrow(/permission denied/)
  })
})

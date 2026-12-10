import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// Corre supabase/schema.sql numa base Postgres local (PGlite) que imita os papéis
// e a função auth.uid() do Supabase, e verifica as regras de acesso.
// Cada "utilizador" é um telemóvel (um utilizador anónimo do Supabase).

const SCHEMA = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')

const PAULO = '00000000-0000-0000-0000-000000000001'
const ELA = '00000000-0000-0000-0000-000000000002'
const INTRUSO = '00000000-0000-0000-0000-000000000003'
const OUTRO = '00000000-0000-0000-0000-000000000004'
const PAULO_NOVO = '00000000-0000-0000-0000-000000000005' // o telemóvel do Paulo depois de reinstalar
const PC_DO_PAULO = '00000000-0000-0000-0000-000000000006' // um segundo aparelho do mesmo Paulo
const PC_DA_ELA = '00000000-0000-0000-0000-000000000007' // um segundo aparelho da Ela

const SIMULACAO_SUPABASE = `
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to service_role;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  -- o Supabase dá tudo por defeito; o esquema tem de retirar o que não é preciso
  alter default privileges in schema public grant all on tables to anon, authenticated;
  insert into auth.users (id) values
    ('${PAULO}'), ('${ELA}'), ('${INTRUSO}'), ('${OUTRO}'), ('${PAULO_NOVO}'),
    ('${PC_DO_PAULO}'), ('${PC_DA_ELA}');

  -- armazenamento de ficheiros do Supabase, só o que as regras das fotos usam
  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text,
    owner uuid
  );
  create function storage.foldername(name text) returns text[] language sql immutable as $$
    select (string_to_array(name, '/'))[1:greatest(array_length(string_to_array(name, '/'), 1) - 1, 0)]
  $$;
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
  grant execute on function storage.foldername(text) to anon, authenticated;

  -- pg_net do Supabase: aqui só regista os pedidos que a base de dados faria à função "avisar"
  create schema net;
  create table net.pedidos (id serial primary key, url text, body jsonb);
  create function net.http_post(
    url text, body jsonb default '{}'::jsonb, params jsonb default '{}'::jsonb,
    headers jsonb default '{}'::jsonb, timeout_milliseconds integer default 5000
  ) returns bigint language plpgsql as $$
  begin
    insert into net.pedidos (url, body) values (url, body);
    return 1;
  end $$;
`

let db: PGlite

/** Executa SQL como o telemóvel com este id (ou como anónimo sem sessão, com null). */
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

  it('o nome é guardado sem espaços nas pontas', async () => {
    const [{ nome }] = await como<{ nome: string }>(PAULO, 'select nome from public.membros')
    expect(nome).toBe('Paulo')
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
    expect(await como(INTRUSO, 'select * from public.aparelhos')).toEqual([])
  })

  it('sem sessão não se vê nada nem se usam as funções', async () => {
    await expect(como(null, 'select * from public.casais')).rejects.toThrow(/permission denied/)
    await expect(como(null, 'select * from public.membros')).rejects.toThrow(/permission denied/)
    await expect(como(null, 'select * from public.aparelhos')).rejects.toThrow(/permission denied/)
    await expect(como(null, `select public.criar_casal('X')`)).rejects.toThrow(/permission denied/)
    await expect(como(null, `select public.entrar_casal($1, 'X')`, [codigo])).rejects.toThrow(
      /permission denied/,
    )
  })

  it('código errado é recusado', async () => {
    await expect(como(INTRUSO, `select public.entrar_casal('0000000000', 'Intruso')`)).rejects.toThrow(
      /codigo_invalido/,
    )
    await expect(como(INTRUSO, `select public.entrar_casal('', 'Intruso')`)).rejects.toThrow(
      /codigo_invalido/,
    )
  })

  it('não se pode inserir diretamente em membros, aparelhos nem casais', async () => {
    const casalId = (await como<{ id: string }>(PAULO, 'select id from public.casais'))[0].id
    await expect(
      como(INTRUSO, `insert into public.membros (casal_id, nome) values ($1, 'X')`, [casalId]),
    ).rejects.toThrow(/permission denied/)
    await expect(
      como(
        INTRUSO,
        `insert into public.aparelhos (user_id, membro_id) select $1, id from public.membros`,
        [INTRUSO],
      ),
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

  describe('depois de desinstalar a app', () => {
    it('com o código e o mesmo nome, o telemóvel novo volta a ser a mesma pessoa', async () => {
      const antes = await como<{ membro_id: string }>(PAULO, 'select membro_id from public.aparelhos')

      // maiúsculas e espaços a mais não contam
      await como(PAULO_NOVO, `select public.entrar_casal($1, '  paulo ')`, [codigo])

      const depois = await como<{ membro_id: string }>(
        PAULO_NOVO,
        'select membro_id from public.aparelhos',
      )
      expect(depois).toEqual(antes)

      // continua a haver só duas pessoas, e o telemóvel novo vê tudo
      expect(await como(PAULO_NOVO, 'select nome from public.membros order by nome')).toEqual([
        { nome: 'Ela' },
        { nome: 'Paulo' },
      ])
      expect(await como(PAULO_NOVO, 'select 1 from public.casais')).toHaveLength(1)
    })

    it('o telemóvel antigo continua a funcionar (sem expulsar ninguém)', async () => {
      expect(await como(PAULO, 'select 1 from public.casais')).toHaveLength(1)
    })

    it('com um nome que não é de ninguém, o casal cheio recusa', async () => {
      await expect(
        como(OUTRO, `select public.entrar_casal($1, 'Pauloo')`, [codigo]),
      ).rejects.toThrow(/casal_cheio/)
    })

    it('cada telemóvel só vê os seus próprios registos de aparelho', async () => {
      const doPaulo = await como<{ user_id: string }>(PAULO, 'select user_id from public.aparelhos')
      expect(doPaulo).toEqual([{ user_id: PAULO }])
      const dela = await como<{ user_id: string }>(ELA, 'select user_id from public.aparelhos')
      expect(dela).toEqual([{ user_id: ELA }])
    })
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

  it('o telemóvel novo do Paulo também edita as datas', async () => {
    const editado = await como(PAULO_NOVO, `update public.casais set namoro = '2024-10-18' returning id`)
    expect(editado).toHaveLength(1)
  })

  it('o namoro não pode ser anterior ao dia em que se conheceram', async () => {
    await expect(
      como(PAULO, `update public.casais set namoro = '2024-01-01'`),
    ).rejects.toThrow(/casais_ordem_das_datas/)
  })

  it('ninguém muda o código do casal', async () => {
    await expect(
      como(PAULO, `update public.casais set codigo_convite = 'AAAAAAAAAA'`),
    ).rejects.toThrow(/permission denied/)
  })

  it('quem não é do casal não consegue editar', async () => {
    const afetados = await como(INTRUSO, `update public.casais set namoro = '2000-01-01' returning id`)
    expect(afetados).toEqual([])
  })

  it('cada pessoa só edita o seu próprio nome', async () => {
    const euPaulo = (await como<{ membro_id: string }>(PAULO, 'select membro_id from public.aparelhos'))[0]
      .membro_id
    const euEla = (await como<{ membro_id: string }>(ELA, 'select membro_id from public.aparelhos'))[0]
      .membro_id

    expect(
      await como(PAULO, `update public.membros set nome = 'Paulo M.' where id = $1 returning nome`, [euPaulo]),
    ).toHaveLength(1)
    expect(
      await como(PAULO, `update public.membros set nome = 'Hackeado' where id = $1 returning nome`, [euEla]),
    ).toEqual([])
  })

  it('dois membros do mesmo casal não podem ter o mesmo nome', async () => {
    await expect(
      como(ELA, `update public.membros set nome = ' PAULO m. ' where nome = 'Ela'`),
    ).rejects.toThrow(/membros_nome_unico/)
  })

  it('ninguém muda a que casal pertence', async () => {
    await expect(
      como(PAULO, `update public.membros set casal_id = gen_random_uuid()`),
    ).rejects.toThrow(/permission denied/)
  })

  it('ninguém muda a que pessoa pertence um telemóvel', async () => {
    await expect(
      como(PAULO, `update public.aparelhos set membro_id = gen_random_uuid()`),
    ).rejects.toThrow(/permission denied/)
  })

  it('ninguém apaga casais, membros nem aparelhos', async () => {
    await expect(como(PAULO, 'delete from public.casais')).rejects.toThrow(/permission denied/)
    await expect(como(PAULO, 'delete from public.membros')).rejects.toThrow(/permission denied/)
    await expect(como(PAULO, 'delete from public.aparelhos')).rejects.toThrow(/permission denied/)
  })
})

describe('dates', () => {
  let casalId = ''
  let euPaulo = ''
  let euEla = ''
  let dateId = ''

  beforeAll(async () => {
    casalId = (await como<{ id: string }>(PAULO, 'select id from public.casais'))[0].id
    euPaulo = (await como<{ membro_id: string }>(PAULO, 'select membro_id from public.aparelhos'))[0].membro_id
    euEla = (await como<{ membro_id: string }>(ELA, 'select membro_id from public.aparelhos'))[0].membro_id
    // um segundo casal, para provar que não se vêem uns aos outros
    await como(OUTRO, `select public.criar_casal('Outra')`)
  })

  it('qualquer um cria um date; o casal e quem o criou preenchem-se sozinhos', async () => {
    const [d] = await como<{ id: string; casal_id: string; criado_por: string; estado: string }>(
      PAULO,
      `insert into public.dates (titulo, local) values ('Jantar no rio', 'Cais') returning id, casal_id, criado_por, estado`,
    )
    dateId = d.id
    expect(d.casal_id).toBe(casalId)
    expect(d.criado_por).toBe(euPaulo)
    expect(d.estado).toBe('ideia')
  })

  it('os dois vêem o date; outros casais e quem não tem casal não', async () => {
    expect(await como(ELA, 'select 1 from public.dates')).toHaveLength(1)
    expect(await como(OUTRO, 'select 1 from public.dates')).toEqual([])
    expect(await como(INTRUSO, 'select 1 from public.dates')).toEqual([])
    await expect(como(null, 'select 1 from public.dates')).rejects.toThrow(/permission denied/)
  })

  it('quem não tem casal não consegue criar dates', async () => {
    await expect(como(INTRUSO, `insert into public.dates (titulo) values ('x')`)).rejects.toThrow(
      /null value|row-level security/,
    )
  })

  it('ninguém escolhe o casal nem quem criou', async () => {
    await expect(
      como(PAULO, `insert into public.dates (casal_id, titulo) values ($1, 'x')`, [casalId]),
    ).rejects.toThrow(/permission denied/)
    await expect(
      como(PAULO, `insert into public.dates (criado_por, titulo) values ($1, 'x')`, [euEla]),
    ).rejects.toThrow(/permission denied/)
    await expect(
      como(PAULO, `update public.dates set casal_id = gen_random_uuid()`),
    ).rejects.toThrow(/permission denied/)
  })

  it('um date marcado ou feito precisa de dia', async () => {
    await expect(
      como(PAULO, `insert into public.dates (titulo, estado) values ('x', 'marcado')`),
    ).rejects.toThrow(/dates_estado_precisa_de_dia/)
    await expect(
      como(PAULO, `insert into public.dates (titulo, estado) values ('x', 'feito')`),
    ).rejects.toThrow(/dates_estado_precisa_de_dia/)
  })

  it('título vazio, comprido ou estado inventado são recusados', async () => {
    await expect(como(PAULO, `insert into public.dates (titulo) values ('  ')`)).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.dates (titulo) values ($1)`, ['x'.repeat(81)]),
    ).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.dates (titulo, estado) values ('x', 'cancelado')`),
    ).rejects.toThrow(/check/)
  })

  it('a outra pessoa também edita; outro casal não edita nem apaga', async () => {
    const marcado = await como(
      ELA,
      `update public.dates set estado = 'marcado', quando = '2026-12-25' where id = $1 returning id`,
      [dateId],
    )
    expect(marcado).toHaveLength(1)
    expect(await como(OUTRO, `update public.dates set titulo = 'Hackeado' returning id`)).toEqual([])
    expect(await como(OUTRO, `delete from public.dates returning id`)).toEqual([])
    expect(await como(INTRUSO, `delete from public.dates returning id`)).toEqual([])
  })

  describe('tiers', () => {
    it('cada um dá a sua tier e os dois vêem as duas', async () => {
      await como(PAULO, `update public.dates set estado = 'feito' where id = $1`, [dateId])
      await como(
        PAULO,
        `insert into public.date_tiers (date_id, membro_id, tier) values ($1, $2, 'S')`,
        [dateId, euPaulo],
      )
      await como(
        ELA,
        `insert into public.date_tiers (date_id, membro_id, tier) values ($1, $2, 'A')`,
        [dateId, euEla],
      )
      const vistas = await como<{ tier: string }>(PAULO, 'select tier from public.date_tiers order by tier')
      expect(vistas).toEqual([{ tier: 'A' }, { tier: 'S' }])
      expect(await como(ELA, 'select 1 from public.date_tiers')).toHaveLength(2)
    })

    it('ninguém dá tier em nome do outro', async () => {
      const [outro] = await como<{ id: string }>(
        PAULO,
        `insert into public.dates (titulo) values ('Outro date') returning id`,
      )
      await expect(
        como(PAULO, `insert into public.date_tiers (date_id, membro_id, tier) values ($1, $2, 'B')`, [
          outro.id,
          euEla,
        ]),
      ).rejects.toThrow(/row-level security/)
    })

    it('só se muda a própria tier', async () => {
      expect(
        await como(PAULO, `update public.date_tiers set tier = 'A' where membro_id = $1 returning tier`, [euPaulo]),
      ).toEqual([{ tier: 'A' }])
      expect(
        await como(PAULO, `update public.date_tiers set tier = 'D' where membro_id = $1 returning tier`, [euEla]),
      ).toEqual([])
      expect(
        await como(PAULO, `delete from public.date_tiers where membro_id = $1 returning tier`, [euEla]),
      ).toEqual([])
    })

    it('tiers inventadas são recusadas', async () => {
      await expect(
        como(PAULO, `update public.date_tiers set tier = 'Z' where membro_id = $1`, [euPaulo]),
      ).rejects.toThrow(/check/)
    })

    it('outro casal não vê nem dá tiers', async () => {
      const euOutra = (await como<{ membro_id: string }>(OUTRO, 'select membro_id from public.aparelhos'))[0]
        .membro_id
      expect(await como(OUTRO, 'select 1 from public.date_tiers')).toEqual([])
      await expect(
        como(OUTRO, `insert into public.date_tiers (date_id, membro_id, tier) values ($1, $2, 'S')`, [
          dateId,
          euOutra,
        ]),
      ).rejects.toThrow(/row-level security/)
    })

    it('apagar um date apaga também as tiers', async () => {
      await como(ELA, `delete from public.dates where id = $1`, [dateId])
      const restam = await db.query('select 1 from public.date_tiers')
      expect(restam.rows).toEqual([])
    })
  })
})

describe('fotos dos dates', () => {
  let casalId = ''

  beforeAll(async () => {
    casalId = (await como<{ id: string }>(PAULO, 'select id from public.casais'))[0].id
  })

  it('o bucket é privado e só aceita JPEG pequenos', async () => {
    const { rows } = await db.query<{ public: boolean; file_size_limit: number; mime: string }>(
      `select public, file_size_limit, allowed_mime_types::text as mime from storage.buckets where id = 'dates'`,
    )
    expect(rows).toEqual([{ public: false, file_size_limit: 1572864, mime: '{image/jpeg}' }])
  })

  it('quem é do casal envia fotos para a pasta do casal', async () => {
    await como(PAULO, `insert into storage.objects (bucket_id, name) values ('dates', $1::text || '/a.jpg')`, [
      casalId,
    ])
    expect(await como(ELA, 'select name from storage.objects')).toHaveLength(1)
  })

  it('outros casais não vêem nem enviam para esta pasta', async () => {
    expect(await como(OUTRO, 'select 1 from storage.objects')).toEqual([])
    expect(await como(INTRUSO, 'select 1 from storage.objects')).toEqual([])
    await expect(
      como(OUTRO, `insert into storage.objects (bucket_id, name) values ('dates', $1::text || '/b.jpg')`, [casalId]),
    ).rejects.toThrow(/row-level security/)
    await expect(
      como(INTRUSO, `insert into storage.objects (bucket_id, name) values ('dates', $1::text || '/b.jpg')`, [casalId]),
    ).rejects.toThrow(/row-level security/)
    // sem sessão: o armazenamento dá permissões a "anon", mas nenhuma regra deixa ver ficheiros
    expect(await como(null, 'select 1 from storage.objects')).toEqual([])
    await expect(
      como(null, `insert into storage.objects (bucket_id, name) values ('dates', $1::text || '/c.jpg')`, [casalId]),
    ).rejects.toThrow(/row-level security/)
  })

  it('nem se envia para a pasta de outro casal nem para fora de uma pasta', async () => {
    await expect(
      como(PAULO, `insert into storage.objects (bucket_id, name) values ('dates', 'outra-pasta/x.jpg')`),
    ).rejects.toThrow(/row-level security/)
    await expect(
      como(PAULO, `insert into storage.objects (bucket_id, name) values ('dates', 'x.jpg')`),
    ).rejects.toThrow(/row-level security/)
  })

  it('só o casal apaga as suas fotos', async () => {
    expect(await como(OUTRO, 'delete from storage.objects returning name')).toEqual([])
    expect(await como(PAULO, 'delete from storage.objects returning name')).toHaveLength(1)
  })
})
describe('presentes', () => {
  let euPaulo = ''
  let euEla = ''
  let dePaulo = '' // presente do Paulo
  let daEla = '' // presente da Ela

  beforeAll(async () => {
    euPaulo = (await como<{ membro_id: string }>(PAULO, 'select membro_id from public.aparelhos'))[0].membro_id
    euEla = (await como<{ membro_id: string }>(ELA, 'select membro_id from public.aparelhos'))[0].membro_id
    if ((await como(OUTRO, 'select 1 from public.aparelhos')).length === 0) {
      await como(OUTRO, `select public.criar_casal('Outra')`)
    }
  })

  it('cada um cria os seus; o dono e o casal preenchem-se sozinhos', async () => {
    const [p] = await como<{ id: string; dono_id: string }>(
      PAULO,
      `insert into public.presentes (titulo, link) values ('Livro', 'https://exemplo.pt/livro') returning id, dono_id`,
    )
    dePaulo = p.id
    expect(p.dono_id).toBe(euPaulo)
    const [e] = await como<{ id: string; dono_id: string }>(
      ELA,
      `insert into public.presentes (titulo) values ('Perfume') returning id, dono_id`,
    )
    daEla = e.id
    expect(e.dono_id).toBe(euEla)
  })

  it('os dois vêem as duas listas; outros casais e quem não tem casal não', async () => {
    expect(await como(PAULO, 'select 1 from public.presentes')).toHaveLength(2)
    expect(await como(ELA, 'select 1 from public.presentes')).toHaveLength(2)
    expect(await como(OUTRO, 'select 1 from public.presentes')).toEqual([])
    expect(await como(INTRUSO, 'select 1 from public.presentes')).toEqual([])
    await expect(como(null, 'select 1 from public.presentes')).rejects.toThrow(/permission denied/)
  })

  it('ninguém escolhe o dono nem o casal', async () => {
    await expect(
      como(PAULO, `insert into public.presentes (dono_id, titulo) values ($1, 'x')`, [euEla]),
    ).rejects.toThrow(/permission denied/)
    await expect(
      como(PAULO, `update public.presentes set dono_id = $1`, [euEla]),
    ).rejects.toThrow(/permission denied/)
  })

  it('só o dono edita e apaga', async () => {
    expect(
      await como(PAULO, `update public.presentes set titulo = 'Livro novo' where id = $1 returning id`, [dePaulo]),
    ).toHaveLength(1)
    expect(
      await como(PAULO, `update public.presentes set titulo = 'Roubado' where id = $1 returning id`, [daEla]),
    ).toEqual([])
    expect(await como(PAULO, `delete from public.presentes where id = $1 returning id`, [daEla])).toEqual([])
    expect(await como(OUTRO, `update public.presentes set titulo = 'x' returning id`)).toEqual([])
    expect(await como(OUTRO, `delete from public.presentes returning id`)).toEqual([])
  })

  it('o dono marca como recebido', async () => {
    const [r] = await como<{ recebido_em: string | null }>(
      PAULO,
      `update public.presentes set recebido_em = now() where id = $1 returning recebido_em`,
      [dePaulo],
    )
    expect(r.recebido_em).not.toBeNull()
    await como(PAULO, `update public.presentes set recebido_em = null where id = $1`, [dePaulo])
  })

  it('título vazio, comprido ou link que não é http(s) são recusados', async () => {
    await expect(como(PAULO, `insert into public.presentes (titulo) values ('  ')`)).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.presentes (titulo) values ($1)`, ['x'.repeat(81)]),
    ).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.presentes (titulo, link) values ('x', 'javascript:alert(1)')`),
    ).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.presentes (titulo, link) values ('x', 'ftp://exemplo.pt')`),
    ).rejects.toThrow(/check/)
  })

  it('quem não tem casal não cria presentes', async () => {
    await expect(como(INTRUSO, `insert into public.presentes (titulo) values ('x')`)).rejects.toThrow(
      /null value|row-level security/,
    )
  })

  describe('reservas secretas', () => {
    it('a Ela reserva o presente do Paulo', async () => {
      const [r] = await como<{ reservado_por: string }>(
        ELA,
        `insert into public.presente_reservas (presente_id) values ($1) returning reservado_por`,
        [dePaulo],
      )
      expect(r.reservado_por).toBe(euEla)
    })

    it('o Paulo, dono do presente, não vê reserva nenhuma', async () => {
      expect(await como(PAULO, 'select * from public.presente_reservas')).toEqual([])
      expect(await como(PAULO, `select 1 from public.presente_reservas where presente_id = $1`, [dePaulo])).toEqual([])
    })

    it('a Ela vê a sua reserva', async () => {
      expect(await como(ELA, 'select presente_id from public.presente_reservas')).toEqual([
        { presente_id: dePaulo },
      ])
    })

    it('o Paulo não consegue sequer sondar: reservar o seu presente é recusado, sem revelar nada', async () => {
      await expect(
        como(PAULO, `insert into public.presente_reservas (presente_id) values ($1)`, [dePaulo]),
      ).rejects.toThrow(/row-level security/)
      await expect(
        como(PAULO, `insert into public.presente_reservas (presente_id) values ($1) on conflict do nothing`, [dePaulo]),
      ).rejects.toThrow(/row-level security/)
    })

    it('o Paulo não apaga a reserva da Ela', async () => {
      expect(await como(PAULO, 'delete from public.presente_reservas returning presente_id')).toEqual([])
      expect(await como(ELA, 'select 1 from public.presente_reservas')).toHaveLength(1)
    })

    it('ninguém escolhe quem reserva', async () => {
      await expect(
        como(ELA, `insert into public.presente_reservas (presente_id, reservado_por) values ($1, $2)`, [daEla, euPaulo]),
      ).rejects.toThrow(/permission denied/)
    })

    it('ninguém reserva os seus próprios presentes', async () => {
      await expect(
        como(ELA, `insert into public.presente_reservas (presente_id) values ($1)`, [daEla]),
      ).rejects.toThrow(/row-level security/)
    })

    it('outros casais não reservam nem vêem', async () => {
      await expect(
        como(OUTRO, `insert into public.presente_reservas (presente_id) values ($1)`, [dePaulo]),
      ).rejects.toThrow(/row-level security/)
      await expect(
        como(INTRUSO, `insert into public.presente_reservas (presente_id) values ($1)`, [dePaulo]),
      ).rejects.toThrow(/row-level security/)
      expect(await como(OUTRO, 'select 1 from public.presente_reservas')).toEqual([])
      expect(await como(INTRUSO, 'select 1 from public.presente_reservas')).toEqual([])
      await expect(como(null, 'select 1 from public.presente_reservas')).rejects.toThrow(/permission denied/)
    })

    it('editar o presente não revela nem apaga a reserva', async () => {
      await como(PAULO, `update public.presentes set nota = 'azul, por favor' where id = $1`, [dePaulo])
      expect(await como(ELA, 'select 1 from public.presente_reservas')).toHaveLength(1)
    })

    it('a Ela tira a reserva', async () => {
      expect(
        await como(ELA, `delete from public.presente_reservas where presente_id = $1 returning presente_id`, [dePaulo]),
      ).toHaveLength(1)
      expect(await como(ELA, 'select 1 from public.presente_reservas')).toEqual([])
    })

    it('apagar o presente apaga a reserva', async () => {
      await como(ELA, `insert into public.presente_reservas (presente_id) values ($1)`, [dePaulo])
      await como(PAULO, `delete from public.presentes where id = $1`, [dePaulo])
      const restam = await db.query('select 1 from public.presente_reservas')
      expect(restam.rows).toEqual([])
    })
  })
})
describe('memórias', () => {
  let casalId = ''
  let euPaulo = ''
  let memoriaId = ''

  beforeAll(async () => {
    casalId = (await como<{ id: string }>(PAULO, 'select id from public.casais'))[0].id
    euPaulo = (await como<{ membro_id: string }>(PAULO, 'select membro_id from public.aparelhos'))[0].membro_id
    if ((await como(OUTRO, 'select 1 from public.aparelhos')).length === 0) {
      await como(OUTRO, `select public.criar_casal('Outra')`)
    }
  })

  const foto = (n: number) => `${casalId}/foto-${n}.jpg`

  it('qualquer um cria uma memória; o casal e quem a criou preenchem-se sozinhos', async () => {
    const [m] = await como<{ id: string; casal_id: string; criado_por: string }>(
      PAULO,
      `insert into public.memorias (titulo, dia, texto) values ('Primeiro jantar', '2024-10-18', 'Foi lindo') returning id, casal_id, criado_por`,
    )
    memoriaId = m.id
    expect(m.casal_id).toBe(casalId)
    expect(m.criado_por).toBe(euPaulo)
  })

  it('os dois vêem; outros casais e quem não tem casal não', async () => {
    expect(await como(ELA, 'select 1 from public.memorias')).toHaveLength(1)
    expect(await como(OUTRO, 'select 1 from public.memorias')).toEqual([])
    expect(await como(INTRUSO, 'select 1 from public.memorias')).toEqual([])
    await expect(como(null, 'select 1 from public.memorias')).rejects.toThrow(/permission denied/)
  })

  it('ninguém escolhe o casal nem quem criou', async () => {
    await expect(
      como(PAULO, `insert into public.memorias (casal_id, titulo, dia) values ($1, 'x', '2025-01-01')`, [casalId]),
    ).rejects.toThrow(/permission denied/)
    await expect(
      como(PAULO, `update public.memorias set casal_id = gen_random_uuid()`),
    ).rejects.toThrow(/permission denied/)
  })

  it('título vazio ou comprido, texto enorme e falta de dia são recusados', async () => {
    await expect(
      como(PAULO, `insert into public.memorias (titulo, dia) values ('  ', '2025-01-01')`),
    ).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.memorias (titulo, dia) values ($1, '2025-01-01')`, ['x'.repeat(81)]),
    ).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.memorias (titulo, dia, texto) values ('x', '2025-01-01', $1)`, ['x'.repeat(3001)]),
    ).rejects.toThrow(/check/)
    await expect(como(PAULO, `insert into public.memorias (titulo) values ('x')`)).rejects.toThrow(/null value/)
  })

  it('quem não tem casal não cria memórias', async () => {
    await expect(
      como(INTRUSO, `insert into public.memorias (titulo, dia) values ('x', '2025-01-01')`),
    ).rejects.toThrow(/null value|row-level security/)
  })

  it('a outra pessoa também edita; outro casal não edita nem apaga', async () => {
    expect(
      await como(ELA, `update public.memorias set titulo = 'Nosso primeiro jantar' where id = $1 returning id`, [memoriaId]),
    ).toHaveLength(1)
    expect(await como(OUTRO, `update public.memorias set titulo = 'Hackeado' returning id`)).toEqual([])
    expect(await como(OUTRO, `delete from public.memorias returning id`)).toEqual([])
    expect(await como(INTRUSO, `delete from public.memorias returning id`)).toEqual([])
  })

  describe('fotos', () => {
    it('acrescentam-se fotos da pasta do casal, e os dois vêem', async () => {
      await como(PAULO, `insert into public.memoria_fotos (memoria_id, caminho, ordem) values ($1, $2, 0)`, [
        memoriaId,
        foto(0),
      ])
      const vistas = await como<{ caminho: string; casal_id: string }>(ELA, 'select caminho, casal_id from public.memoria_fotos')
      expect(vistas).toEqual([{ caminho: foto(0), casal_id: casalId }])
    })

    it('no máximo 6 fotos por memória', async () => {
      for (let n = 1; n <= 5; n++) {
        await como(ELA, `insert into public.memoria_fotos (memoria_id, caminho, ordem) values ($1, $2, $3)`, [
          memoriaId,
          foto(n),
          n,
        ])
      }
      await expect(
        como(ELA, `insert into public.memoria_fotos (memoria_id, caminho, ordem) values ($1, $2, 6)`, [memoriaId, foto(6)]),
      ).rejects.toThrow(/check/)
      await expect(
        como(ELA, `insert into public.memoria_fotos (memoria_id, caminho, ordem) values ($1, $2, 0)`, [memoriaId, foto(7)]),
      ).rejects.toThrow(/unique|duplicate/)
    })

    it('o caminho tem de estar na pasta do casal', async () => {
      await como(PAULO, `delete from public.memoria_fotos where ordem = 5`)
      await expect(
        como(PAULO, `insert into public.memoria_fotos (memoria_id, caminho, ordem) values ($1, 'outra-pasta/x.jpg', 5)`, [memoriaId]),
      ).rejects.toThrow(/check/)
    })

    it('outros casais não vêem, não acrescentam fotos à memória nem as apagam', async () => {
      expect(await como(OUTRO, 'select 1 from public.memoria_fotos')).toEqual([])
      await expect(
        como(OUTRO, `insert into public.memoria_fotos (memoria_id, caminho, ordem) values ($1, 'x/y.jpg', 5)`, [memoriaId]),
      ).rejects.toThrow(/row-level security|check/)
      await expect(
        como(INTRUSO, `insert into public.memoria_fotos (memoria_id, caminho, ordem) values ($1, 'x/y.jpg', 5)`, [memoriaId]),
      ).rejects.toThrow(/null value|row-level security|check/)
      expect(await como(OUTRO, 'delete from public.memoria_fotos returning id')).toEqual([])
      await expect(como(null, 'select 1 from public.memoria_fotos')).rejects.toThrow(/permission denied/)
    })

    it('ninguém escolhe o casal da foto', async () => {
      await expect(
        como(PAULO, `insert into public.memoria_fotos (memoria_id, casal_id, caminho, ordem) values ($1, $2, $3, 5)`, [
          memoriaId,
          casalId,
          foto(5),
        ]),
      ).rejects.toThrow(/permission denied/)
    })

    it('o bucket é privado e só aceita JPEG pequenos', async () => {
      const { rows } = await db.query<{ public: boolean; file_size_limit: number; mime: string }>(
        `select public, file_size_limit, allowed_mime_types::text as mime from storage.buckets where id = 'memorias'`,
      )
      expect(rows).toEqual([{ public: false, file_size_limit: 1572864, mime: '{image/jpeg}' }])
    })

    it('só o casal envia, vê e apaga ficheiros na sua pasta', async () => {
      await como(PAULO, `insert into storage.objects (bucket_id, name) values ('memorias', $1)`, [foto(0)])
      expect(await como(ELA, `select 1 from storage.objects where bucket_id = 'memorias'`)).toHaveLength(1)
      expect(await como(OUTRO, `select 1 from storage.objects where bucket_id = 'memorias'`)).toEqual([])
      await expect(
        como(OUTRO, `insert into storage.objects (bucket_id, name) values ('memorias', $1)`, [foto(9)]),
      ).rejects.toThrow(/row-level security/)
      await expect(
        como(PAULO, `insert into storage.objects (bucket_id, name) values ('memorias', 'outra-pasta/x.jpg')`),
      ).rejects.toThrow(/row-level security/)
      // a pasta das fotos dos dates não dá acesso às memórias e vice-versa
      expect(
        await como(OUTRO, `delete from storage.objects where bucket_id = 'memorias' returning name`),
      ).toEqual([])
      expect(
        await como(PAULO, `delete from storage.objects where bucket_id = 'memorias' returning name`),
      ).toHaveLength(1)
    })

    it('apagar a memória apaga as linhas das fotos', async () => {
      await como(ELA, `delete from public.memorias where id = $1`, [memoriaId])
      const restam = await db.query('select 1 from public.memoria_fotos')
      expect(restam.rows).toEqual([])
    })
  })
})
describe('recados', () => {
  let euPaulo = ''
  let recadoId = ''

  beforeAll(async () => {
    euPaulo = (await como<{ membro_id: string }>(PAULO, 'select membro_id from public.aparelhos'))[0].membro_id
    if ((await como(OUTRO, 'select 1 from public.aparelhos')).length === 0) {
      await como(OUTRO, `select public.criar_casal('Outra')`)
    }
  })

  it('o Paulo deixa um recado; o autor preenche-se sozinho e ainda não foi lido', async () => {
    const [r] = await como<{ id: string; de_id: string; lido_em: string | null }>(
      PAULO,
      `insert into public.recados (texto) values ('Bom dia, amor') returning id, de_id, lido_em`,
    )
    recadoId = r.id
    expect(r.de_id).toBe(euPaulo)
    expect(r.lido_em).toBeNull()
  })

  it('os dois vêem; outros casais e quem não tem casal não', async () => {
    expect(await como(ELA, 'select 1 from public.recados')).toHaveLength(1)
    expect(await como(OUTRO, 'select 1 from public.recados')).toEqual([])
    expect(await como(INTRUSO, 'select 1 from public.recados')).toEqual([])
    await expect(como(null, 'select 1 from public.recados')).rejects.toThrow(/permission denied/)
  })

  it('ninguém escreve em nome do outro nem escolhe o casal', async () => {
    await expect(
      como(PAULO, `insert into public.recados (de_id, texto) values (gen_random_uuid(), 'x')`),
    ).rejects.toThrow(/permission denied/)
    await expect(
      como(PAULO, `update public.recados set de_id = gen_random_uuid()`),
    ).rejects.toThrow(/permission denied/)
  })

  it('texto vazio ou comprido é recusado; quem não tem casal não escreve', async () => {
    await expect(como(PAULO, `insert into public.recados (texto) values ('  ')`)).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.recados (texto) values ($1)`, ['x'.repeat(301)]),
    ).rejects.toThrow(/check/)
    await expect(como(INTRUSO, `insert into public.recados (texto) values ('x')`)).rejects.toThrow(
      /null value|row-level security/,
    )
  })

  it('quem escreveu não marca o seu recado como lido; quem recebeu marca', async () => {
    expect(
      await como(PAULO, `update public.recados set lido_em = now() where id = $1 returning id`, [recadoId]),
    ).toEqual([])
    const [r] = await como<{ lido_em: string | null }>(
      ELA,
      `update public.recados set lido_em = now() where id = $1 returning lido_em`,
      [recadoId],
    )
    expect(r.lido_em).not.toBeNull()
  })

  it('quem recebeu não altera o texto', async () => {
    await expect(
      como(ELA, `update public.recados set texto = 'Outra coisa' where id = $1`, [recadoId]),
    ).rejects.toThrow(/permission denied/)
  })

  it('outros casais não marcam como lido nem apagam', async () => {
    expect(await como(OUTRO, `update public.recados set lido_em = null returning id`)).toEqual([])
    expect(await como(OUTRO, `delete from public.recados returning id`)).toEqual([])
  })

  it('só se apaga o que se escreveu', async () => {
    expect(await como(ELA, `delete from public.recados where id = $1 returning id`, [recadoId])).toEqual([])
    expect(await como(PAULO, `delete from public.recados where id = $1 returning id`, [recadoId])).toHaveLength(1)
  })
})

describe('listas', () => {
  let listaId = ''
  let itemId = ''

  beforeAll(async () => {
    if ((await como(OUTRO, 'select 1 from public.aparelhos')).length === 0) {
      await como(OUTRO, `select public.criar_casal('Outra')`)
    }
  })

  it('qualquer um cria uma lista e acrescenta itens; o casal preenche-se sozinho', async () => {
    const [l] = await como<{ id: string }>(PAULO, `insert into public.listas (titulo) values ('Filmes') returning id`)
    listaId = l.id
    const [i] = await como<{ id: string; feito: boolean }>(
      ELA,
      `insert into public.lista_itens (lista_id, texto) values ($1, 'Amélie') returning id, feito`,
      [listaId],
    )
    itemId = i.id
    expect(i.feito).toBe(false)
  })

  it('os dois vêem; outros casais e quem não tem casal não', async () => {
    expect(await como(PAULO, 'select 1 from public.lista_itens')).toHaveLength(1)
    expect(await como(ELA, 'select 1 from public.listas')).toHaveLength(1)
    expect(await como(OUTRO, 'select 1 from public.listas')).toEqual([])
    expect(await como(OUTRO, 'select 1 from public.lista_itens')).toEqual([])
    expect(await como(INTRUSO, 'select 1 from public.listas')).toEqual([])
    await expect(como(null, 'select 1 from public.listas')).rejects.toThrow(/permission denied/)
  })

  it('os dois riscam e desriscam itens', async () => {
    expect(
      await como(PAULO, `update public.lista_itens set feito = true where id = $1 returning feito`, [itemId]),
    ).toEqual([{ feito: true }])
    expect(
      await como(ELA, `update public.lista_itens set feito = false where id = $1 returning feito`, [itemId]),
    ).toEqual([{ feito: false }])
  })

  it('outro casal não acrescenta itens a esta lista, nem edita ou apaga', async () => {
    await expect(
      como(OUTRO, `insert into public.lista_itens (lista_id, texto) values ($1, 'x')`, [listaId]),
    ).rejects.toThrow(/row-level security/)
    await expect(
      como(INTRUSO, `insert into public.lista_itens (lista_id, texto) values ($1, 'x')`, [listaId]),
    ).rejects.toThrow(/null value|row-level security/)
    expect(await como(OUTRO, `update public.lista_itens set feito = true returning id`)).toEqual([])
    expect(await como(OUTRO, `delete from public.lista_itens returning id`)).toEqual([])
    expect(await como(OUTRO, `update public.listas set titulo = 'Hackeada' returning id`)).toEqual([])
    expect(await como(OUTRO, `delete from public.listas returning id`)).toEqual([])
  })

  it('ninguém escolhe o casal nem muda o item de lista', async () => {
    await expect(
      como(PAULO, `insert into public.lista_itens (lista_id, casal_id, texto) values ($1, gen_random_uuid(), 'x')`, [listaId]),
    ).rejects.toThrow(/permission denied/)
    await expect(
      como(PAULO, `update public.lista_itens set lista_id = gen_random_uuid()`),
    ).rejects.toThrow(/permission denied/)
  })

  it('títulos e itens vazios ou compridos são recusados', async () => {
    await expect(como(PAULO, `insert into public.listas (titulo) values (' ')`)).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.lista_itens (lista_id, texto) values ($1, '  ')`, [listaId]),
    ).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.lista_itens (lista_id, texto) values ($1, $2)`, [listaId, 'x'.repeat(121)]),
    ).rejects.toThrow(/check/)
  })

  it('apagar a lista apaga os itens', async () => {
    await como(ELA, `delete from public.listas where id = $1`, [listaId])
    expect((await db.query('select 1 from public.lista_itens')).rows).toEqual([])
  })
})

describe('notas', () => {
  let notaId = ''

  it('qualquer um cria uma nota; o casal preenche-se sozinho', async () => {
    const [n] = await como<{ id: string; criado_em: string; atualizado_em: string }>(
      PAULO,
      `insert into public.notas (titulo, texto) values ('Ideias de viagem', 'Lisboa, Porto') returning id, criado_em, atualizado_em`,
    )
    notaId = n.id
    expect(n.criado_em).toEqual(n.atualizado_em)
  })

  it('os dois vêem; outros casais e quem não tem casal não', async () => {
    expect(await como(ELA, 'select 1 from public.notas')).toHaveLength(1)
    expect(await como(OUTRO, 'select 1 from public.notas')).toEqual([])
    expect(await como(INTRUSO, 'select 1 from public.notas')).toEqual([])
    await expect(como(null, 'select 1 from public.notas')).rejects.toThrow(/permission denied/)
  })

  it('a outra pessoa edita e a data da alteração é sempre a da base de dados', async () => {
    await db.exec('select pg_sleep(0.02)')
    const [n] = await como<{ texto: string; mudou: boolean }>(
      ELA,
      `update public.notas set texto = 'Lisboa, Porto, Madeira', atualizado_em = '2000-01-01' where id = $1
       returning texto, atualizado_em > criado_em as mudou`,
      [notaId],
    ).catch(() => [null])
    // atualizado_em não é uma coluna editável: o pedido é recusado
    expect(n).toBeNull()
    await db.exec('select pg_sleep(0.02)')
    const [ok] = await como<{ texto: string; mudou: boolean }>(
      ELA,
      `update public.notas set texto = 'Lisboa, Porto, Madeira' where id = $1 returning texto, atualizado_em > criado_em as mudou`,
      [notaId],
    )
    expect(ok).toEqual({ texto: 'Lisboa, Porto, Madeira', mudou: true })
  })

  it('outro casal não edita nem apaga', async () => {
    expect(await como(OUTRO, `update public.notas set titulo = 'Hackeada' returning id`)).toEqual([])
    expect(await como(OUTRO, `delete from public.notas returning id`)).toEqual([])
  })

  it('título vazio ou texto enorme são recusados; ninguém escolhe o casal', async () => {
    await expect(como(PAULO, `insert into public.notas (titulo) values (' ')`)).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.notas (titulo, texto) values ('x', $1)`, ['x'.repeat(10001)]),
    ).rejects.toThrow(/check/)
    await expect(
      como(PAULO, `insert into public.notas (casal_id, titulo) values (gen_random_uuid(), 'x')`),
    ).rejects.toThrow(/permission denied/)
  })

  it('qualquer um dos dois apaga', async () => {
    expect(await como(PAULO, `delete from public.notas where id = $1 returning id`, [notaId])).toHaveLength(1)
  })
})

describe('avisos no telemóvel (push)', () => {
  const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/abc123def456ghi789'
  const CHAVES = ['BKp4t8X1Uy9pnG2LoMeAWb2QmNVnHwBJ', 'authsecret1234']
  let euPaulo = ''

  beforeAll(async () => {
    euPaulo = (await como<{ membro_id: string }>(PAULO, 'select membro_id from public.aparelhos'))[0].membro_id
    if ((await como(OUTRO, 'select 1 from public.aparelhos')).length === 0) {
      await como(OUTRO, `select public.criar_casal('Outra')`)
    }
  })

  describe('subscrições', () => {
    it('cada pessoa regista o seu telemóvel; o dono preenche-se sozinho e as novidades começam ligadas', async () => {
      const [s] = await como<{ membro_id: string; novidades: boolean }>(
        PAULO,
        `insert into public.subscricoes_push (endpoint, p256dh, auth) values ($1, $2, $3) returning membro_id, novidades`,
        [ENDPOINT, ...CHAVES],
      )
      expect(s).toEqual({ membro_id: euPaulo, novidades: true })
    })

    it('só a própria pessoa vê as suas; nem o par, nem outros casais, nem anónimos', async () => {
      expect(await como(PAULO, 'select 1 from public.subscricoes_push')).toHaveLength(1)
      expect(await como(ELA, 'select 1 from public.subscricoes_push')).toEqual([])
      expect(await como(OUTRO, 'select 1 from public.subscricoes_push')).toEqual([])
      expect(await como(INTRUSO, 'select 1 from public.subscricoes_push')).toEqual([])
      await expect(como(null, 'select 1 from public.subscricoes_push')).rejects.toThrow(/permission denied/)
    })

    it('ninguém regista um telemóvel em nome de outra pessoa', async () => {
      await expect(
        como(
          ELA,
          `insert into public.subscricoes_push (membro_id, endpoint, p256dh, auth) values ($1, $2, $3, $4)`,
          [euPaulo, 'https://fcm.googleapis.com/fcm/send/outro1234567890', ...CHAVES],
        ),
      ).rejects.toThrow(/permission denied/)
    })

    it('só aceita endereços dos serviços de push dos navegadores', async () => {
      const tentar = (endpoint: string) =>
        como(ELA, `insert into public.subscricoes_push (endpoint, p256dh, auth) values ($1, $2, $3)`, [
          endpoint,
          ...CHAVES,
        ])
      for (const mau of [
        'http://fcm.googleapis.com/fcm/send/abc123def456ghi789',
        'https://localhost/fcm/send/abc123def456ghi789',
        'https://169.254.169.254/latest/meta-data/abc123',
        'https://fcm.googleapis.com.exemplo.pt/abc123def456',
        'https://exemplo.pt/fcm.googleapis.com/abc123def456',
      ]) {
        await expect(tentar(mau)).rejects.toThrow(/check/)
      }
      for (const bom of [
        'https://web.push.apple.com/QAbc123def456ghi789jkl',
        'https://updates.push.services.mozilla.com/wpush/v2/abc123def456',
        'https://wns2-par02p.notify.windows.com/w/?token=abc123',
      ]) {
        await expect(tentar(bom)).resolves.toHaveLength(0)
        await como(ELA, 'delete from public.subscricoes_push')
      }
    })

    it('o mesmo telemóvel não se regista duas vezes', async () => {
      await expect(
        como(PAULO, `insert into public.subscricoes_push (endpoint, p256dh, auth) values ($1, $2, $3)`, [
          ENDPOINT,
          ...CHAVES,
        ]),
      ).rejects.toThrow(/unique/)
    })

    it('a pessoa liga e desliga as novidades, mas não muda mais nada nem mexe nas do par', async () => {
      expect(
        await como(PAULO, `update public.subscricoes_push set novidades = false returning novidades`),
      ).toEqual([{ novidades: false }])
      await expect(
        como(PAULO, `update public.subscricoes_push set endpoint = 'https://fcm.googleapis.com/fcm/send/x123456789012'`),
      ).rejects.toThrow(/permission denied/)
      await expect(
        como(PAULO, `update public.subscricoes_push set membro_id = gen_random_uuid()`),
      ).rejects.toThrow(/permission denied/)
      expect(await como(ELA, `update public.subscricoes_push set novidades = true returning id`)).toEqual([])
    })

    it('a pessoa apaga a sua; o par não apaga', async () => {
      expect(await como(ELA, 'delete from public.subscricoes_push returning id')).toEqual([])
      expect(await como(PAULO, 'delete from public.subscricoes_push returning id')).toHaveLength(1)
    })
  })

  describe('a função "avisar" (chave de serviço)', () => {
    const comoServico = async <T = Record<string, unknown>>(sql: string): Promise<T[]> => {
      await db.exec('reset role')
      await db.exec('set role service_role')
      try {
        return (await db.query<T>(sql)).rows
      } finally {
        await db.exec('reset role')
      }
    }

    it('lê o que precisa para avisar', async () => {
      for (const tabela of ['casais', 'membros', 'recados', 'memorias', 'dates', 'presentes', 'notas', 'subscricoes_push']) {
        await expect(comoServico(`select 1 from public.${tabela} limit 1`)).resolves.toBeDefined()
      }
    })

    it('regista avisos enviados, sem repetir a mesma chave', async () => {
      await comoServico(`insert into public.avisos_enviados (chave) values ('teste:1')`)
      expect(
        await comoServico(`insert into public.avisos_enviados (chave) values ('teste:1') on conflict do nothing returning chave`),
      ).toEqual([])
    })

    it('não escreve nem apaga em mais nada', async () => {
      await expect(comoServico(`delete from public.casais`)).rejects.toThrow(/permission denied/)
      await expect(comoServico(`update public.recados set texto = 'x'`)).rejects.toThrow(/permission denied/)
      await expect(comoServico(`insert into public.recados (texto) values ('x')`)).rejects.toThrow(/permission denied/)
      await expect(comoServico(`delete from public.avisos_enviados`)).rejects.toThrow(/permission denied/)
    })
  })

  describe('registo de avisos enviados', () => {
    it('as pessoas da app não lhe tocam', async () => {
      for (const quem of [PAULO, ELA, INTRUSO, null]) {
        await expect(como(quem, 'select * from public.avisos_enviados')).rejects.toThrow(/permission denied/)
        await expect(como(quem, `insert into public.avisos_enviados (chave) values ('x')`)).rejects.toThrow(
          /permission denied/,
        )
      }
    })
  })

  describe('pedidos à função "avisar"', () => {
    const pedidosDe = async (tipo: string) =>
      (await db.query<{ body: { tipo: string; id: string } }>(`select body from net.pedidos where body->>'tipo' = $1`, [tipo]))
        .rows.map((r) => r.body)

    it('um recado novo pede o aviso, só com o tipo e o id', async () => {
      const [r] = await como<{ id: string }>(PAULO, `insert into public.recados (texto) values ('Olá') returning id`)
      expect(await pedidosDe('recado')).toContainEqual({ tipo: 'recado', id: r.id })
    })

    it('memórias, dates, presentes e notas novos também', async () => {
      const [m] = await como<{ id: string }>(
        PAULO,
        `insert into public.memorias (titulo, dia) values ('Praia', '2026-07-01') returning id`,
      )
      const [d] = await como<{ id: string }>(PAULO, `insert into public.dates (titulo) values ('Cinema') returning id`)
      const [p] = await como<{ id: string }>(PAULO, `insert into public.presentes (titulo) values ('Livro') returning id`)
      const [n] = await como<{ id: string }>(PAULO, `insert into public.notas (titulo) values ('Viagem') returning id`)
      expect(await pedidosDe('memoria')).toContainEqual({ tipo: 'memoria', id: m.id })
      expect(await pedidosDe('date')).toContainEqual({ tipo: 'date', id: d.id })
      expect(await pedidosDe('presente')).toContainEqual({ tipo: 'presente', id: p.id })
      expect(await pedidosDe('nota')).toContainEqual({ tipo: 'nota', id: n.id })
    })

    it('reservar um presente em segredo NÃO avisa ninguém', async () => {
      const antes = (await db.query('select count(*)::int as n from net.pedidos')).rows[0] as { n: number }
      const [p] = await como<{ id: string }>(ELA, `insert into public.presentes (titulo) values ('Cachecol') returning id`)
      await como(PAULO, `insert into public.presente_reservas (presente_id) values ($1)`, [p.id])
      const depois = (await db.query('select count(*)::int as n from net.pedidos')).rows[0] as { n: number }
      // só o pedido do presente novo (a reserva não faz pedido nenhum)
      expect(depois.n - antes.n).toBe(1)
    })

    it('editar ou apagar não pede avisos', async () => {
      const [n] = await como<{ id: string }>(PAULO, `select id from public.notas limit 1`)
      const antes = (await db.query('select count(*)::int as n from net.pedidos')).rows[0] as { n: number }
      await como(PAULO, `update public.notas set titulo = 'Viagem a dois' where id = $1`, [n.id])
      await como(PAULO, `delete from public.notas where id = $1`, [n.id])
      const depois = (await db.query('select count(*)::int as n from net.pedidos')).rows[0] as { n: number }
      expect(depois.n).toBe(antes.n)
    })

    it('se o pedido falhar, guardar funciona na mesma', async () => {
      await db.exec(`alter function net.http_post(text, jsonb, jsonb, jsonb, integer) rename to http_post_ok`)
      await db.exec(`
        create function net.http_post(
          url text, body jsonb default '{}'::jsonb, params jsonb default '{}'::jsonb,
          headers jsonb default '{}'::jsonb, timeout_milliseconds integer default 5000
        ) returns bigint language plpgsql as $f$ begin raise exception 'sem rede'; end $f$
      `)
      try {
        const [r] = await como<{ id: string }>(PAULO, `insert into public.recados (texto) values ('Mesmo assim') returning id`)
        expect(r.id).toBeTruthy()
      } finally {
        await db.exec('drop function net.http_post(text, jsonb, jsonb, jsonb, integer)')
        await db.exec('alter function net.http_post_ok(text, jsonb, jsonb, jsonb, integer) rename to http_post')
      }
    })

    it('as pessoas da app não chamam a função dos gatilhos', async () => {
      await expect(como(PAULO, 'select public.avisar_novidade()')).rejects.toThrow(/permission denied/)
    })
  })
})

describe('perfil e aparelhos', () => {
  let codigo = ''
  let nomePaulo = ''
  let nomeEla = ''

  beforeAll(async () => {
    ;[{ codigo_convite: codigo }] = await como<{ codigo_convite: string }>(
      PAULO,
      'select codigo_convite from public.casais',
    )
    // O Paulo também entra no computador, com o mesmo nome; a Ela entra no dela
    const nomes = await como<{ id: string; nome: string }>(PAULO, 'select id, nome from public.membros')
    const euPaulo = (await como<{ membro_id: string }>(PAULO, 'select membro_id from public.aparelhos'))[0].membro_id
    nomePaulo = nomes.find((m) => m.id === euPaulo)?.nome ?? ''
    nomeEla = nomes.find((m) => m.id !== euPaulo)?.nome ?? ''
    await como(PC_DO_PAULO, `select public.entrar_casal($1, $2)`, [codigo, nomePaulo])
    await como(PC_DA_ELA, `select public.entrar_casal($1, $2)`, [codigo, nomeEla])
  })

  it('cada pessoa vê os seus aparelhos, com o próprio marcado, e não os do par', async () => {
    const doPaulo = await como<{ id: string; este: boolean }>(PAULO, 'select id, este from public.meus_aparelhos()')
    expect(doPaulo.map((a) => a.id).sort()).toContain(PC_DO_PAULO)
    expect(doPaulo.map((a) => a.id)).not.toContain(PC_DA_ELA)
    expect(doPaulo.filter((a) => a.este).map((a) => a.id)).toEqual([PAULO])

    const daEla = await como<{ id: string }>(PC_DA_ELA, 'select id from public.meus_aparelhos()')
    expect(daEla.map((a) => a.id)).not.toContain(PC_DO_PAULO)
  })

  it('quem não tem casal não vê aparelhos nenhuns e anónimos não chamam', async () => {
    expect(await como(INTRUSO, 'select * from public.meus_aparelhos()')).toEqual([])
    await expect(como(null, 'select * from public.meus_aparelhos()')).rejects.toThrow(/permission denied/)
  })

  it('o aparelho guarda o nome e a data da última vez; só mexe no seu', async () => {
    await como(PC_DO_PAULO, `select public.registar_aparelho('Computador')`)
    const aparelhos = await como<{ id: string; nome: string | null }>(
      PAULO,
      'select id, nome from public.meus_aparelhos()',
    )
    expect(aparelhos.find((a) => a.id === PC_DO_PAULO)?.nome).toBe('Computador')
    expect(aparelhos.find((a) => a.id === PAULO)?.nome).toBeNull()
  })

  it('registar sem nome só atualiza a data e mantém o nome', async () => {
    await como(PC_DO_PAULO, `select public.registar_aparelho(null)`)
    await como(PC_DO_PAULO, `select public.registar_aparelho('   ')`)
    const [a] = await como<{ nome: string }>(PC_DO_PAULO, 'select nome from public.meus_aparelhos() where este')
    expect(a.nome).toBe('Computador')
  })

  it('um nome de aparelho enorme é recusado', async () => {
    await expect(como(PAULO, `select public.registar_aparelho($1)`, ['x'.repeat(41)])).rejects.toThrow()
  })

  it('não se escreve direto na tabela dos aparelhos', async () => {
    await expect(como(PAULO, `update public.aparelhos set nome = 'x'`)).rejects.toThrow(/permission denied/)
    await expect(como(PAULO, `delete from public.aparelhos`)).rejects.toThrow(/permission denied/)
  })

  it('não se tira o próprio aparelho nem o do par', async () => {
    expect(await como(PAULO, 'select public.remover_aparelho($1)', [PAULO])).toEqual([{ remover_aparelho: 0 }])
    expect(await como(PAULO, 'select public.remover_aparelho($1)', [PC_DA_ELA])).toEqual([{ remover_aparelho: 0 }])
    expect(await como(INTRUSO, 'select public.remover_aparelho($1)', [PC_DO_PAULO])).toEqual([{ remover_aparelho: 0 }])
    expect(await como(PC_DO_PAULO, 'select 1 from public.meus_aparelhos() where este')).toHaveLength(1)
    expect(await como(PC_DA_ELA, 'select 1 from public.meus_aparelhos() where este')).toHaveLength(1)
  })

  it('tira-se da lista outro aparelho da mesma pessoa', async () => {
    expect(await como(PAULO, 'select public.remover_aparelho($1)', [PC_DO_PAULO])).toEqual([{ remover_aparelho: 1 }])
    const ids = (await como<{ id: string }>(PAULO, 'select id from public.meus_aparelhos()')).map((a) => a.id)
    expect(ids).not.toContain(PC_DO_PAULO)
    // o aparelho tirado já não tem casal
    expect(await como(PC_DO_PAULO, 'select 1 from public.casais')).toEqual([])
  })

  it('a pessoa muda o nome e o avatar; só os seus', async () => {
    await como(PAULO, `update public.membros set nome = 'Paulo M', avatar = '🐻' where id = public.meu_membro_id()`)
    const vistos = await como<{ nome: string; avatar: string | null }>(PC_DA_ELA, 'select nome, avatar from public.membros')
    expect(vistos.find((m) => m.nome === 'Paulo M')?.avatar).toBe('🐻')

    // não muda o do par (a regra por linha ignora a alteração sem erro)
    await como(PAULO, `update public.membros set avatar = '💥' where nome = $1`, [nomeEla])
    const ela = await como<{ avatar: string | null }>(PC_DA_ELA, `select avatar from public.membros where nome = $1`, [nomeEla])
    expect(ela[0].avatar).toBeNull()
  })

  it('o nome não pode repetir o do par nem ficar vazio; o avatar tem limite', async () => {
    await expect(
      como(PAULO, `update public.membros set nome = lower($1) where id = public.meu_membro_id()`, [nomeEla]),
    ).rejects.toThrow(/membros_nome_unico/)
    await expect(
      como(PAULO, `update public.membros set nome = '  ' where id = public.meu_membro_id()`),
    ).rejects.toThrow()
    await expect(
      como(PAULO, `update public.membros set avatar = $1 where id = public.meu_membro_id()`, ['x'.repeat(13)]),
    ).rejects.toThrow()
  })
})

describe('etapa 11: mais coisas a dois', () => {
  // PAULO e PC_DA_ELA são o casal; OUTRO é de outro casal; INTRUSO não tem casal
  describe('contagens e desejos (os dois mexem em tudo)', () => {
    it('os dois criam, vêem e editam; outros casais não', async () => {
      await como(PAULO, `insert into public.contagens (titulo, dia, emoji) values ('Viagem', current_date + 30, '✈️')`)
      expect(await como(PC_DA_ELA, 'select titulo from public.contagens')).toEqual([{ titulo: 'Viagem' }])
      await como(PC_DA_ELA, `update public.contagens set titulo = 'Viagem a Paris'`)
      expect(await como(PAULO, 'select titulo from public.contagens')).toEqual([{ titulo: 'Viagem a Paris' }])
      expect(await como(OUTRO, 'select 1 from public.contagens')).toEqual([])
      expect(await como(INTRUSO, 'select 1 from public.contagens')).toEqual([])
      await expect(como(PAULO, `insert into public.contagens (titulo, dia) values ('  ', current_date)`)).rejects.toThrow()
    })

    it('ninguém escolhe o casal de uma contagem', async () => {
      await expect(
        como(PAULO, `insert into public.contagens (casal_id, titulo, dia) values (gen_random_uuid(), 'X', current_date)`),
      ).rejects.toThrow(/permission denied/)
    })

    it('desejos: criar, marcar como feito, categorias limitadas', async () => {
      await como(PAULO, `insert into public.desejos (titulo, categoria) values ('Ver a aurora boreal', 'viagem')`)
      await como(PC_DA_ELA, `update public.desejos set feito_em = current_date`)
      const [d] = await como<{ feito_em: string | null }>(PAULO, 'select feito_em from public.desejos')
      expect(d.feito_em).not.toBeNull()
      await expect(
        como(PAULO, `insert into public.desejos (titulo, categoria) values ('X', 'invalida')`),
      ).rejects.toThrow()
      expect(await como(OUTRO, 'select 1 from public.desejos')).toEqual([])
    })
  })

  describe('humor', () => {
    it('cada um define o seu, um por dia; o par vê', async () => {
      await como(PAULO, `select public.definir_humor(current_date, '😍', 'Dia ótimo')`)
      await como(PAULO, `select public.definir_humor(current_date, '😴', null)`) // muda, não duplica
      await como(PC_DA_ELA, `select public.definir_humor(current_date, '🥰', 'Contigo')`)
      const todos = await como<{ emoji: string }>(PC_DA_ELA, 'select emoji from public.humores order by emoji')
      expect(todos.map((h) => h.emoji).sort()).toEqual(['😴', '🥰'].sort())
      expect(await como(OUTRO, 'select 1 from public.humores')).toEqual([])
    })

    it('só aceita hoje (com um dia de folga) e não se escreve direto na tabela', async () => {
      await expect(como(PAULO, `select public.definir_humor(current_date - 5, '😍')`)).rejects.toThrow(/dia_invalido/)
      await expect(como(PAULO, `select public.definir_humor(current_date, '')`)).rejects.toThrow()
      await expect(
        como(PAULO, `insert into public.humores (dia, emoji) values (current_date, 'x')`),
      ).rejects.toThrow(/permission denied/)
      await expect(como(INTRUSO, `select public.definir_humor(current_date, '😍')`)).rejects.toThrow(/sem_sessao/)
    })
  })

  describe('pergunta do dia', () => {
    it('a resposta do par só aparece depois de responder', async () => {
      await como(PAULO, `insert into public.respostas (dia, pergunta, texto) values (current_date, 'P?', 'A minha')`)
      // a Ela ainda não respondeu: não vê a do Paulo
      expect(await como(PC_DA_ELA, 'select 1 from public.respostas')).toEqual([])
      // o Paulo vê a sua
      expect(await como(PAULO, 'select texto from public.respostas')).toEqual([{ texto: 'A minha' }])
      await como(PC_DA_ELA, `insert into public.respostas (dia, pergunta, texto) values (current_date, 'P?', 'A dela')`)
      expect((await como(PC_DA_ELA, 'select 1 from public.respostas')).length).toBe(2)
      expect((await como(PAULO, 'select 1 from public.respostas')).length).toBe(2)
    })

    it('uma resposta por dia; ninguém responde por outro nem em dias distantes', async () => {
      await expect(
        como(PAULO, `insert into public.respostas (dia, pergunta, texto) values (current_date, 'P?', 'outra')`),
      ).rejects.toThrow()
      await expect(
        como(PAULO, `insert into public.respostas (dia, pergunta, texto) values (current_date - 10, 'P?', 'antiga')`),
      ).rejects.toThrow()
      await expect(
        como(PAULO, `insert into public.respostas (membro_id, dia, pergunta, texto) values (gen_random_uuid(), current_date + 1, 'P?', 'x')`),
      ).rejects.toThrow(/permission denied/)
    })

    it('cada um edita e apaga só a sua', async () => {
      await como(PAULO, `update public.respostas set texto = 'Mudei' where texto = 'A minha'`)
      await como(PC_DA_ELA, `update public.respostas set texto = 'Hack' where texto = 'Mudei'`)
      expect(await como(PAULO, `select texto from public.respostas where texto in ('Mudei', 'Hack')`)).toEqual([{ texto: 'Mudei' }])
      await como(PC_DA_ELA, `delete from public.respostas where texto = 'Mudei'`)
      expect(await como(PAULO, `select 1 from public.respostas where texto = 'Mudei'`)).toHaveLength(1)
    })
  })

  describe('cartas para o futuro', () => {
    it('o par não vê a carta antes do dia; quem a escreveu vê sempre', async () => {
      await como(PAULO, `insert into public.cartas (titulo, texto, abre_em) values ('Para o futuro', 'Amo-te', current_date + 10)`)
      expect(await como(PAULO, 'select titulo from public.cartas')).toEqual([{ titulo: 'Para o futuro' }])
      expect(await como(PC_DA_ELA, 'select 1 from public.cartas')).toEqual([])
      expect(await como(OUTRO, 'select 1 from public.cartas')).toEqual([])
    })

    it('no dia em que abre, o par vê e marca como lida; o autor não', async () => {
      await como(PAULO, `insert into public.cartas (titulo, texto, abre_em) values ('Hoje', 'Olá', current_date)`)
      const [c] = await como<{ id: string }>(PC_DA_ELA, `select id from public.cartas where titulo = 'Hoje'`)
      await como(PC_DA_ELA, `update public.cartas set lida_em = now() where id = $1`, [c.id])
      expect((await como(PAULO, `select lida_em from public.cartas where titulo = 'Hoje'`))[0]).not.toEqual({ lida_em: null })
      // o autor não marca a sua como lida (a regra ignora a alteração sem erro)
      await como(PAULO, `update public.cartas set lida_em = null where titulo = 'Hoje'`)
      expect((await como(PC_DA_ELA, `select lida_em from public.cartas where titulo = 'Hoje'`))[0].lida_em).not.toBeNull()
    })

    it('não se escreve uma carta no passado nem em nome do par; só o autor apaga', async () => {
      await expect(
        como(PAULO, `insert into public.cartas (titulo, texto, abre_em) values ('Velha', 'x', current_date - 30)`),
      ).rejects.toThrow()
      await expect(
        como(PAULO, `insert into public.cartas (de_id, titulo, texto, abre_em) values (gen_random_uuid(), 'X', 'x', current_date)`),
      ).rejects.toThrow(/permission denied/)
      await como(PC_DA_ELA, `delete from public.cartas where titulo = 'Hoje'`)
      expect(await como(PAULO, `select 1 from public.cartas where titulo = 'Hoje'`)).toHaveLength(1)
      await como(PAULO, `delete from public.cartas where titulo = 'Hoje'`)
      expect(await como(PAULO, `select 1 from public.cartas where titulo = 'Hoje'`)).toEqual([])
    })
  })

  describe('álbum', () => {
    it('as fotos têm de estar na pasta do casal; os dois vêem; outros não', async () => {
      const [{ id }] = await como<{ id: string }>(PAULO, 'select id from public.casais')
      await como(PAULO, `insert into public.album_fotos (caminho, legenda, sitio, dia) values ($1, 'Praia', 'Cascais', current_date)`, [`${id}/abc.jpg`])
      await expect(
        como(PAULO, `insert into public.album_fotos (caminho, dia) values ('outro/abc.jpg', current_date)`),
      ).rejects.toThrow()
      expect(await como(PC_DA_ELA, 'select sitio from public.album_fotos')).toEqual([{ sitio: 'Cascais' }])
      expect(await como(OUTRO, 'select 1 from public.album_fotos')).toEqual([])
      await como(PC_DA_ELA, `update public.album_fotos set legenda = 'Sol'`)
      await como(PAULO, 'delete from public.album_fotos')
      expect(await como(PAULO, 'select 1 from public.album_fotos')).toEqual([])
    })
  })

  describe('cofre de segredos', () => {
    it('só o dono vê um segredo sem data de revelação', async () => {
      await como(PAULO, `insert into public.segredos (titulo, texto) values ('Surpresa', 'Bilhetes para Paris')`)
      expect(await como(PAULO, 'select titulo from public.segredos')).toEqual([{ titulo: 'Surpresa' }])
      expect(await como(PC_DA_ELA, 'select 1 from public.segredos')).toEqual([])
    })

    it('o par vê a partir do dia de revelação, mas nunca edita nem apaga', async () => {
      await como(PAULO, `insert into public.segredos (titulo, revela_em) values ('Futuro', current_date + 5)`)
      await como(PAULO, `insert into public.segredos (titulo, revela_em) values ('Hoje', current_date)`)
      expect(await como(PC_DA_ELA, 'select titulo from public.segredos')).toEqual([{ titulo: 'Hoje' }])
      await como(PC_DA_ELA, `update public.segredos set titulo = 'Hack'`)
      await como(PC_DA_ELA, 'delete from public.segredos')
      expect(await como(PAULO, 'select 1 from public.segredos')).toHaveLength(3)
      expect(await como(PAULO, `select 1 from public.segredos where titulo = 'Hack'`)).toEqual([])
    })

    it('ninguém cria segredos em nome do par', async () => {
      await expect(
        como(PC_DA_ELA, `insert into public.segredos (dono_id, titulo) values (gen_random_uuid(), 'X')`),
      ).rejects.toThrow(/permission denied/)
    })
  })

  it('quem não tem casal não escreve em nada disto', async () => {
    for (const sql of [
      `insert into public.contagens (titulo, dia) values ('X', current_date)`,
      `insert into public.desejos (titulo) values ('X')`,
      `insert into public.cartas (titulo, texto, abre_em) values ('X', 'x', current_date)`,
      `insert into public.segredos (titulo) values ('X')`,
    ]) {
      await expect(como(INTRUSO, sql)).rejects.toThrow()
    }
  })
})

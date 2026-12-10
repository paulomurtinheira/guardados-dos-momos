-- Guardados dos Momos — Etapa 3: casal sem contas (nome + código do casal).
-- Colar no Supabase: SQL Editor → New query → Run. Pode correr-se mais de uma vez.
--
-- Não há email nem palavra-passe. Cada telemóvel entra sozinho como utilizador anónimo
-- do Supabase (auth.uid() existe e as regras de acesso funcionam) e liga-se a um casal
-- com o código do casal e o nome da pessoa.
--
-- Modelo:
--   casais     um por casal (código do casal + datas do casal)
--   membros    uma linha por pessoa (máximo 2 por casal). É o "id" estável da pessoa:
--              os dados futuros (presentes, memórias...) apontam para membros.id
--   aparelhos  quais utilizadores anónimos (telemóveis ou instalações) são cada pessoa.
--              Reinstalar a app cria um aparelho novo, que se liga outra vez à mesma
--              pessoa com o código do casal e o mesmo nome. Os dados nunca se perdem.
--
-- Princípio: tudo é privado por defeito. Cada pessoa só vê o casal a que pertence.
-- Entrar num casal só é possível pelas funções criar_casal / entrar_casal.
-- O código do casal é a chave: quem o tiver (e souber o nome) entra. Não o partilhar.

create table if not exists public.casais (
  id uuid primary key default gen_random_uuid(),
  codigo_convite text not null unique,
  conhecemos date,
  namoro date,
  criado_em timestamptz not null default now(),
  constraint casais_ordem_das_datas check (conhecemos is null or namoro is null or conhecemos <= namoro)
);

create table if not exists public.membros (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null references public.casais (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  criado_em timestamptz not null default now()
);

create index if not exists membros_casal_id_idx on public.membros (casal_id);
-- O nome identifica a pessoa dentro do casal (sem distinguir maiúsculas nem espaços nas pontas)
create unique index if not exists membros_nome_unico on public.membros (casal_id, lower(btrim(nome)));

create table if not exists public.aparelhos (
  user_id uuid primary key references auth.users (id) on delete cascade,
  membro_id uuid not null references public.membros (id) on delete cascade,
  criado_em timestamptz not null default now()
);

create index if not exists aparelhos_membro_id_idx on public.aparelhos (membro_id);

alter table public.casais enable row level security;
alter table public.membros enable row level security;
alter table public.aparelhos enable row level security;

-- O Supabase dá permissões largas por defeito. Retirar tudo e dar só o necessário.
revoke all on public.casais from anon, authenticated;
revoke all on public.membros from anon, authenticated;
revoke all on public.aparelhos from anon, authenticated;

grant select on public.casais to authenticated;
grant update (conhecemos, namoro) on public.casais to authenticated; -- nunca o código do casal
grant select on public.membros to authenticated;
grant update (nome) on public.membros to authenticated;
grant select on public.aparelhos to authenticated; -- só o próprio, ver a política

-- Pessoa e casal de quem está a usar a app. security definer evita recursão nas políticas.
create or replace function public.meu_membro_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select membro_id from public.aparelhos where user_id = auth.uid()
$$;

create or replace function public.meu_casal_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.casal_id
  from public.aparelhos a
  join public.membros m on m.id = a.membro_id
  where a.user_id = auth.uid()
$$;

revoke all on function public.meu_membro_id() from public, anon;
revoke all on function public.meu_casal_id() from public, anon;
grant execute on function public.meu_membro_id() to authenticated;
grant execute on function public.meu_casal_id() to authenticated;

drop policy if exists casais_ver on public.casais;
create policy casais_ver on public.casais
  for select to authenticated
  using (id = public.meu_casal_id());

drop policy if exists casais_editar on public.casais;
create policy casais_editar on public.casais
  for update to authenticated
  using (id = public.meu_casal_id())
  with check (id = public.meu_casal_id());

drop policy if exists membros_ver on public.membros;
create policy membros_ver on public.membros
  for select to authenticated
  using (casal_id = public.meu_casal_id());

drop policy if exists membros_editar_o_meu on public.membros;
create policy membros_editar_o_meu on public.membros
  for update to authenticated
  using (id = public.meu_membro_id())
  with check (id = public.meu_membro_id());

drop policy if exists aparelhos_ver_o_meu on public.aparelhos;
create policy aparelhos_ver_o_meu on public.aparelhos
  for select to authenticated
  using (user_id = auth.uid());

-- Cria um casal novo com este telemóvel como a primeira pessoa. Devolve o código do casal.
create or replace function public.criar_casal(p_nome text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_codigo text;
  v_casal uuid;
  v_membro uuid;
begin
  if v_user is null then
    raise exception 'sem_sessao';
  end if;
  if exists (select 1 from public.aparelhos where user_id = v_user) then
    raise exception 'ja_tem_casal';
  end if;

  -- 10 caracteres hexadecimais de um UUID aleatório (40 bits)
  loop
    v_codigo := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    exit when not exists (select 1 from public.casais where codigo_convite = v_codigo);
  end loop;

  insert into public.casais (codigo_convite) values (v_codigo) returning id into v_casal;
  insert into public.membros (casal_id, nome) values (v_casal, btrim(p_nome)) returning id into v_membro;
  insert into public.aparelhos (user_id, membro_id) values (v_user, v_membro);
  return v_codigo;
end;
$$;

-- Liga este telemóvel a um casal existente com o código do casal (maiúsculas, minúsculas e hífens
-- são indiferentes). Se já existe alguém com este nome no casal, este telemóvel passa a ser essa
-- pessoa (é assim que se recupera o lugar depois de reinstalar a app). Senão entra uma pessoa nova,
-- se ainda houver lugar (máximo 2).
create or replace function public.entrar_casal(p_codigo text, p_nome text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_casal uuid;
  v_membro uuid;
  v_nome text := btrim(coalesce(p_nome, ''));
begin
  if v_user is null then
    raise exception 'sem_sessao';
  end if;
  if exists (select 1 from public.aparelhos where user_id = v_user) then
    raise exception 'ja_tem_casal';
  end if;

  -- "for update" bloqueia o casal: duas entradas ao mesmo tempo não passam o limite de 2
  select id into v_casal
  from public.casais
  where codigo_convite = upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g'))
  for update;

  if v_casal is null then
    raise exception 'codigo_invalido';
  end if;

  select id into v_membro
  from public.membros
  where casal_id = v_casal and lower(btrim(nome)) = lower(v_nome);

  if v_membro is null then
    if (select count(*) from public.membros where casal_id = v_casal) >= 2 then
      raise exception 'casal_cheio';
    end if;
    insert into public.membros (casal_id, nome) values (v_casal, v_nome) returning id into v_membro;
  end if;

  insert into public.aparelhos (user_id, membro_id) values (v_user, v_membro);
end;
$$;

revoke all on function public.criar_casal(text) from public, anon;
revoke all on function public.entrar_casal(text, text) from public, anon;
grant execute on function public.criar_casal(text) to authenticated;
grant execute on function public.entrar_casal(text, text) to authenticated;

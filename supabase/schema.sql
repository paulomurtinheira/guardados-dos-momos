-- Guardados dos Momos — Etapa 3: casal sem contas (nome + código do casal);
-- Etapa 4: dates, tiers e fotos; Etapa 5: presentes; Etapa 6: memórias; Etapa 7: recados, listas e notas; Etapa 8: avisos no telemóvel (no fim deste ficheiro).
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

-- ============================================================================
-- Etapa 4: dates, tiers e fotos
--
--   dates       ideias, dates marcados e dates feitos do casal (uma foto opcional)
--   date_tiers  a tier (S a D) que cada pessoa dá a cada date. Cada um só mexe na sua
--   Fotos       bucket privado "dates", ficheiros em <id do casal>/<nome>.jpg
-- ============================================================================

create table if not exists public.dates (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  local text check (local is null or char_length(local) <= 120),
  nota text check (nota is null or char_length(nota) <= 1000),
  estado text not null default 'ideia' check (estado in ('ideia', 'marcado', 'feito')),
  -- dia marcado (estado "marcado") ou dia em que foi (estado "feito")
  quando date,
  -- caminho da foto no bucket "dates"
  foto text check (foto is null or char_length(foto) <= 200),
  criado_por uuid default public.meu_membro_id() references public.membros (id) on delete set null,
  criado_em timestamptz not null default now(),
  constraint dates_estado_precisa_de_dia check (estado = 'ideia' or quando is not null)
);

create index if not exists dates_casal_estado_idx on public.dates (casal_id, estado);

create table if not exists public.date_tiers (
  date_id uuid not null references public.dates (id) on delete cascade,
  membro_id uuid not null references public.membros (id) on delete cascade,
  tier text not null check (tier in ('S', 'A', 'B', 'C', 'D')),
  primary key (date_id, membro_id)
);

alter table public.dates enable row level security;
alter table public.date_tiers enable row level security;

revoke all on public.dates from anon, authenticated;
revoke all on public.date_tiers from anon, authenticated;

-- casal_id e criado_por vêm sempre do próprio telemóvel (valores por defeito): ninguém os escolhe
grant select, delete on public.dates to authenticated;
grant insert (titulo, local, nota, estado, quando, foto) on public.dates to authenticated;
grant update (titulo, local, nota, estado, quando, foto) on public.dates to authenticated;
grant select, delete on public.date_tiers to authenticated;
grant insert (date_id, membro_id, tier) on public.date_tiers to authenticated;
grant update (tier) on public.date_tiers to authenticated;

drop policy if exists dates_ver on public.dates;
create policy dates_ver on public.dates
  for select to authenticated
  using (casal_id = public.meu_casal_id());

drop policy if exists dates_criar on public.dates;
create policy dates_criar on public.dates
  for insert to authenticated
  with check (casal_id = public.meu_casal_id());

drop policy if exists dates_editar on public.dates;
create policy dates_editar on public.dates
  for update to authenticated
  using (casal_id = public.meu_casal_id())
  with check (casal_id = public.meu_casal_id());

drop policy if exists dates_apagar on public.dates;
create policy dates_apagar on public.dates
  for delete to authenticated
  using (casal_id = public.meu_casal_id());

-- Os subselects abaixo correm com as regras de quem pergunta: só se vêem dates do próprio casal
drop policy if exists date_tiers_ver on public.date_tiers;
create policy date_tiers_ver on public.date_tiers
  for select to authenticated
  using (exists (select 1 from public.dates d where d.id = date_id));

drop policy if exists date_tiers_criar on public.date_tiers;
create policy date_tiers_criar on public.date_tiers
  for insert to authenticated
  with check (
    membro_id = public.meu_membro_id()
    and exists (select 1 from public.dates d where d.id = date_id)
  );

drop policy if exists date_tiers_editar on public.date_tiers;
create policy date_tiers_editar on public.date_tiers
  for update to authenticated
  using (membro_id = public.meu_membro_id())
  with check (membro_id = public.meu_membro_id());

drop policy if exists date_tiers_apagar on public.date_tiers;
create policy date_tiers_apagar on public.date_tiers
  for delete to authenticated
  using (membro_id = public.meu_membro_id());

-- Fotos: bucket privado, só JPEG até 1,5 MB (a app reduz as fotos antes de as enviar).
-- Cada casal só acede à pasta com o seu id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dates', 'dates', false, 1572864, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 1572864, allowed_mime_types = array['image/jpeg'];

drop policy if exists dates_fotos_ver on storage.objects;
create policy dates_fotos_ver on storage.objects
  for select to authenticated
  using (bucket_id = 'dates' and (storage.foldername(name))[1] = public.meu_casal_id()::text);

drop policy if exists dates_fotos_criar on storage.objects;
create policy dates_fotos_criar on storage.objects
  for insert to authenticated
  with check (bucket_id = 'dates' and (storage.foldername(name))[1] = public.meu_casal_id()::text);

drop policy if exists dates_fotos_editar on storage.objects;
create policy dates_fotos_editar on storage.objects
  for update to authenticated
  using (bucket_id = 'dates' and (storage.foldername(name))[1] = public.meu_casal_id()::text)
  with check (bucket_id = 'dates' and (storage.foldername(name))[1] = public.meu_casal_id()::text);

drop policy if exists dates_fotos_apagar on storage.objects;
create policy dates_fotos_apagar on storage.objects
  for delete to authenticated
  using (bucket_id = 'dates' and (storage.foldername(name))[1] = public.meu_casal_id()::text);
-- ============================================================================
-- Etapa 5: presentes
--
--   presentes          a lista de desejos de cada pessoa (o casal inteiro vê as duas)
--   presente_reservas  "vou oferecer": só quem reservou vê a sua reserva. Quem é dono do
--                      presente nunca vê nada (nem que existe uma reserva), e não pode
--                      reservar os seus próprios presentes
-- ============================================================================

create table if not exists public.presentes (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  dono_id uuid not null default public.meu_membro_id() references public.membros (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  link text check (link is null or (char_length(link) <= 500 and link ~* '^https?://')),
  nota text check (nota is null or char_length(nota) <= 500),
  -- quando o dono recebeu o presente
  recebido_em timestamptz,
  criado_em timestamptz not null default now()
);

create index if not exists presentes_casal_idx on public.presentes (casal_id, dono_id);

create table if not exists public.presente_reservas (
  presente_id uuid primary key references public.presentes (id) on delete cascade,
  reservado_por uuid not null default public.meu_membro_id() references public.membros (id) on delete cascade,
  criado_em timestamptz not null default now()
);

alter table public.presentes enable row level security;
alter table public.presente_reservas enable row level security;

revoke all on public.presentes from anon, authenticated;
revoke all on public.presente_reservas from anon, authenticated;

-- casal_id e dono_id vêm sempre do próprio telemóvel (valores por defeito)
grant select, delete on public.presentes to authenticated;
grant insert (titulo, link, nota) on public.presentes to authenticated;
grant update (titulo, link, nota, recebido_em) on public.presentes to authenticated;
grant select, delete on public.presente_reservas to authenticated;
grant insert (presente_id) on public.presente_reservas to authenticated;

drop policy if exists presentes_ver on public.presentes;
create policy presentes_ver on public.presentes
  for select to authenticated
  using (casal_id = public.meu_casal_id());

drop policy if exists presentes_criar on public.presentes;
create policy presentes_criar on public.presentes
  for insert to authenticated
  with check (casal_id = public.meu_casal_id() and dono_id = public.meu_membro_id());

drop policy if exists presentes_editar on public.presentes;
create policy presentes_editar on public.presentes
  for update to authenticated
  using (dono_id = public.meu_membro_id())
  with check (dono_id = public.meu_membro_id() and casal_id = public.meu_casal_id());

drop policy if exists presentes_apagar on public.presentes;
create policy presentes_apagar on public.presentes
  for delete to authenticated
  using (dono_id = public.meu_membro_id());

drop policy if exists reservas_ver_a_minha on public.presente_reservas;
create policy reservas_ver_a_minha on public.presente_reservas
  for select to authenticated
  using (reservado_por = public.meu_membro_id());

-- Só se reserva um presente do casal que não é meu (o subselect só vê presentes do meu casal)
drop policy if exists reservas_criar on public.presente_reservas;
create policy reservas_criar on public.presente_reservas
  for insert to authenticated
  with check (
    reservado_por = public.meu_membro_id()
    and exists (
      select 1 from public.presentes p
      where p.id = presente_id and p.dono_id <> public.meu_membro_id()
    )
  );

drop policy if exists reservas_apagar_a_minha on public.presente_reservas;
create policy reservas_apagar_a_minha on public.presente_reservas
  for delete to authenticated
  using (reservado_por = public.meu_membro_id());
-- ============================================================================
-- Etapa 6: livro de memórias
--
--   memorias        uma memória: dia, título, texto (o livro agrupa-as por mês)
--   memoria_fotos   até 6 fotos por memória
--   Fotos           bucket privado "memorias", ficheiros em <id do casal>/<nome>.jpg
-- ============================================================================

create table if not exists public.memorias (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  texto text check (texto is null or char_length(texto) <= 3000),
  dia date not null,
  criado_por uuid default public.meu_membro_id() references public.membros (id) on delete set null,
  criado_em timestamptz not null default now()
);

create index if not exists memorias_casal_dia_idx on public.memorias (casal_id, dia desc);

create table if not exists public.memoria_fotos (
  id uuid primary key default gen_random_uuid(),
  memoria_id uuid not null references public.memorias (id) on delete cascade,
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  -- caminho da foto no bucket "memorias": tem de estar na pasta do casal
  caminho text not null check (char_length(caminho) <= 200 and caminho like casal_id::text || '/%'),
  ordem integer not null default 0 check (ordem between 0 and 5),
  criado_em timestamptz not null default now(),
  unique (memoria_id, ordem)
);

alter table public.memorias enable row level security;
alter table public.memoria_fotos enable row level security;

revoke all on public.memorias from anon, authenticated;
revoke all on public.memoria_fotos from anon, authenticated;

-- casal_id e criado_por vêm sempre do próprio telemóvel (valores por defeito): ninguém os escolhe
grant select, delete on public.memorias to authenticated;
grant insert (titulo, texto, dia) on public.memorias to authenticated;
grant update (titulo, texto, dia) on public.memorias to authenticated;
grant select, delete on public.memoria_fotos to authenticated;
grant insert (memoria_id, caminho, ordem) on public.memoria_fotos to authenticated;

drop policy if exists memorias_ver on public.memorias;
create policy memorias_ver on public.memorias
  for select to authenticated
  using (casal_id = public.meu_casal_id());

drop policy if exists memorias_criar on public.memorias;
create policy memorias_criar on public.memorias
  for insert to authenticated
  with check (casal_id = public.meu_casal_id());

drop policy if exists memorias_editar on public.memorias;
create policy memorias_editar on public.memorias
  for update to authenticated
  using (casal_id = public.meu_casal_id())
  with check (casal_id = public.meu_casal_id());

drop policy if exists memorias_apagar on public.memorias;
create policy memorias_apagar on public.memorias
  for delete to authenticated
  using (casal_id = public.meu_casal_id());

drop policy if exists memoria_fotos_ver on public.memoria_fotos;
create policy memoria_fotos_ver on public.memoria_fotos
  for select to authenticated
  using (casal_id = public.meu_casal_id());

-- A memória tem de ser do meu casal (o subselect só vê as do meu casal).
-- O máximo de 6 fotos vem de "ordem entre 0 e 5" mais "unique (memoria_id, ordem)".
drop policy if exists memoria_fotos_criar on public.memoria_fotos;
create policy memoria_fotos_criar on public.memoria_fotos
  for insert to authenticated
  with check (
    casal_id = public.meu_casal_id()
    and exists (select 1 from public.memorias m where m.id = memoria_id)
  );

drop policy if exists memoria_fotos_apagar on public.memoria_fotos;
create policy memoria_fotos_apagar on public.memoria_fotos
  for delete to authenticated
  using (casal_id = public.meu_casal_id());

-- Ficheiros: bucket privado, só JPEG até 1,5 MB (a app reduz as fotos antes de as enviar).
-- Cada casal só acede à pasta com o seu id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memorias', 'memorias', false, 1572864, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 1572864, allowed_mime_types = array['image/jpeg'];

drop policy if exists memorias_fotos_ver on storage.objects;
create policy memorias_fotos_ver on storage.objects
  for select to authenticated
  using (bucket_id = 'memorias' and (storage.foldername(name))[1] = public.meu_casal_id()::text);

drop policy if exists memorias_fotos_criar on storage.objects;
create policy memorias_fotos_criar on storage.objects
  for insert to authenticated
  with check (bucket_id = 'memorias' and (storage.foldername(name))[1] = public.meu_casal_id()::text);

drop policy if exists memorias_fotos_apagar on storage.objects;
create policy memorias_fotos_apagar on storage.objects
  for delete to authenticated
  using (bucket_id = 'memorias' and (storage.foldername(name))[1] = public.meu_casal_id()::text);
-- ============================================================================
-- Etapa 7: recados, listas e notas
--
--   recados       mensagens curtas de um para o outro. Quem recebe marca como lido
--   listas        listas partilhadas (compras, filmes, sítios...) com itens que se riscam
--   lista_itens   os itens de cada lista
--   notas         cadernos de texto partilhados
-- Os dois do casal podem mexer em tudo, menos nos recados: só se apaga o que se escreveu
-- e só quem recebe os marca como lidos.
-- ============================================================================

create table if not exists public.recados (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  de_id uuid not null default public.meu_membro_id() references public.membros (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 300),
  lido_em timestamptz,
  criado_em timestamptz not null default now()
);

create index if not exists recados_casal_idx on public.recados (casal_id, criado_em desc);

create table if not exists public.listas (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 60),
  criado_por uuid default public.meu_membro_id() references public.membros (id) on delete set null,
  criado_em timestamptz not null default now()
);

create table if not exists public.lista_itens (
  id uuid primary key default gen_random_uuid(),
  lista_id uuid not null references public.listas (id) on delete cascade,
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  texto text not null check (char_length(btrim(texto)) between 1 and 120),
  feito boolean not null default false,
  criado_em timestamptz not null default now()
);

create index if not exists lista_itens_lista_idx on public.lista_itens (lista_id, criado_em);

create table if not exists public.notas (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  texto text check (texto is null or char_length(texto) <= 10000),
  criado_por uuid default public.meu_membro_id() references public.membros (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- A data da última alteração é sempre a da base de dados, nunca a do telemóvel
create or replace function public.notas_tocar() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

drop trigger if exists notas_tocar on public.notas;
create trigger notas_tocar before update on public.notas
  for each row execute function public.notas_tocar();

alter table public.recados enable row level security;
alter table public.listas enable row level security;
alter table public.lista_itens enable row level security;
alter table public.notas enable row level security;

revoke all on public.recados from anon, authenticated;
revoke all on public.listas from anon, authenticated;
revoke all on public.lista_itens from anon, authenticated;
revoke all on public.notas from anon, authenticated;

-- casal_id, de_id e criado_por vêm sempre do próprio telemóvel (valores por defeito)
grant select, delete on public.recados to authenticated;
grant insert (texto) on public.recados to authenticated;
grant update (lido_em) on public.recados to authenticated;
grant select, delete on public.listas to authenticated;
grant insert (titulo) on public.listas to authenticated;
grant update (titulo) on public.listas to authenticated;
grant select, delete on public.lista_itens to authenticated;
grant insert (lista_id, texto) on public.lista_itens to authenticated;
grant update (texto, feito) on public.lista_itens to authenticated;
grant select, delete on public.notas to authenticated;
grant insert (titulo, texto) on public.notas to authenticated;
grant update (titulo, texto) on public.notas to authenticated;

-- Recados
drop policy if exists recados_ver on public.recados;
create policy recados_ver on public.recados
  for select to authenticated
  using (casal_id = public.meu_casal_id());

drop policy if exists recados_criar on public.recados;
create policy recados_criar on public.recados
  for insert to authenticated
  with check (casal_id = public.meu_casal_id() and de_id = public.meu_membro_id());

-- Só quem recebe (não quem escreveu) marca como lido
drop policy if exists recados_marcar_lido on public.recados;
create policy recados_marcar_lido on public.recados
  for update to authenticated
  using (casal_id = public.meu_casal_id() and de_id <> public.meu_membro_id())
  with check (casal_id = public.meu_casal_id() and de_id <> public.meu_membro_id());

drop policy if exists recados_apagar_o_meu on public.recados;
create policy recados_apagar_o_meu on public.recados
  for delete to authenticated
  using (de_id = public.meu_membro_id());

-- Listas e itens: os dois do casal mexem em tudo
drop policy if exists listas_ver on public.listas;
create policy listas_ver on public.listas
  for select to authenticated using (casal_id = public.meu_casal_id());

drop policy if exists listas_criar on public.listas;
create policy listas_criar on public.listas
  for insert to authenticated with check (casal_id = public.meu_casal_id());

drop policy if exists listas_editar on public.listas;
create policy listas_editar on public.listas
  for update to authenticated
  using (casal_id = public.meu_casal_id()) with check (casal_id = public.meu_casal_id());

drop policy if exists listas_apagar on public.listas;
create policy listas_apagar on public.listas
  for delete to authenticated using (casal_id = public.meu_casal_id());

drop policy if exists lista_itens_ver on public.lista_itens;
create policy lista_itens_ver on public.lista_itens
  for select to authenticated using (casal_id = public.meu_casal_id());

-- O subselect só vê listas do meu casal
drop policy if exists lista_itens_criar on public.lista_itens;
create policy lista_itens_criar on public.lista_itens
  for insert to authenticated
  with check (
    casal_id = public.meu_casal_id()
    and exists (select 1 from public.listas l where l.id = lista_id)
  );

drop policy if exists lista_itens_editar on public.lista_itens;
create policy lista_itens_editar on public.lista_itens
  for update to authenticated
  using (casal_id = public.meu_casal_id()) with check (casal_id = public.meu_casal_id());

drop policy if exists lista_itens_apagar on public.lista_itens;
create policy lista_itens_apagar on public.lista_itens
  for delete to authenticated using (casal_id = public.meu_casal_id());

-- Notas
drop policy if exists notas_ver on public.notas;
create policy notas_ver on public.notas
  for select to authenticated using (casal_id = public.meu_casal_id());

drop policy if exists notas_criar on public.notas;
create policy notas_criar on public.notas
  for insert to authenticated with check (casal_id = public.meu_casal_id());

drop policy if exists notas_editar on public.notas;
create policy notas_editar on public.notas
  for update to authenticated
  using (casal_id = public.meu_casal_id()) with check (casal_id = public.meu_casal_id());

drop policy if exists notas_apagar on public.notas;
create policy notas_apagar on public.notas
  for delete to authenticated using (casal_id = public.meu_casal_id());

-- ============================================================================
-- Etapa 8: avisos no telemóvel (notificações push)
--
--   subscricoes_push   o "endereço" de cada telemóvel para receber avisos. Cada pessoa só
--                      vê e mexe nas suas. Também guarda se quer os avisos de "novidades"
--   avisos_enviados    registo dos avisos já enviados (para nunca enviar o mesmo duas vezes).
--                      Ninguém da app lhe toca: só a função "avisar" (que usa a chave de serviço)
--
-- Quem envia é a função "avisar" (supabase/functions/avisar). A base de dados chama-a:
--   - quando se guarda um recado, memória, date, presente ou nota (gatilhos abaixo);
--   - todos os dias de manhã, para o mesversário e o lembrete de dates marcados.
-- Estes dois pedidos usam as extensões pg_net e pg_cron do Supabase.
-- ============================================================================

create table if not exists public.subscricoes_push (
  id uuid primary key default gen_random_uuid(),
  membro_id uuid not null default public.meu_membro_id() references public.membros (id) on delete cascade,
  -- Só os serviços de push dos navegadores (Chrome/Android, Apple, Firefox, Edge). A função envia
  -- para este endereço, por isso não pode ser um endereço qualquer
  endpoint text not null unique check (
    char_length(endpoint) between 20 and 1000
    and endpoint ~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
  ),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 8 and 100),
  -- avisos de memórias, dates, presentes e notas novos (os recados e os lembretes vão sempre)
  novidades boolean not null default true,
  criado_em timestamptz not null default now()
);

create index if not exists subscricoes_push_membro_idx on public.subscricoes_push (membro_id);

create table if not exists public.avisos_enviados (
  chave text primary key,
  criado_em timestamptz not null default now()
);

alter table public.subscricoes_push enable row level security;
alter table public.avisos_enviados enable row level security;

revoke all on public.subscricoes_push from anon, authenticated;
revoke all on public.avisos_enviados from anon, authenticated;

-- membro_id vem sempre do próprio telemóvel (valor por defeito)
grant select, delete on public.subscricoes_push to authenticated;
grant insert (endpoint, p256dh, auth) on public.subscricoes_push to authenticated;
grant update (novidades) on public.subscricoes_push to authenticated;

drop policy if exists subscricoes_push_ver on public.subscricoes_push;
create policy subscricoes_push_ver on public.subscricoes_push
  for select to authenticated using (membro_id = public.meu_membro_id());

drop policy if exists subscricoes_push_criar on public.subscricoes_push;
create policy subscricoes_push_criar on public.subscricoes_push
  for insert to authenticated with check (membro_id = public.meu_membro_id());

drop policy if exists subscricoes_push_mudar on public.subscricoes_push;
create policy subscricoes_push_mudar on public.subscricoes_push
  for update to authenticated
  using (membro_id = public.meu_membro_id()) with check (membro_id = public.meu_membro_id());

drop policy if exists subscricoes_push_apagar on public.subscricoes_push;
create policy subscricoes_push_apagar on public.subscricoes_push
  for delete to authenticated using (membro_id = public.meu_membro_id());

-- A função "avisar" entra com a chave de serviço (papel service_role): ignora as regras por linha,
-- mas precisa de permissão nas tabelas. Só o mínimo: ler o que vai avisar, e gerir as subscrições
-- e o registo de avisos enviados.
grant select on public.casais, public.membros, public.recados, public.memorias, public.dates,
  public.presentes, public.notas to service_role;
grant select, delete on public.subscricoes_push to service_role;
grant select, insert on public.avisos_enviados to service_role;

-- Extensões que fazem os pedidos à função. Se não existirem (por exemplo, nos testes locais)
-- o resto do esquema fica igual e os avisos simplesmente não saem.
do $$
begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise notice 'pg_net indisponível: %', sqlerrm;
end $$;

do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron indisponível: %', sqlerrm;
end $$;

-- Pede à função "avisar" para avisar a outra pessoa de que há uma coisa nova. Envia só o tipo e
-- o id: a função lê o resto da base de dados. Um aviso falhado NUNCA impede de guardar.
-- O pedido só sai quando a transação termina (se for anulada, não sai).
create or replace function public.avisar_novidade()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://qknluwkuasebdasiksdg.supabase.co/functions/v1/avisar',
    body := jsonb_build_object('tipo', tg_argv[0], 'id', new.id)
  );
  return new;
exception when others then
  return new;
end;
$$;

revoke all on function public.avisar_novidade() from public, anon, authenticated;

drop trigger if exists recados_avisar on public.recados;
create trigger recados_avisar after insert on public.recados
  for each row execute function public.avisar_novidade('recado');

drop trigger if exists memorias_avisar on public.memorias;
create trigger memorias_avisar after insert on public.memorias
  for each row execute function public.avisar_novidade('memoria');

drop trigger if exists dates_avisar on public.dates;
create trigger dates_avisar after insert on public.dates
  for each row execute function public.avisar_novidade('date');

drop trigger if exists presentes_avisar on public.presentes;
create trigger presentes_avisar after insert on public.presentes
  for each row execute function public.avisar_novidade('presente');

drop trigger if exists notas_avisar on public.notas;
create trigger notas_avisar after insert on public.notas
  for each row execute function public.avisar_novidade('nota');

-- Todos os dias às 8:30 (UTC): mesversário e lembrete dos dates marcados para hoje.
-- (cron.schedule com o mesmo nome atualiza o que já existe.)
do $$
begin
  perform cron.schedule(
    'avisos-diarios',
    '30 8 * * *',
    $cron$select net.http_post(
      url := 'https://qknluwkuasebdasiksdg.supabase.co/functions/v1/avisar',
      body := '{"tipo": "diario"}'::jsonb
    )$cron$
  );
exception when others then
  raise notice 'pg_cron indisponível: %', sqlerrm;
end $$;

-- ============================================================================
-- Etapa 10: perfil e aparelhos
--
--   membros.avatar   um emoji que a pessoa escolhe para o seu perfil
--   aparelhos.nome   como o aparelho se chama ("iPhone", "Computador"...), para a pessoa os reconhecer
--   aparelhos.visto_em  a última vez que o aparelho abriu a app
-- Cada pessoa vê os seus aparelhos (não os do par), muda o nome do aparelho onde está e pode tirar
-- da lista os outros.
-- ============================================================================

alter table public.membros add column if not exists avatar text
  check (avatar is null or char_length(avatar) between 1 and 12);
alter table public.aparelhos add column if not exists nome text
  check (nome is null or char_length(btrim(nome)) between 1 and 40);
alter table public.aparelhos add column if not exists visto_em timestamptz not null default now();

grant update (nome, avatar) on public.membros to authenticated;

-- Regista que este aparelho abriu a app agora e, se vier um nome, guarda-o.
create or replace function public.registar_aparelho(p_nome text default null)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.aparelhos
  set visto_em = now(),
      nome = coalesce(nullif(btrim(p_nome), ''), nome)
  where user_id = auth.uid()
$$;

-- Os aparelhos da pessoa que está a usar a app (inclui o próprio, marcado em `este`).
create or replace function public.meus_aparelhos()
returns table (id uuid, nome text, visto_em timestamptz, criado_em timestamptz, este boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select a.user_id, a.nome, a.visto_em, a.criado_em, a.user_id = auth.uid()
  from public.aparelhos a
  where a.membro_id = public.meu_membro_id()
  order by a.criado_em
$$;

-- Tira da lista um outro aparelho da mesma pessoa. Nunca o próprio, nem aparelhos do par.
-- Devolve quantos tirou (0 ou 1).
create or replace function public.remover_aparelho(p_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linhas integer;
begin
  delete from public.aparelhos
  where user_id = p_id
    and membro_id = public.meu_membro_id()
    and user_id <> auth.uid();
  get diagnostics v_linhas = row_count;
  return v_linhas;
end;
$$;

revoke all on function public.registar_aparelho(text) from public, anon;
revoke all on function public.meus_aparelhos() from public, anon;
revoke all on function public.remover_aparelho(uuid) from public, anon;
grant execute on function public.registar_aparelho(text) to authenticated;
grant execute on function public.meus_aparelhos() to authenticated;
grant execute on function public.remover_aparelho(uuid) to authenticated;

-- ============================================================================
-- Etapa 11: mais coisas a dois
--
--   contagens      contagem decrescente para uma data (viagem, concerto, "a próxima vez que nos vemos")
--   humores        o humor de cada um em cada dia (um emoji e uma nota curta)
--   respostas      a resposta de cada um à pergunta do dia; só se vê a do par depois de responder
--   cartas         cartas para o futuro: o par só as vê a partir do dia em que abrem
--   desejos        lista de desejos a dois (viagens, restaurantes...), que se marcam como feitos
--   album_fotos    fotos soltas, com legenda e sítio (usam o bucket "memorias")
--   segredos       planos de surpresas: só o dono vê, ou o par a partir do dia em que se revelam
-- ============================================================================

create table if not exists public.contagens (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 60),
  dia date not null,
  emoji text check (emoji is null or char_length(emoji) between 1 and 12),
  criado_por uuid default public.meu_membro_id() references public.membros (id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists contagens_casal_idx on public.contagens (casal_id, dia);

create table if not exists public.humores (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  membro_id uuid not null default public.meu_membro_id() references public.membros (id) on delete cascade,
  dia date not null,
  emoji text not null check (char_length(emoji) between 1 and 12),
  nota text check (nota is null or char_length(nota) <= 80),
  atualizado_em timestamptz not null default now(),
  unique (membro_id, dia)
);
create index if not exists humores_casal_idx on public.humores (casal_id, dia desc);

create table if not exists public.respostas (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  membro_id uuid not null default public.meu_membro_id() references public.membros (id) on delete cascade,
  dia date not null,
  pergunta text not null check (char_length(btrim(pergunta)) between 1 and 200),
  texto text not null check (char_length(btrim(texto)) between 1 and 500),
  criado_em timestamptz not null default now(),
  unique (membro_id, dia)
);
create index if not exists respostas_casal_idx on public.respostas (casal_id, dia desc);

create table if not exists public.cartas (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  de_id uuid not null default public.meu_membro_id() references public.membros (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  texto text not null check (char_length(btrim(texto)) between 1 and 5000),
  abre_em date not null,
  lida_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists cartas_casal_idx on public.cartas (casal_id, abre_em);

create table if not exists public.desejos (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  categoria text not null default 'outro' check (categoria in ('viagem', 'comida', 'experiencia', 'outro')),
  feito_em date,
  criado_por uuid default public.meu_membro_id() references public.membros (id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists desejos_casal_idx on public.desejos (casal_id, criado_em desc);

create table if not exists public.album_fotos (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  caminho text not null check (char_length(caminho) <= 200 and caminho like casal_id::text || '/%'),
  legenda text check (legenda is null or char_length(legenda) <= 100),
  sitio text check (sitio is null or char_length(sitio) <= 60),
  dia date not null,
  criado_por uuid default public.meu_membro_id() references public.membros (id) on delete set null,
  criado_em timestamptz not null default now()
);
create index if not exists album_casal_idx on public.album_fotos (casal_id, dia desc);

create table if not exists public.segredos (
  id uuid primary key default gen_random_uuid(),
  casal_id uuid not null default public.meu_casal_id() references public.casais (id) on delete cascade,
  dono_id uuid not null default public.meu_membro_id() references public.membros (id) on delete cascade,
  titulo text not null check (char_length(btrim(titulo)) between 1 and 80),
  texto text check (texto is null or char_length(texto) <= 3000),
  revela_em date,
  criado_em timestamptz not null default now()
);
create index if not exists segredos_casal_idx on public.segredos (casal_id, criado_em desc);

alter table public.contagens enable row level security;
alter table public.humores enable row level security;
alter table public.respostas enable row level security;
alter table public.cartas enable row level security;
alter table public.desejos enable row level security;
alter table public.album_fotos enable row level security;
alter table public.segredos enable row level security;

revoke all on public.contagens from anon, authenticated;
revoke all on public.humores from anon, authenticated;
revoke all on public.respostas from anon, authenticated;
revoke all on public.cartas from anon, authenticated;
revoke all on public.desejos from anon, authenticated;
revoke all on public.album_fotos from anon, authenticated;
revoke all on public.segredos from anon, authenticated;

-- casal_id e quem escreve vêm sempre do próprio telemóvel (valores por defeito)
grant select, delete on public.contagens to authenticated;
grant insert (titulo, dia, emoji) on public.contagens to authenticated;
grant update (titulo, dia, emoji) on public.contagens to authenticated;

grant select on public.humores to authenticated; -- escreve-se com definir_humor()

grant select, delete on public.respostas to authenticated;
grant insert (dia, pergunta, texto) on public.respostas to authenticated;
grant update (texto) on public.respostas to authenticated;

grant select, delete on public.cartas to authenticated;
grant insert (titulo, texto, abre_em) on public.cartas to authenticated;
grant update (lida_em) on public.cartas to authenticated;

grant select, delete on public.desejos to authenticated;
grant insert (titulo, categoria) on public.desejos to authenticated;
grant update (titulo, categoria, feito_em) on public.desejos to authenticated;

grant select, delete on public.album_fotos to authenticated;
grant insert (caminho, legenda, sitio, dia) on public.album_fotos to authenticated;
grant update (legenda, sitio, dia) on public.album_fotos to authenticated;

grant select, delete on public.segredos to authenticated;
grant insert (titulo, texto, revela_em) on public.segredos to authenticated;
grant update (titulo, texto, revela_em) on public.segredos to authenticated;

-- Já respondi à pergunta deste dia? (security definer: a regra de leitura das respostas usa-a)
create or replace function public.ja_respondi(p_dia date)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.respostas where membro_id = public.meu_membro_id() and dia = p_dia
  )
$$;
revoke all on function public.ja_respondi(date) from public, anon;
grant execute on function public.ja_respondi(date) to authenticated;

-- Contagens e desejos: os dois do casal mexem em tudo
drop policy if exists contagens_ver on public.contagens;
create policy contagens_ver on public.contagens for select to authenticated
  using (casal_id = public.meu_casal_id());
drop policy if exists contagens_criar on public.contagens;
create policy contagens_criar on public.contagens for insert to authenticated
  with check (casal_id = public.meu_casal_id());
drop policy if exists contagens_editar on public.contagens;
create policy contagens_editar on public.contagens for update to authenticated
  using (casal_id = public.meu_casal_id()) with check (casal_id = public.meu_casal_id());
drop policy if exists contagens_apagar on public.contagens;
create policy contagens_apagar on public.contagens for delete to authenticated
  using (casal_id = public.meu_casal_id());

drop policy if exists desejos_ver on public.desejos;
create policy desejos_ver on public.desejos for select to authenticated
  using (casal_id = public.meu_casal_id());
drop policy if exists desejos_criar on public.desejos;
create policy desejos_criar on public.desejos for insert to authenticated
  with check (casal_id = public.meu_casal_id());
drop policy if exists desejos_editar on public.desejos;
create policy desejos_editar on public.desejos for update to authenticated
  using (casal_id = public.meu_casal_id()) with check (casal_id = public.meu_casal_id());
drop policy if exists desejos_apagar on public.desejos;
create policy desejos_apagar on public.desejos for delete to authenticated
  using (casal_id = public.meu_casal_id());

drop policy if exists album_ver on public.album_fotos;
create policy album_ver on public.album_fotos for select to authenticated
  using (casal_id = public.meu_casal_id());
drop policy if exists album_criar on public.album_fotos;
create policy album_criar on public.album_fotos for insert to authenticated
  with check (casal_id = public.meu_casal_id());
drop policy if exists album_editar on public.album_fotos;
create policy album_editar on public.album_fotos for update to authenticated
  using (casal_id = public.meu_casal_id()) with check (casal_id = public.meu_casal_id());
drop policy if exists album_apagar on public.album_fotos;
create policy album_apagar on public.album_fotos for delete to authenticated
  using (casal_id = public.meu_casal_id());

-- Humores: veem-se os dos dois; só se escrevem com definir_humor (um por pessoa e por dia)
drop policy if exists humores_ver on public.humores;
create policy humores_ver on public.humores for select to authenticated
  using (casal_id = public.meu_casal_id());

create or replace function public.definir_humor(p_dia date, p_emoji text, p_nota text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.meu_membro_id() is null then
    raise exception 'sem_sessao';
  end if;
  -- só o dia de hoje (com um dia de folga por causa dos fusos horários)
  if p_dia is null or p_dia < current_date - 1 or p_dia > current_date + 1 then
    raise exception 'dia_invalido';
  end if;
  insert into public.humores (casal_id, membro_id, dia, emoji, nota)
  values (public.meu_casal_id(), public.meu_membro_id(), p_dia, p_emoji, nullif(btrim(p_nota), ''))
  on conflict (membro_id, dia)
  do update set emoji = excluded.emoji, nota = excluded.nota, atualizado_em = now();
end;
$$;
revoke all on function public.definir_humor(date, text, text) from public, anon;
grant execute on function public.definir_humor(date, text, text) to authenticated;

-- Respostas: vê-se a do par só depois de responder ao mesmo dia
drop policy if exists respostas_ver on public.respostas;
create policy respostas_ver on public.respostas for select to authenticated
  using (
    casal_id = public.meu_casal_id()
    and (membro_id = public.meu_membro_id() or public.ja_respondi(dia))
  );
drop policy if exists respostas_criar on public.respostas;
create policy respostas_criar on public.respostas for insert to authenticated
  with check (
    casal_id = public.meu_casal_id()
    and membro_id = public.meu_membro_id()
    and dia between current_date - 1 and current_date + 1
  );
drop policy if exists respostas_editar on public.respostas;
create policy respostas_editar on public.respostas for update to authenticated
  using (membro_id = public.meu_membro_id()) with check (membro_id = public.meu_membro_id());
drop policy if exists respostas_apagar on public.respostas;
create policy respostas_apagar on public.respostas for delete to authenticated
  using (membro_id = public.meu_membro_id());

-- Cartas: quem escreve vê sempre as suas; o par só as vê no dia em que abrem (e depois)
drop policy if exists cartas_ver on public.cartas;
create policy cartas_ver on public.cartas for select to authenticated
  using (
    casal_id = public.meu_casal_id()
    and (de_id = public.meu_membro_id() or abre_em <= current_date)
  );
drop policy if exists cartas_criar on public.cartas;
create policy cartas_criar on public.cartas for insert to authenticated
  with check (
    casal_id = public.meu_casal_id()
    and de_id = public.meu_membro_id()
    and abre_em >= current_date - 1
  );
-- Só quem recebe a marca como lida, e só depois de abrir
drop policy if exists cartas_marcar_lida on public.cartas;
create policy cartas_marcar_lida on public.cartas for update to authenticated
  using (casal_id = public.meu_casal_id() and de_id <> public.meu_membro_id() and abre_em <= current_date)
  with check (casal_id = public.meu_casal_id() and de_id <> public.meu_membro_id());
drop policy if exists cartas_apagar_a_minha on public.cartas;
create policy cartas_apagar_a_minha on public.cartas for delete to authenticated
  using (de_id = public.meu_membro_id());

-- Segredos: o dono vê e mexe sempre; o par vê só depois do dia em que se revelam
drop policy if exists segredos_ver on public.segredos;
create policy segredos_ver on public.segredos for select to authenticated
  using (
    casal_id = public.meu_casal_id()
    and (dono_id = public.meu_membro_id() or (revela_em is not null and revela_em <= current_date))
  );
drop policy if exists segredos_criar on public.segredos;
create policy segredos_criar on public.segredos for insert to authenticated
  with check (casal_id = public.meu_casal_id() and dono_id = public.meu_membro_id());
drop policy if exists segredos_editar on public.segredos;
create policy segredos_editar on public.segredos for update to authenticated
  using (dono_id = public.meu_membro_id()) with check (dono_id = public.meu_membro_id());
drop policy if exists segredos_apagar on public.segredos;
create policy segredos_apagar on public.segredos for delete to authenticated
  using (dono_id = public.meu_membro_id());

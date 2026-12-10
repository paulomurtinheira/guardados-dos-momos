# ProjetoCasal

PWA para um casal: contador de tempo juntos, notas de amor, listas partilhadas e galeria de memórias, sincronizada entre dois iPhones.

## Stack

- Vite + React + TypeScript (PWA com `vite-plugin-pwa`, a adicionar na Etapa 1)
- Supabase (contas, base de dados, tempo real, fotos), a ligar na Etapa 3
- Alojamento gratuito (Cloudflare Pages ou GitHub Pages)

## Comandos

```powershell
npm install      # instalar dependências
npm run dev      # servidor de desenvolvimento
npm run build    # compilar para produção (pasta dist)
npm run lint     # verificar o código
npm test         # testes (Vitest)
npm run icones   # regenerar os ícones da PWA a partir de public/icon.svg
```

Requer Node 20+ (testado com Node 24).

## Supabase (Etapa 3)

Não há contas (nem email, nem palavra-passe). Cada telemóvel entra sozinho como utilizador anónimo do Supabase e liga-se ao casal com o **nome** da pessoa e o **código do casal**. Os dados ficam na base de dados, por isso, ao desinstalar a app, basta voltar a escrever o código e o mesmo nome para recuperar tudo.

1. Criar um projeto gratuito em supabase.com (região na UE).
2. Authentication → Sign In / Providers: ligar "Allow anonymous sign-ins". Deixar "Allow new users to sign up" ligado (cada instalação nova precisa de entrar).
3. SQL Editor: colar e correr `supabase/schema.sql` (tabelas, regras de acesso e funções `criar_casal` / `entrar_casal`).
4. Copiar `.env.example` para `.env` e preencher a URL e a chave publishable (Project Settings → API Keys). O `.env` vai para o repositório de propósito: são valores públicos e a publicação precisa deles. Nunca pôr a chave `secret` nem a `service_role`.

O código do casal é a chave de tudo: quem o tiver (e souber o nome de uma das pessoas) entra no casal. A app mostra-o em Mais e no fim de criar o casal, com botões para copiar e partilhar.

As regras de acesso são testadas localmente (PGlite) em `supabase/schema.test.ts`, com `npm test`.

## Avisos no telemóvel (Etapa 8)

Os avisos (recado novo, dates marcados para o dia, mesversário e novidades) são enviados por uma Edge Function do Supabase, `avisar` (código em `supabase/functions/avisar`).

- A base de dados chama-a (extensões pg_net e pg_cron) quando se guarda um recado, memória, date, presente ou nota, e todos os dias às 8:30 UTC. A função é pública (sem JWT) mas só recebe um tipo e um id, lê tudo da base de dados e nunca repete um aviso.
- Precisa do segredo `VAPID_PRIVATE_KEY` (Supabase → Edge Functions → Secrets). A chave pública está em `.env` (`VITE_VAPID_PUBLIC_KEY`). Para gerar um par novo: Node, `crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' })`. Se mudares a chave, quem já ligou os avisos tem de os desligar e ligar outra vez.
- Para publicar uma alteração à função: `node scripts/juntar-funcao.mjs` junta tudo num ficheiro; colar em Edge Functions → avisar → Code → Deploy updates (e confirmar a janela). Deixar "Verify JWT" desligado.
- A lógica (quem recebe o quê) está em `logica.ts`, com testes em `logica.test.ts`.
- Ver erros: Edge Functions → avisar → Logs.

Sem internet a app abre e mostra a última cópia dos dados (texto; as fotos precisam de ligação). Para guardar coisas novas é preciso internet.

O plano gratuito do Supabase pausa projetos sem atividade durante cerca de 7 dias. A tarefa diária dos avisos faz um pedido à API todos os dias, o que ajuda; se a app deixar de ser usada durante muito tempo, convém abrir o painel do Supabase e confirmar que o projeto não está em pausa.

## Instalar e testar nos iPhones

1. No iPhone, abrir https://paulomurtinheira.github.io/guardados-dos-momos/ no **Safari** (não no Chrome).
2. Partilhar → "Adicionar ao ecrã principal". Abrir a app pelo ícone.
3. Primeira pessoa: "Criar casal", escolher o nome, **guardar o código** nas notas do telemóvel.
4. Segunda pessoa: "Tenho um código", escrever o código e o nome dela.
5. Em Mais → Avisos, cada uma toca em "Ligar avisos" e aceita o pedido. Só funciona com a app aberta pelo ícone do ecrã principal (iOS 16.4 ou mais recente).
6. Testar: um recado de cada lado (deve chegar uma notificação), um date marcado para hoje (aviso de manhã), uma lista riscada, uma nota e uma memória com foto.
7. Modo avião: abrir a app e confirmar que mostra o que já estava guardado, com a faixa "Sem internet".
8. Recuperar: apagar a app, instalar outra vez e entrar com o código e o mesmo nome; deve estar tudo lá.

## Etapas

0. Decisões e arranque
1. Esqueleto da PWA, instalável nos iPhones
2. Início e contador de tempo juntos
3. Ligação do casal sem contas: nome + código do casal, recuperável ao reinstalar a app
4. Dates (próximos, tier list, todos com foto)
5. Presentes (listas de desejos com reservas secretas)
6. Livro de memórias mensal com fotos
7. Recados, listas e notas partilhadas
8. Avisos no telemóvel e modo sem internet
9. Acabamentos; falta testar nos dois iPhones (ver acima)

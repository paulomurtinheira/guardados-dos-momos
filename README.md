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

## Etapas

0. Decisões e arranque (concluída: projeto vazio a compilar)
1. Esqueleto da PWA e instalação nos iPhones (feito e publicado em https://paulomurtinheira.github.io/guardados-dos-momos/; falta instalar nos dois iPhones)
2. Início e contador de tempo juntos (feito, dados só no telemóvel; barra com 5 separadores)
3. Ligação do casal sem contas (Supabase): nome + código do casal, recuperável ao reinstalar a app
4. Dates (próximos, tier list, todos com foto)
5. Presentes (listas de desejos com reservas secretas)
6. Livro de memórias mensal e fotos
7. Notas e listas partilhadas
8. Notificações e modo offline
9. Acabamentos e testes nos dois iPhones

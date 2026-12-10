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

1. Criar um projeto gratuito em supabase.com (região na UE).
2. Authentication → Sign In / Providers → Email: desligar "Confirm email" (evita depender de emails).
3. SQL Editor: colar e correr `supabase/schema.sql` (tabelas, regras de acesso e funções `criar_casal` / `entrar_casal`).
4. Copiar `.env.example` para `.env` e preencher a URL e a chave publishable (Project Settings → API Keys). O `.env` vai para o repositório de propósito: são valores públicos e a publicação precisa deles. Nunca pôr a chave `secret` nem a `service_role`.
5. Depois de as duas contas existirem, desligar "Allow new users to sign up".

As regras de acesso são testadas localmente (PGlite) em `supabase/schema.test.ts`, com `npm test`.

## Etapas

0. Decisões e arranque (concluída: projeto vazio a compilar)
1. Esqueleto da PWA e instalação nos iPhones (feito e publicado em https://paulomurtinheira.github.io/guardados-dos-momos/; falta instalar nos dois iPhones)
2. Início e contador de tempo juntos (feito, dados só no telemóvel; barra com 5 separadores)
3. Contas e ligação do casal (Supabase) — código e regras de acesso feitos e testados; falta criar o projeto Supabase, ligar a app e publicar
4. Dates (próximos, tier list, todos com foto)
5. Presentes (listas de desejos com reservas secretas)
6. Livro de memórias mensal e fotos
7. Notas e listas partilhadas
8. Notificações e modo offline
9. Acabamentos e testes nos dois iPhones

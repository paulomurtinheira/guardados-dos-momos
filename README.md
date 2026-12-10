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

## Etapas

0. Decisões e arranque (concluída: projeto vazio a compilar)
1. Esqueleto da PWA e instalação nos iPhones (feito e publicado em https://paulomurtinheira.github.io/guardados-dos-momos/; falta instalar nos dois iPhones)
2. Início e contador de tempo juntos (feito, dados só no telemóvel; barra com 5 separadores)
3. Contas e ligação do casal (Supabase)
4. Dates (próximos, tier list, todos com foto)
5. Presentes (listas de desejos com reservas secretas)
6. Livro de memórias mensal e fotos
7. Notas e listas partilhadas
8. Notificações e modo offline
9. Acabamentos e testes nos dois iPhones

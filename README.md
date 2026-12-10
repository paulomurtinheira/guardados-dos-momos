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
npm run icones   # regenerar os ícones da PWA a partir de public/icon.svg
```

Requer Node 20+ (testado com Node 24).

## Etapas

0. Decisões e arranque (concluída: projeto vazio a compilar)
1. Esqueleto da PWA e instalação nos iPhones (feito localmente: tema, separadores, manifesto e ícones; falta publicar e instalar)
2. Contador de tempo juntos (dados locais)
3. Contas e ligação do casal (Supabase)
4. Listas partilhadas
5. Notas de amor e cápsula do tempo
6. Galeria e linha do tempo
7. Notificações e modo offline
8. Acabamentos e testes nos dois iPhones

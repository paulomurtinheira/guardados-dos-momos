// Junta a função "avisar" num único ficheiro, para colar no editor do Supabase
// (Edge Functions → avisar → Code). Uso: node scripts/juntar-funcao.mjs > avisar-junto.ts
import { readFileSync } from 'node:fs'

const pasta = new URL('../supabase/functions/avisar/', import.meta.url)
const logica = readFileSync(new URL('logica.ts', pasta), 'utf8')
const indice = readFileSync(new URL('index.ts', pasta), 'utf8')

const semImportLocal = indice
  .split('\n')
  .filter((linha) => !linha.includes("from './logica.ts'"))
  .join('\n')

// Os imports têm de vir primeiro
const importNpm = semImportLocal.split('\n').filter((l) => l.startsWith('import '))
const resto = semImportLocal.split('\n').filter((l) => !l.startsWith('import '))
process.stdout.write([...importNpm, '', logica, ...resto].join('\n'))

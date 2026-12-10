import { CodigoCasal } from './CodigoCasal'

/** Mostra o código enquanto o casal ainda só tem uma pessoa. */
export function Convite({ codigo }: { codigo: string }) {
  return (
    <div className="cartao convite">
      <span className="cartao-rotulo">💌 Falta a outra pessoa</span>
      <span className="cartao-detalhe">
        Pede-lhe que abra a app, escolha "Tenho um código" e escreva o nome dela e:
      </span>
      <CodigoCasal codigo={codigo} />
    </div>
  )
}

import type { Memoria } from '../lib/memorias'
import { formatarData } from '../lib/texto'
import { Foto } from './Foto'

interface DetalheMemoriaProps {
  memoria: Memoria
  urls: Record<string, string>
  aoEditar: () => void
  aoVoltar: () => void
}

export function DetalheMemoria({ memoria, urls, aoEditar, aoVoltar }: DetalheMemoriaProps) {
  return (
    <section>
      <button type="button" className="botao-texto voltar" onClick={aoVoltar}>
        ← Voltar
      </button>

      <h1 className="pagina-titulo">{memoria.titulo}</h1>
      <p className="pagina-subtitulo">{formatarData(memoria.dia)}</p>

      {memoria.fotos.length > 0 && (
        <div className="fotos-memoria">
          {memoria.fotos.map((f) => (
            <Foto key={f.id} url={urls[f.caminho]} titulo={memoria.titulo} icone="💗" className="foto-memoria" />
          ))}
        </div>
      )}

      {memoria.texto && <p className="nota-texto">{memoria.texto}</p>}

      <button type="button" className="botao-texto" onClick={aoEditar}>
        Editar
      </button>
    </section>
  )
}

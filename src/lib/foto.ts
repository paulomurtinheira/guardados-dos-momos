/** Lado maior das fotos depois de reduzidas. Chega para ver bem num telemóvel. */
export const LADO_MAXIMO = 1280

/** Reduz mantendo a proporção; nunca aumenta. */
export function dimensoesReduzidas(
  largura: number,
  altura: number,
  maximo: number = LADO_MAXIMO,
): { largura: number; altura: number } {
  const maior = Math.max(largura, altura)
  if (maior <= maximo) return { largura, altura }
  const escala = maximo / maior
  return {
    largura: Math.max(1, Math.round(largura * escala)),
    altura: Math.max(1, Math.round(altura * escala)),
  }
}

/**
 * Reduz uma foto do telemóvel para um JPEG pequeno (umas centenas de KB) antes de a enviar.
 * O gratuito do Supabase tem cerca de 1 GB de fotos, e as fotos originais pesam vários MB.
 * O navegador aplica a orientação da foto (EXIF) ao desenhá-la.
 */
export async function reduzirFoto(ficheiro: File, qualidade = 0.8): Promise<Blob> {
  const url = URL.createObjectURL(ficheiro)
  try {
    const imagem = new Image()
    imagem.src = url
    await imagem.decode()

    const { largura, altura } = dimensoesReduzidas(imagem.naturalWidth, imagem.naturalHeight)
    const tela = document.createElement('canvas')
    tela.width = largura
    tela.height = altura
    const contexto = tela.getContext('2d')
    if (!contexto) throw new Error('sem_canvas')
    contexto.drawImage(imagem, 0, 0, largura, altura)

    return await new Promise<Blob>((resolver, rejeitar) =>
      tela.toBlob((b) => (b ? resolver(b) : rejeitar(new Error('sem_blob'))), 'image/jpeg', qualidade),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}

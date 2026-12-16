// Diminui e comprime a imagem no navegador antes de enviar (WebP): economiza o espaço da conta
// e deixa a mesa mais leve para os jogadores baixarem. Um mapa de 2 MB costuma virar 300 a 500 KB.

/** Lado maior padrão: dá para ver o detalhe no tabuleiro sem pesar. */
export const LADO_MAX = 2048;

export async function comprimirImagem(arq: File, ladoMax = LADO_MAX, qualidade = 0.85): Promise<File> {
  // GIF pode ser animado: vai como está
  if (arq.type === "image/gif" || !arq.type.startsWith("image/")) return arq;
  let bmp: ImageBitmap;
  try { bmp = await createImageBitmap(arq); } catch { return arq; }
  const escala = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * escala)), h = Math.max(1, Math.round(bmp.height * escala));
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/webp", qualidade));
  // navegador sem WebP, ou a imagem já era pequena e não melhorou: manda a original
  if (!blob || blob.type !== "image/webp" || (blob.size >= arq.size && escala === 1)) return arq;
  return new File([blob], arq.name.replace(/\.[^.]+$/, "") + ".webp", { type: "image/webp" });
}

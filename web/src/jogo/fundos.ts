import { CASAS_POR_LADRILHO, texturaDoFundo } from "./texturas";

// Fundos prontos (texturas desenhadas na hora; o degradê CSS fica de reserva).
// O mestre também pode enviar uma imagem própria.

export const FUNDOS: { id: string; nome: string; css: string }[] = [
  {
    id: "campo", nome: "Campo",
    css: `radial-gradient(circle at 20% 30%, #5d7f3a 0 8%, transparent 30%),
          radial-gradient(circle at 75% 65%, #4c6e2f 0 6%, transparent 28%),
          radial-gradient(circle at 60% 15%, #6b8c42 0 5%, transparent 24%),
          radial-gradient(circle at 35% 80%, #42622a 0 7%, transparent 26%),
          linear-gradient(160deg, #557536, #3f5d28)`,
  },
  {
    id: "deserto", nome: "Deserto",
    css: `radial-gradient(ellipse 60% 25% at 30% 30%, #e7c27b 0, transparent 70%),
          radial-gradient(ellipse 70% 30% at 70% 70%, #d9ad62 0, transparent 70%),
          repeating-linear-gradient(170deg, rgba(120,80,30,.10) 0 2px, transparent 2px 22px),
          linear-gradient(180deg, #e3b86d, #c8954d)`,
  },
  {
    id: "masmorra", nome: "Masmorra",
    css: `repeating-linear-gradient(0deg, rgba(0,0,0,.35) 0 2px, transparent 2px 48px),
          repeating-linear-gradient(90deg, rgba(0,0,0,.35) 0 2px, transparent 2px 72px),
          radial-gradient(circle at 50% 50%, #5a5650 0, #34312d 70%)`,
  },
  {
    id: "neve", nome: "Neve",
    css: `radial-gradient(circle at 25% 35%, #ffffff 0 6%, transparent 30%),
          radial-gradient(circle at 70% 60%, #f2f6fa 0 8%, transparent 32%),
          linear-gradient(170deg, #dfe8ef, #b9c9d6)`,
  },
  {
    id: "floresta", nome: "Floresta",
    css: `radial-gradient(circle at 15% 20%, #1f3a1c 0 9%, transparent 22%),
          radial-gradient(circle at 80% 30%, #1b3318 0 10%, transparent 24%),
          radial-gradient(circle at 40% 75%, #213d1d 0 11%, transparent 25%),
          radial-gradient(circle at 85% 85%, #1d3719 0 8%, transparent 20%),
          linear-gradient(150deg, #36552c, #2a4423)`,
  },
  {
    id: "taverna", nome: "Taverna",
    css: `repeating-linear-gradient(90deg, rgba(0,0,0,.28) 0 3px, transparent 3px 64px),
          repeating-linear-gradient(90deg, #6e4628 0 21px, #74492a 21px 43px, #683f23 43px 64px)`,
  },
];

/**
 * CSS do fundo. Os prontos usam a textura desenhada (jogo/texturas.ts), no tamanho das casas
 * (`casa` = pixels de uma casa); sem ela, caem no degradê antigo.
 */
export function fundoCss(imagem: string | null | undefined, casa = 48): string {
  const preset = !imagem ? FUNDOS[0] : imagem.startsWith("preset:") ? (FUNDOS.find((f) => `preset:${f.id}` === imagem) ?? FUNDOS[0]) : null;
  if (preset) {
    const tex = texturaDoFundo(preset.id);
    const lado = casa * CASAS_POR_LADRILHO;
    return tex ? `url("${tex}") 0 0 / ${lado}px ${lado}px repeat` : preset.css;
  }
  return `center / cover no-repeat url("${imagem}")`;
}

/** Imagem própria (não um dos fundos prontos): ela precisa girar junto com o mapa. */
export const fundoProprio = (imagem: string | null | undefined) => !!imagem && !imagem.startsWith("preset:");

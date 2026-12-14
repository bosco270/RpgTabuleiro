import type { Personagem } from "../tipos";
import { MiniaturaSvg } from "./Miniatura";

// Bonequinhos: o mesmo corpo para todos, pintado com a cor de quem
// controla. A classe só troca o equipamento (ver Miniatura.tsx).

export const CLASSES: { id: string; nome: string }[] = [
  { id: "guerreiro", nome: "Guerreiro" },
  { id: "mago", nome: "Mago" },
  { id: "arqueiro", nome: "Arqueiro" },
  { id: "curandeiro", nome: "Curandeiro" },
  { id: "ladino", nome: "Ladino" },
  { id: "goblin", nome: "Goblin" },
  { id: "orc", nome: "Orc" },
  { id: "xama", nome: "Xamã" },
  { id: "fera", nome: "Fera" },
  { id: "morto-vivo", nome: "Morto-vivo" },
  { id: "chefe", nome: "Chefe" },
];

/** Retrato pequeno (listas, ficha, iniciativa). */
export function Retrato({ p, cor, tamanho, sufixo = "" }: { p: Pick<Personagem, "id" | "classe" | "vidaAtual" | "imagem">; cor: string; tamanho: number; sufixo?: string }) {
  return <MiniaturaSvg classe={p.classe} cor={cor} tamanho={tamanho} id={`r${p.id}${sufixo}`} caido={p.vidaAtual <= 0} imagem={p.imagem} />;
}

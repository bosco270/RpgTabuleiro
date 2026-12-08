import type { Personagem } from "../tipos";
import { Miniatura, MiniaturaSvg } from "./Miniatura";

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

/** Bonequinho no tabuleiro: um pouco mais alto que a casa, em pé na base. */
export function Token({ p, tamanho, cor, ativo, selecionado, semAjuste, imagem }: {
  p: Personagem; tamanho: number; cor: string; ativo?: boolean; selecionado?: boolean; semAjuste?: boolean;
  /** Troca a imagem por um instante (pose de golpe ou de conjurar). */
  imagem?: string | null;
}) {
  return (
    <svg width={semAjuste ? tamanho : tamanho * 1.3} height={semAjuste ? tamanho * 1.2 : tamanho * 1.56} viewBox="0 0 100 120" className="token"
      style={semAjuste ? undefined : { marginTop: -tamanho * 0.52, marginLeft: -tamanho * 0.15 }}>
      <Miniatura classe={p.classe} cor={cor} id={`t${p.id}`} ativo={ativo} selecionado={selecionado} imagem={imagem !== undefined ? imagem : p.imagem}
        caido={p.vidaAtual <= 0 && !(imagem && imagem === p.imagemCaido)} />
    </svg>
  );
}

/** Retrato pequeno (listas, ficha, iniciativa). */
export function Retrato({ p, cor, tamanho, sufixo = "" }: { p: Pick<Personagem, "id" | "classe" | "vidaAtual" | "imagem">; cor: string; tamanho: number; sufixo?: string }) {
  return <MiniaturaSvg classe={p.classe} cor={cor} tamanho={tamanho} id={`r${p.id}${sufixo}`} caido={p.vidaAtual <= 0} imagem={p.imagem} />;
}

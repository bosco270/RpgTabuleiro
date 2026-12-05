import { useEffect, useMemo, useState } from "react";
import type { EntradaLog, Rolagem } from "../tipos";
import { som } from "../jogo/som";

// ------------------------------------------------------------ skins

export interface Skin { id: string; nome: string; corpo: string; borda: string; numero: string; brilho: string }

export const SKINS: Skin[] = [
  { id: "rubi", nome: "Rubi", corpo: "#9b1c24", borda: "#e0656b", numero: "#fff3e6", brilho: "#ff8a8f" },
  { id: "esmeralda", nome: "Esmeralda", corpo: "#1d6b45", borda: "#5fd39a", numero: "#effff6", brilho: "#8ff0bf" },
  { id: "safira", nome: "Safira", corpo: "#1f3f8f", borda: "#7aa2ff", numero: "#eef3ff", brilho: "#a9c2ff" },
  { id: "ouro", nome: "Ouro velho", corpo: "#b7862b", borda: "#f3d47e", numero: "#3a2608", brilho: "#ffe9a6" },
  { id: "ametista", nome: "Ametista", corpo: "#5b2a86", borda: "#c08bf0", numero: "#f8efff", brilho: "#dcb6ff" },
  { id: "obsidiana", nome: "Obsidiana", corpo: "#1c1a22", borda: "#8d86a3", numero: "#f2c14e", brilho: "#b9b2cf" },
  { id: "osso", nome: "Osso", corpo: "#e6dcc3", borda: "#8f7f5c", numero: "#3b2c19", brilho: "#fffaf0" },
];

export const skinPorId = (id: string) => SKINS.find((s) => s.id === id) ?? SKINS[6];

// ------------------------------------------------------------ formatos

/** Contorno do dado conforme o número de faces. */
function formaDado(faces: number) {
  switch (faces) {
    case 4: return { contorno: "50,6 95,88 5,88", linhas: "", ty: 66 };
    case 6: return { contorno: "12,12 88,12 88,88 12,88", linhas: "", ty: 60 };
    case 8: return { contorno: "50,3 94,50 50,97 6,50", linhas: "M6,50 L94,50", ty: 44 };
    case 10: return { contorno: "50,4 94,42 50,96 6,42", linhas: "M6,42 L50,58 L94,42 M50,58 L50,96", ty: 46 };
    case 12: return { contorno: "50,4 95,36 78,92 22,92 5,36", linhas: "M50,22 L72,40 L64,70 L36,70 L28,40 Z", ty: 56 };
    case 20: return { contorno: "50,3 92,27 92,73 50,97 8,73 8,27", linhas: "M50,24 L78,70 L22,70 Z M50,3 L50,24 M92,73 L78,70 M8,73 L22,70", ty: 60 };
    default: return null;
  }
}

export function Dado({ faces, valor, skin, tamanho = 56, destaque, girando, subiu }: {
  faces: number; valor: number | string; skin: Skin; tamanho?: number; destaque?: boolean; girando?: boolean; subiu?: boolean;
}) {
  const f = formaDado(faces);
  const fonte = String(valor).length > 1 ? 30 : 36;
  return (
    <svg className={`dado ${girando ? "girando" : ""}`} width={tamanho} height={tamanho} viewBox="0 0 100 100" aria-label={`d${faces}: ${valor}`}>
      <defs>
        <linearGradient id={`g-${skin.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={skin.brilho} stopOpacity="0.55" />
          <stop offset="0.45" stopColor={skin.corpo} stopOpacity="1" />
          <stop offset="1" stopColor={skin.corpo} stopOpacity="1" />
        </linearGradient>
      </defs>
      {f ? (
        <>
          <polygon points={f.contorno} fill={`url(#g-${skin.id})`} stroke={destaque ? "#ffe08a" : skin.borda}
            strokeWidth={destaque ? 6 : 4} strokeLinejoin="round" />
          {f.linhas && <path d={f.linhas} fill="none" stroke={skin.borda} strokeOpacity="0.45" strokeWidth="2.5" />}
          <text x="50" y={f.ty} textAnchor="middle" dominantBaseline="middle" fontSize={fonte} fontWeight={800}
            fill={skin.numero} fontFamily="Alegreya, Georgia, serif">{valor}</text>
        </>
      ) : (
        <>
          <circle cx="50" cy="50" r="44" fill={`url(#g-${skin.id})`} stroke={destaque ? "#ffe08a" : skin.borda} strokeWidth="4" />
          <text x="50" y="52" textAnchor="middle" dominantBaseline="middle" fontSize={fonte} fontWeight={800}
            fill={skin.numero} fontFamily="Alegreya, Georgia, serif">{valor}</text>
        </>
      )}
      {subiu && <text x="88" y="16" textAnchor="middle" fontSize="20" fill="#ffe08a">▲</text>}
    </svg>
  );
}

/** Dadinhos pequenos que ficam no log. */
export function DadosNoLog({ r }: { r: Rolagem }) {
  const skin = skinPorId(r.skin);
  return (
    <div className="dados-log" title={`${r.rotulo}: ${r.quantidade}d${r.faces}${r.bonus ? (r.bonus > 0 ? "+" + r.bonus : r.bonus) : ""}`}>
      {r.finais.map((v, i) => (
        <Dado key={i} faces={r.faces} valor={v} skin={skin} tamanho={28} subiu={v !== r.naturais[i]} destaque={r.critico} />
      ))}
      <span className="dados-log-total">{r.bonus ? `${r.bonus > 0 ? "+" : ""}${r.bonus} ` : ""}= {r.total}</span>
    </div>
  );
}

// ------------------------------------------------------------ animação

const DURACAO_GIRO = 950;
const DURACAO_PAUSA = 1500;

/**
 * Mostra os dados rolando no meio do tabuleiro, com os mesmos valores
 * que o servidor tirou. Uma entrada do log por vez.
 */
export function RolagemAnimada({ entrada, aoTerminar, aoAssentar, rapido }: {
  entrada: EntradaLog; aoTerminar: () => void; aoAssentar: (e: EntradaLog) => void; rapido: boolean;
}) {
  const [fase, setFase] = useState<"girando" | "parado" | "saindo">("girando");
  const [tick, setTick] = useState(0);
  const reduzido = useMemo(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false, []);

  useEffect(() => {
    const giro = reduzido ? 0 : rapido ? 450 : DURACAO_GIRO;
    const pausa = rapido ? 700 : DURACAO_PAUSA;
    const intervalo = giro > 0 ? setInterval(() => setTick((t) => t + 1), 70) : undefined;
    const qtd = entrada.rolagens.reduce((t, r) => t + r.finais.length, 0);
    if (giro > 0) som.chacoalhar(giro / 1000 - 0.05);
    const t1 = setTimeout(() => {
      setFase("parado");
      if (intervalo) clearInterval(intervalo);
      som.quicar(qtd);
      setTimeout(() => aoAssentar(entrada), 160);
    }, giro);
    const t2 = setTimeout(() => setFase("saindo"), giro + pausa);
    const t3 = setTimeout(aoTerminar, giro + pausa + 250);
    return () => { if (intervalo) clearInterval(intervalo); clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entrada.id]);

  const girando = fase === "girando";
  return (
    <div className={`rolagem-animada ${fase}`} onClick={aoTerminar} role="status" aria-live="polite">
      {entrada.rolagens.slice(0, 4).map((r, gi) => {
        const skin = skinPorId(r.skin);
        return (
          <div className="rolagem-grupo" key={gi}>
            <div className="rolagem-rotulo">{r.rotulo}</div>
            <div className="rolagem-dados">
              {r.finais.map((v, i) => (
                <div className="rolagem-dado" key={i} style={{ animationDelay: `${i * 60 + gi * 90}ms` }}>
                  <Dado faces={r.faces} skin={skin} tamanho={r.finais.length > 4 ? 48 : 64} girando={girando}
                    valor={girando ? 1 + ((tick * 7 + i * 3 + gi * 5) % r.faces) : v}
                    subiu={!girando && v !== r.naturais[i]} destaque={!girando && r.critico} />
                </div>
              ))}
            </div>
            <div className={`rolagem-total ${girando ? "oculto" : ""}`}>
              {r.bonus !== 0 && <span className="rolagem-bonus">{r.somaDados} {r.bonus > 0 ? "+" : "−"} {Math.abs(r.bonus)}</span>}
              <strong>{r.total}</strong>
              {r.critico && <em className="rolagem-critico">crítico!</em>}
              {r.usouPiso && <em className="rolagem-piso">▲ piso {r.piso}</em>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

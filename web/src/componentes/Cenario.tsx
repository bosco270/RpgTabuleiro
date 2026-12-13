// Objetos do cenário: pedra, árvore, muro, barril, cerca, arbusto, buraco e lago.
// Cada um tem dois desenhos: visto de cima (as duas vistas usam no chão)
// e em pé (só a vista inclinada, por cima do chão girado).
import type { Mapa, ObjetoMapa } from "../tipos";

/** Objetos que ficam rentes ao chão: na vista inclinada são desenhados no próprio chão. */
export const OBJETOS_NO_CHAO = new Set(["buraco", "agua", "barreira"]);
/** Só o mestre enxerga (contorno para editar); para os jogadores a parede é a da imagem de fundo. */
export const OBJETOS_DO_MESTRE = new Set(["barreira"]);

export type Vizinhos = { n: boolean; s: boolean; l: boolean; o: boolean };

export function vizinhos(mapa: Mapa, o: ObjetoMapa): Vizinhos {
  const tem = (x: number, y: number) => mapa.obstaculos.some((v) => v.x === x && v.y === y && (v.tipo ?? "pedra") === (o.tipo ?? "pedra"));
  return { n: tem(o.x, o.y - 1), s: tem(o.x, o.y + 1), l: tem(o.x + 1, o.y), o: tem(o.x - 1, o.y) };
}

/** Gradientes usados pelos desenhos (uma vez por tabuleiro). */
export function DefsCenario() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <radialGradient id="cen-pedra" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#a39b8e" /><stop offset=".5" stopColor="#6a645a" /><stop offset="1" stopColor="#3a3630" />
        </radialGradient>
        <radialGradient id="cen-copa" cx="38%" cy="32%" r="70%">
          <stop offset="0" stopColor="#6fa04a" /><stop offset=".55" stopColor="#3d6b2c" /><stop offset="1" stopColor="#22401b" />
        </radialGradient>
        <radialGradient id="cen-arbusto" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#8cbf5a" /><stop offset="1" stopColor="#3f6e2a" />
        </radialGradient>
        <radialGradient id="cen-buraco" cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor="#000" /><stop offset=".6" stopColor="#120c08" /><stop offset=".85" stopColor="#3a2a1c" /><stop offset="1" stopColor="#5a4430" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="cen-agua" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f6d99" /><stop offset="1" stopColor="#1d4a70" />
        </linearGradient>
        <linearGradient id="cen-barril" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#5a3418" /><stop offset=".45" stopColor="#9a6233" /><stop offset="1" stopColor="#4a2a12" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const MADEIRA = "#7a4f2a", MADEIRA_ESC = "#4a2f18";

/** Desenho visto de cima, ocupando uma casa (viewBox 0..100). */
export function ObjetoDeCima({ o, viz, tamanho, left, top }: { o: ObjetoMapa; viz: Vizinhos; tamanho: number; left: number; top: number }) {
  const tipo = o.tipo ?? "pedra";
  return (
    <svg className={`objeto objeto-${tipo}`} viewBox="0 0 100 100" width={tamanho} height={tamanho} style={{ left, top }}>
      {conteudoDeCima(tipo, viz)}
    </svg>
  );
}

function conteudoDeCima(tipo: string, v: Vizinhos) {
  switch (tipo) {
    case "arvore":
      return (
        <>
          <ellipse cx="58" cy="62" rx="40" ry="34" fill="rgba(0,0,0,.35)" />
          <circle cx="50" cy="50" r="38" fill="url(#cen-copa)" />
          <circle cx="28" cy="40" r="17" fill="#3d6b2c" /><circle cx="70" cy="34" r="16" fill="#46782f" />
          <circle cx="68" cy="68" r="17" fill="#2f5524" /><circle cx="34" cy="70" r="15" fill="#355e27" />
          <circle cx="44" cy="40" r="14" fill="#6fa04a" opacity=".75" />
        </>
      );
    case "muro":
      return (
        <>
          <rect x="0" y="0" width="100" height="100" fill="#6b5b4c" />
          {[0, 25, 50, 75].map((y, i) => (
            <g key={y}>
              <line x1="0" y1={y} x2="100" y2={y} stroke="#3e342b" strokeWidth="3" />
              {[0, 1, 2].map((k) => {
                const x = (k * 40 + (i % 2) * 20) % 100;
                return <line key={k} x1={x} y1={y} x2={x} y2={y + 25} stroke="#3e342b" strokeWidth="3" />;
              })}
            </g>
          ))}
          <rect x="1.5" y="1.5" width="97" height="97" fill="none" stroke="#2c241d" strokeWidth="3" />
        </>
      );
    case "barril":
      return (
        <>
          <ellipse cx="56" cy="58" rx="34" ry="32" fill="rgba(0,0,0,.35)" />
          <circle cx="50" cy="50" r="32" fill="#8a5a30" stroke="#2e2014" strokeWidth="5" />
          <circle cx="50" cy="50" r="22" fill="none" stroke="#5a3a1e" strokeWidth="2" />
          <line x1="28" y1="50" x2="72" y2="50" stroke="#5a3a1e" strokeWidth="2" />
          <line x1="36" y1="36" x2="64" y2="64" stroke="#5a3a1e" strokeWidth="1.5" opacity=".6" />
        </>
      );
    case "cerca": {
      // trilhos até os vizinhos que também são cerca; sozinha, fica deitada
      const sozinha = !v.n && !v.s && !v.l && !v.o;
      const horizontal = sozinha || v.l || v.o;
      return (
        <>
          {(horizontal) && <>
            <rect x={v.o || sozinha ? 0 : 50} y="38" width={(v.o || sozinha ? 50 : 0) + (v.l || sozinha ? 50 : 0)} height="7" fill={MADEIRA} stroke={MADEIRA_ESC} strokeWidth="1.5" />
            <rect x={v.o || sozinha ? 0 : 50} y="56" width={(v.o || sozinha ? 50 : 0) + (v.l || sozinha ? 50 : 0)} height="7" fill={MADEIRA} stroke={MADEIRA_ESC} strokeWidth="1.5" />
          </>}
          {(v.n || v.s) && <>
            <rect y={v.n ? 0 : 50} x="38" height={(v.n ? 50 : 0) + (v.s ? 50 : 0)} width="7" fill={MADEIRA} stroke={MADEIRA_ESC} strokeWidth="1.5" />
            <rect y={v.n ? 0 : 50} x="56" height={(v.n ? 50 : 0) + (v.s ? 50 : 0)} width="7" fill={MADEIRA} stroke={MADEIRA_ESC} strokeWidth="1.5" />
          </>}
          <rect x="40" y="40" width="20" height="20" rx="3" fill="#8f6036" stroke={MADEIRA_ESC} strokeWidth="2.5" />
        </>
      );
    }
    case "barreira":
      return (
        <g>
          <rect x="4" y="4" width="92" height="92" fill="rgba(235,60,50,.38)" stroke="#ff5a45" strokeWidth="6" strokeDasharray="14 8" />
          <path d="M4 4 L96 96 M96 4 L4 96" stroke="#ff5a45" strokeWidth="3" opacity=".7" />
        </g>
      );
    case "arbusto":
      return (
        <g opacity=".92">
          <circle cx="32" cy="38" r="20" fill="url(#cen-arbusto)" /><circle cx="66" cy="36" r="19" fill="url(#cen-arbusto)" />
          <circle cx="50" cy="58" r="24" fill="url(#cen-arbusto)" /><circle cx="28" cy="66" r="16" fill="url(#cen-arbusto)" />
          <circle cx="72" cy="66" r="17" fill="url(#cen-arbusto)" />
          <circle cx="40" cy="44" r="4" fill="#c64b3c" /><circle cx="62" cy="58" r="3.5" fill="#c64b3c" />
        </g>
      );
    case "buraco":
      return (
        <>
          <ellipse cx="50" cy="52" rx="46" ry="44" fill="url(#cen-buraco)" />
          <path d="M14 46 Q30 18 52 14 Q80 16 88 44" fill="none" stroke="#6b5038" strokeWidth="4" strokeLinecap="round" opacity=".7" />
        </>
      );
    case "agua":
      return (
        <>
          <rect x="0" y="0" width="100" height="100" fill="url(#cen-agua)" />
          <path d="M12 30 q8 -6 16 0 t16 0 M52 62 q8 -6 16 0 t16 0 M18 78 q7 -5 14 0" fill="none" stroke="#9fd0f0" strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
          {/* margem onde não tem mais água */}
          {!v.n && <rect x="0" y="0" width="100" height="6" fill="#c9b98f" opacity=".75" />}
          {!v.s && <rect x="0" y="94" width="100" height="6" fill="#c9b98f" opacity=".75" />}
          {!v.o && <rect x="0" y="0" width="6" height="100" fill="#c9b98f" opacity=".75" />}
          {!v.l && <rect x="94" y="0" width="6" height="100" fill="#c9b98f" opacity=".75" />}
        </>
      );
    default: // pedra
      return (
        <>
          <ellipse cx="56" cy="60" rx="40" ry="34" fill="rgba(0,0,0,.35)" />
          <path d="M14 58 C10 34 28 14 50 13 C74 12 90 30 88 52 C86 76 66 88 46 86 C26 84 16 74 14 58 Z" fill="url(#cen-pedra)" />
          <path d="M30 36 C38 26 52 22 62 26" fill="none" stroke="#c4bcae" strokeWidth="3" strokeLinecap="round" opacity=".6" />
          <path d="M50 50 L62 62 M58 44 L66 48" stroke="#3a3630" strokeWidth="2" opacity=".6" />
        </>
      );
  }
}

/**
 * Desenho em pé para a vista inclinada. As coordenadas são em pixels com a
 * origem no centro da casa no chão (y negativo = para cima).
 * hw/hh: meia largura e meia altura do losango da casa na tela.
 */
export function ObjetoEmPe({ o, viz, s, hw, hh, X, Y, z }: {
  o: ObjetoMapa; viz: Vizinhos; s: number; hw: number; hh: number; X: number; Y: number; z: number;
}) {
  const tipo = o.tipo ?? "pedra";
  return (
    <svg className="objeto-iso" width="1" height="1" style={{ left: X, top: Y, zIndex: z }}>
      {conteudoEmPe(tipo, viz, s, hw, hh)}
    </svg>
  );
}

function prisma(hw: number, hh: number, h: number, topo: string, esq: string, dir: string, borda = "none") {
  return (
    <>
      <polygon points={`${-hw},${-h} 0,${hh - h} 0,${hh} ${-hw},0`} fill={esq} />
      <polygon points={`${hw},${-h} 0,${hh - h} 0,${hh} ${hw},0`} fill={dir} />
      <polygon points={`0,${-hh - h} ${hw},${-h} 0,${hh - h} ${-hw},${-h}`} fill={topo} stroke={borda} strokeWidth="1" />
    </>
  );
}

export function conteudoEmPe(tipo: string, v: Vizinhos, s: number, hw: number, hh: number) {
  const sombra = (rx: number) => <ellipse cx={s * 0.06} cy={hh * 0.15} rx={rx} ry={rx * hh / hw} fill="rgba(0,0,0,.35)" />;
  switch (tipo) {
    case "arvore": {
      const tr = s * 0.07;
      return (
        <>
          {sombra(hw * 0.7)}
          <path d={`M${-tr},0 L${-tr * 0.8},${-s * 0.7} L${tr * 0.8},${-s * 0.7} L${tr},0 Z`} fill="#5a3a1f" />
          <path d={`M${tr * 0.2},0 L${tr * 0.2},${-s * 0.7}`} stroke="#3c2614" strokeWidth={tr * 0.6} />
          <circle cx={-s * 0.2} cy={-s * 0.82} r={s * 0.3} fill="#2f5524" />
          <circle cx={s * 0.2} cy={-s * 0.8} r={s * 0.3} fill="#2a4c20" />
          <circle cx={0} cy={-s * 1.08} r={s * 0.34} fill="url(#cen-copa)" />
          <circle cx={-s * 0.12} cy={-s * 0.98} r={s * 0.22} fill="#4b7f33" opacity=".7" />
          <circle cx={-s * 0.16} cy={-s * 1.18} r={s * 0.1} fill="#7fb055" opacity=".55" />
        </>
      );
    }
    case "arbusto":
      return (
        <g opacity=".95">
          <circle cx={-s * 0.24} cy={-s * 0.14} r={s * 0.2} fill="url(#cen-arbusto)" />
          <circle cx={s * 0.24} cy={-s * 0.14} r={s * 0.2} fill="url(#cen-arbusto)" />
          <circle cx={0} cy={-s * 0.26} r={s * 0.24} fill="url(#cen-arbusto)" />
          <circle cx={-s * 0.08} cy={-s * 0.04} r={s * 0.18} fill="#4a7f30" />
          <circle cx={s * 0.12} cy={-s * 0.06} r={s * 0.17} fill="#447529" />
          <circle cx={-s * 0.1} cy={-s * 0.3} r={s * 0.035} fill="#c64b3c" />
          <circle cx={s * 0.14} cy={-s * 0.18} r={s * 0.03} fill="#c64b3c" />
        </g>
      );
    case "muro": {
      const h = s * 0.85;
      const linhas = [0.33, 0.66].map((t) => (
        <g key={t} stroke="#2e2620" strokeWidth="1.2" opacity=".7">
          <line x1={-hw} y1={-h * t} x2={0} y2={hh - h * t} />
          <line x1={hw} y1={-h * t} x2={0} y2={hh - h * t} />
        </g>
      ));
      return <>{prisma(hw, hh, h, "#8b7a68", "#5e4f41", "#463a30", "#a39079")}{linhas}</>;
    }
    case "barril": {
      const r = s * 0.27, h = s * 0.5, ry = r * hh / hw;
      return (
        <>
          {sombra(r * 1.2)}
          <path d={`M${-r},${-h} L${-r},0 A${r},${ry} 0 0 0 ${r},0 L${r},${-h} Z`} fill="url(#cen-barril)" />
          {[0.2, 0.8].map((t) => <path key={t} d={`M${-r},${-h * t} A${r},${ry} 0 0 0 ${r},${-h * t}`} fill="none" stroke="#2e2014" strokeWidth={s * 0.035} />)}
          <ellipse cx="0" cy={-h} rx={r} ry={ry} fill="#9a6a3a" stroke="#2e2014" strokeWidth={s * 0.03} />
          <ellipse cx="0" cy={-h} rx={r * 0.6} ry={ry * 0.6} fill="none" stroke="#5a3a1e" strokeWidth="1" />
        </>
      );
    }
    case "cerca": {
      // vetores na tela para cada vizinho: leste, oeste, sul, norte
      const dirs: [boolean, number, number][] = [[v.l, hw, hh], [v.o, -hw, -hh], [v.s, -hw, hh], [v.n, hw, -hh]];
      const sozinha = !v.n && !v.s && !v.l && !v.o;
      if (sozinha) { dirs[0][0] = true; dirs[1][0] = true; }
      const alturas = [s * 0.18, s * 0.36];
      const ordem = [...dirs].sort((a, b) => a[2] - b[2]); // os de trás primeiro
      const poste = (x: number, y: number, k: string) => (
        <g key={k}>
          <rect x={x - s * 0.035} y={y - s * 0.5} width={s * 0.07} height={s * 0.5} fill="#8f6036" stroke={MADEIRA_ESC} strokeWidth="1" />
          <polygon points={`${x - s * 0.035},${y - s * 0.5} ${x},${y - s * 0.56} ${x + s * 0.035},${y - s * 0.5}`} fill="#a8743f" />
        </g>
      );
      return (
        <>
          {ordem.filter((d) => d[0] && d[2] < 0).map(([, dx, dy], i) => (
            <g key={`t${i}`}>{alturas.map((a) => <line key={a} x1={0} y1={-a} x2={dx / 2} y2={dy / 2 - a} stroke={MADEIRA} strokeWidth={s * 0.06} strokeLinecap="round" />)}</g>
          ))}
          {poste(0, 0, "p")}
          {ordem.filter((d) => d[0] && d[2] >= 0).map(([, dx, dy], i) => (
            <g key={`f${i}`}>{alturas.map((a) => <line key={a} x1={0} y1={-a} x2={dx / 2} y2={dy / 2 - a} stroke={MADEIRA} strokeWidth={s * 0.06} strokeLinecap="round" />)}</g>
          ))}
        </>
      );
    }
    default: { // pedra: um pedregulho
      const w = hw * 0.85, h = s * 0.55;
      return (
        <>
          {sombra(w)}
          <path d={`M${-w},${hh * 0.2} C${-w * 1.1},${-h * 0.6} ${-w * 0.4},${-h * 1.05} ${w * 0.1},${-h} C${w * 0.7},${-h * 0.95} ${w * 1.1},${-h * 0.4} ${w},${hh * 0.2} C${w * 0.6},${hh * 0.7} ${-w * 0.6},${hh * 0.7} ${-w},${hh * 0.2} Z`}
            fill="url(#cen-pedra)" stroke="#2e2a25" strokeWidth="1" />
          <path d={`M${-w * 0.5},${-h * 0.6} C${-w * 0.2},${-h * 0.9} ${w * 0.2},${-h * 0.92} ${w * 0.4},${-h * 0.75}`} fill="none" stroke="#c4bcae" strokeWidth={s * 0.03} strokeLinecap="round" opacity=".6" />
          <path d={`M${w * 0.1},${-h * 0.3} L${w * 0.35},${0}`} stroke="#3a3630" strokeWidth="1.5" opacity=".6" />
        </>
      );
    }
  }
}

/** Saquinho de moedas deixado por um inimigo (as duas vistas). */
export function Saquinho({ tamanho, left, top, z, emPe }: { tamanho: number; left: number; top: number; z?: number; emPe?: boolean }) {
  const s = tamanho * (emPe ? 0.5 : 0.46);
  return (
    <svg className={`saquinho ${emPe ? "em-pe" : ""}`} viewBox="0 0 40 44" width={s} height={s * 1.1}
      style={emPe ? { left: left - s / 2, top: top - s * 1.05, zIndex: z } : { left: left - s / 2, top: top - s * 0.55 }} aria-hidden>
      <ellipse cx="20" cy="41" rx="14" ry="3" fill="rgba(0,0,0,.35)" />
      <path d="M8 38 C3 30 6 18 15 14 L25 14 C34 18 37 30 32 38 Z" fill="#9a6a34" stroke="#3e2712" strokeWidth="2" />
      <path d="M14 14 C12 9 15 6 20 8 C25 6 28 9 26 14 Z" fill="#b07c3f" stroke="#3e2712" strokeWidth="2" />
      <path d="M14 14.5 Q20 17 26 14.5" stroke="#e9b949" strokeWidth="2.4" fill="none" />
      <circle cx="20" cy="27" r="6" fill="#e9b949" stroke="#7a5a12" strokeWidth="1.6" />
      <text x="20" y="30.2" textAnchor="middle" fontSize="8" fontWeight="700" fill="#6b4a0c">$</text>
    </svg>
  );
}

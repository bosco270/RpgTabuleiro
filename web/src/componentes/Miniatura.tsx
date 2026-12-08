// =============================================================
//  Miniaturas: o mesmo bonequinho para todo mundo, pintado com a
//  cor do jogador. O que muda entre as classes é o equipamento
//  (elmo e escudo, chapéu e cajado, capuz e arco...).
//  Caixa de desenho: 100 de largura por 120 de altura; a base
//  fica embaixo, em y ≈ 104.
// =============================================================

/** Mistura uma cor com outra (t = 0 mantém a primeira, t = 1 vira a segunda). */
function misturar(hex: string, alvo: string, t: number) {
  const p = (h: string) => {
    const s = h.replace("#", "");
    const n = s.length === 3 ? s.split("").map((c) => c + c).join("") : s.padEnd(6, "0");
    return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) || 0);
  };
  const a = p(hex), b = p(alvo);
  return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

const ACO = "#b9c1c9", ACO_ESCURO = "#545c66", MADEIRA = "#7a5230", OURO = "#e2b84a", OSSO = "#ece5d3";

/** Tamanho relativo de cada classe (goblin é baixinho, orc e chefe são grandes). */
const ESCALA: Record<string, number> = { goblin: 0.82, orc: 1.08, chefe: 1.14 };

export function Miniatura({ classe, cor, id, caido, ativo, selecionado, vida, imagem }: {
  classe: string;
  cor: string;
  imagem?: string | null; // imagem própria do jogador (256×320, pés embaixo)
  id: string;            // único na página (para os gradientes)
  caido?: boolean;
  ativo?: boolean;
  selecionado?: boolean;
  vida?: number;         // 0..1 (omitido = sem barra)
}) {
  const claro = misturar(cor, "#ffffff", 0.35);
  const escuro = misturar(cor, "#000000", 0.45);
  const escala = ESCALA[classe] ?? 1;
  const g = (n: string) => `${n}-${id}`;
  const corpoBase = classe === "morto-vivo"
    ? "M34 60 C34 54 42 50 50 50 C58 50 66 54 66 60 L71 96 L66 100 L61 95 L56 101 L50 95 L44 101 L39 95 L34 100 L29 96 Z"
    : "M34 60 C34 54 42 50 50 50 C58 50 66 54 66 60 L72 98 C64 104 36 104 28 98 Z";
  const corVida = vida === undefined ? "" : vida > 0.5 ? "#6fbf4a" : vida > 0.25 ? "#e0a93a" : "#e0503f";

  return (
    <g className={`miniatura ${caido ? "caida" : ""}`}>
      <defs>
        <linearGradient id={g("luz")} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity=".38" />
          <stop offset=".45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".4" />
        </linearGradient>
        <radialGradient id={g("cabeca")} cx=".38" cy=".35" r=".7">
          <stop offset="0" stopColor={claro} />
          <stop offset="1" stopColor={escuro} />
        </radialGradient>
        <linearGradient id={g("aco")} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#eef2f5" />
          <stop offset="1" stopColor={ACO_ESCURO} />
        </linearGradient>
      </defs>

      {/* base da miniatura */}
      <ellipse cx="50" cy="106" rx="31" ry="9" fill="#1a110b" />
      <ellipse cx="50" cy="103" rx="31" ry="9" fill="#3e2c1f" stroke={ativo ? "#ffe08a" : selecionado ? "#ecdfbd" : "#6b5038"}
        strokeWidth={ativo || selecionado ? 3 : 1.5} strokeDasharray={selecionado && !ativo ? "5 4" : undefined}
        className={ativo ? "base-ativa" : undefined} />

      {imagem && (
        // anel na cor do jogador, para saber de quem é o bonequinho
        <ellipse cx="50" cy="103" rx="25" ry="6.5" fill={cor} opacity=".55" stroke={cor} strokeWidth="2" />
      )}
      {imagem ? (
        <g className={caido ? "corpo-caido" : undefined}>
        <g transform={`translate(50 103) ${caido ? "rotate(-82) translate(0 -18)" : ""} translate(-50 -103)`}>
          <image href={imagem} x="6" y="-2" width="88" height="108" preserveAspectRatio="xMidYMax meet" />
        </g>
        </g>
      ) : (
      <g className={caido ? "corpo-caido" : undefined}>
      <g transform={`translate(50 103) ${caido ? "rotate(-82) translate(0 -18)" : ""} scale(${escala}) translate(-50 -103)`}>
        <Atras classe={classe} />

        {/* corpo e cabeça: iguais para todas as classes */}
        <path d={corpoBase} fill={cor} stroke={escuro} strokeWidth="1.5" />
        <path d={corpoBase} fill={`url(#${g("luz")})`} />
        <path d="M38 99 C45 102 55 102 62 99" stroke={escuro} strokeWidth="1.2" fill="none" opacity=".6" />
        {/* braços e mãos */}
        <path d="M37.5 56 Q30 63 29.5 75 M62.5 56 Q70 63 71.5 75" stroke={escuro} strokeWidth="9.5" strokeLinecap="round" fill="none" />
        <path d="M37.5 56 Q30 63 29.5 75 M62.5 56 Q70 63 71.5 75" stroke={cor} strokeWidth="6.5" strokeLinecap="round" fill="none" />
        <circle cx="29.5" cy="77" r="3.6" fill={classe === "morto-vivo" ? OSSO : claro} stroke={escuro} strokeWidth="1" />
        <circle cx="71.5" cy="77" r="3.6" fill={classe === "morto-vivo" ? OSSO : claro} stroke={escuro} strokeWidth="1" />
        <circle cx="50" cy="38" r="12.5" fill={classe === "morto-vivo" ? OSSO : `url(#${g("cabeca")})`} stroke={escuro} strokeWidth="1.5" />

        <Frente classe={classe} cor={cor} claro={claro} escuro={escuro} aco={`url(#${g("aco")})`} />
      </g>
      </g>
      )}

      {vida !== undefined && !caido && (
        <g>
          <rect x="22" y="113" width="56" height="5" rx="2.5" fill="#1a110b" />
          <rect x="22.8" y="113.8" width={Math.max(0, 54.4 * vida)} height="3.4" rx="1.7" fill={corVida} />
        </g>
      )}
    </g>
  );
}

/** Coisas desenhadas atrás do corpo (aljava, capa, penas...). */
function Atras({ classe }: { classe: string }) {
  switch (classe) {
    case "arqueiro":
      return <g>
        <path d="M57 47 L69 27 L75 31 L63 51 Z" fill="#6b4426" stroke="#3b2414" strokeWidth="1" />
        {[0, 4, 8].map((d) => <path key={d} d={`M${67 + d / 2} ${28 - d / 3} l4 -8`} stroke="#d9c9a4" strokeWidth="1.6" />)}
      </g>;
    case "chefe":
      return <path d="M33 54 Q50 48 67 54 L78 102 Q50 108 22 102 Z" fill="#6a1a1a" stroke="#2a0a0a" strokeWidth="1.2" />;
    case "xama":
      return <g>{[-28, -14, 0, 14, 28].map((a, i) => (
        <ellipse key={a} cx="50" cy="16" rx="3.2" ry="12" fill={["#c0392b", "#e2b84a", "#1abc9c", "#e2b84a", "#c0392b"][i]}
          stroke="#2a1a10" strokeWidth=".8" transform={`rotate(${a} 50 34)`} />
      ))}</g>;
    default:
      return null;
  }
}

/** Equipamento na frente do corpo: é o que diferencia as classes. */
function Frente({ classe, cor, claro, escuro, aco }: { classe: string; cor: string; claro: string; escuro: string; aco: string }) {
  const olhos = (c = "#1a120c") => <g fill={c}><circle cx="45.5" cy="38.5" r="1.7" /><circle cx="54.5" cy="38.5" r="1.7" /></g>;

  switch (classe) {
    case "guerreiro":
      return <g>
        {olhos()}
        {/* elmo com proteção do nariz */}
        <path d="M37 39 A13 13 0 0 1 63 39 L63 41.5 L37 41.5 Z" fill={aco} stroke={ACO_ESCURO} strokeWidth="1.2" />
        <rect x="48.6" y="39" width="2.8" height="8" fill={ACO} stroke={ACO_ESCURO} strokeWidth=".8" />
        {/* espada */}
        <path d="M71 34 L73 28 L75 34 L75 76 L71 76 Z" fill={aco} stroke={ACO_ESCURO} strokeWidth="1" />
        <rect x="66" y="76" width="14" height="3.4" rx="1" fill={OURO} stroke="#7a5a10" strokeWidth=".8" />
        <rect x="71.4" y="79.4" width="3.2" height="8" fill="#4a2e18" />
        <circle cx="73" cy="89" r="2.4" fill={OURO} />
        {/* escudo redondo */}
        <circle cx="30" cy="72" r="13.5" fill={escuro} stroke={ACO_ESCURO} strokeWidth="2.5" />
        <circle cx="30" cy="72" r="9.5" fill="none" stroke={claro} strokeWidth="1.5" opacity=".7" />
        <circle cx="30" cy="72" r="3.6" fill={aco} stroke={ACO_ESCURO} strokeWidth="1" />
      </g>;

    case "mago":
      return <g>
        {olhos()}
        {/* barba */}
        <path d="M42 43 Q50 62 58 43 Q50 48 42 43 Z" fill="#e9e3d4" stroke="#8d8471" strokeWidth=".8" />
        {/* chapéu pontudo */}
        <path d="M30 33 Q50 27 70 33 Q66 37 50 35 Q34 37 30 33 Z" fill={escuro} stroke="#000" strokeOpacity=".5" strokeWidth="1" />
        <path d="M38 33 Q44 18 58 2 Q55 18 62 33 Z" fill={escuro} stroke="#000" strokeOpacity=".5" strokeWidth="1" />
        <path d="M39.5 30 Q50 27 60.5 30" stroke={OURO} strokeWidth="2" fill="none" />
        <path d="M51 15 l1.2 2.6 2.8.3 -2.1 1.9 .6 2.8 -2.5 -1.4 -2.5 1.4 .6 -2.8 -2.1 -1.9 2.8 -.3 z" fill={OURO} />
        {/* cajado com orbe */}
        <line x1="74" y1="30" x2="74" y2="102" stroke={MADEIRA} strokeWidth="3.6" strokeLinecap="round" />
        <circle cx="74" cy="25" r="8" fill="#9fd8ff" opacity=".35" />
        <circle cx="74" cy="25" r="5" fill="#bfe6ff" stroke="#3a7fb0" strokeWidth="1" />
      </g>;

    case "arqueiro":
      return <g>
        {olhos()}
        {/* capuz */}
        <path d="M35.5 42 Q34 22 50 21 Q66 22 64.5 42 L61 43 Q60 30 50 29 Q40 30 39 43 Z" fill={escuro} stroke="#000" strokeOpacity=".4" strokeWidth="1" />
        <path d="M50 21 L52 14 L55 23 Z" fill={escuro} />
        {/* arco */}
        <path d="M27 44 Q10 72 27 100" stroke={MADEIRA} strokeWidth="3.6" fill="none" strokeLinecap="round" />
        <line x1="27" y1="44" x2="27" y2="100" stroke="#e8e0cc" strokeWidth="1" />
        <rect x="23.5" y="69" width="6" height="7" rx="1" fill="#3b2414" />
      </g>;

    case "curandeiro":
      return <g>
        {olhos()}
        {/* auréola */}
        <ellipse cx="50" cy="23" rx="12" ry="3.4" fill="none" stroke={OURO} strokeWidth="2.6" />
        {/* manto com faixa clara e cruz */}
        <path d="M46.5 51 L53.5 51 L56 100 L44 100 Z" fill="#f3ead2" stroke="#b9a77a" strokeWidth=".8" />
        <rect x="48.4" y="60" width="3.2" height="12" fill={OURO} />
        <rect x="45" y="63.4" width="10" height="3.2" fill={OURO} />
        {/* cajado com sol */}
        <line x1="74" y1="36" x2="74" y2="102" stroke={MADEIRA} strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="74" cy="30" r="5.5" fill={OURO} stroke="#8a6512" strokeWidth="1" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <line key={a} x1="74" y1="21.5" x2="74" y2="19" stroke={OURO} strokeWidth="1.8" transform={`rotate(${a} 74 30)`} />
        ))}
      </g>;

    case "ladino":
      return <g>
        {/* capuz baixo e máscara */}
        <path d="M35 44 Q33 21 50 20 Q67 21 65 44 L61 48 Q60 31 50 30 Q40 31 39 48 Z" fill={escuro} stroke="#000" strokeOpacity=".5" strokeWidth="1" />
        <rect x="38.5" y="35.5" width="23" height="6" rx="3" fill="#1a120c" />
        <circle cx="45.5" cy="38.5" r="1.3" fill="#f2e6c0" /><circle cx="54.5" cy="38.5" r="1.3" fill="#f2e6c0" />
        {/* cinto e duas adagas */}
        <rect x="33" y="74" width="34" height="4" fill="#3b2414" />
        <path d="M27 62 L30 62 L29.5 84 L28.5 88 L27.5 84 Z" fill={aco} stroke={ACO_ESCURO} strokeWidth=".8" />
        <rect x="25" y="60" width="7" height="2.4" fill={OURO} />
        <path d="M70 62 L73 62 L72.5 84 L71.5 88 L70.5 84 Z" fill={aco} stroke={ACO_ESCURO} strokeWidth=".8" />
        <rect x="68" y="60" width="7" height="2.4" fill={OURO} />
      </g>;

    case "goblin":
      return <g>
        {/* orelhas pontudas */}
        <path d="M39 35 L17 26 L38 43 Z" fill={cor} stroke={escuro} strokeWidth="1.3" />
        <path d="M61 35 L83 26 L62 43 Z" fill={cor} stroke={escuro} strokeWidth="1.3" />
        {olhos("#ffd34d")}
        <path d="M45 44 L47 46 L49 44 L51 46 L53 44 L55 46" stroke="#1a120c" strokeWidth="1" fill="none" />
        {/* adaga */}
        <path d="M70 58 L73 58 L72.5 80 L71.5 85 L70.5 80 Z" fill={aco} stroke={ACO_ESCURO} strokeWidth=".8" />
        <rect x="68" y="56" width="7" height="2.4" fill="#5a3a1a" />
      </g>;

    case "orc":
      return <g>
        {olhos("#ffcf3d")}
        {/* presas */}
        <path d="M44 45 L45.5 39.5 L47 45 Z M53 45 L54.5 39.5 L56 45 Z" fill={OSSO} stroke="#8d8471" strokeWidth=".6" />
        {/* elmo com chifres */}
        <path d="M37.5 35 A12.5 12.5 0 0 1 62.5 35 Z" fill={aco} stroke={ACO_ESCURO} strokeWidth="1.2" />
        <path d="M38 32 Q26 26 27 13 Q33 26 41 28 Z" fill={OSSO} stroke="#8d8471" strokeWidth="1" />
        <path d="M62 32 Q74 26 73 13 Q67 26 59 28 Z" fill={OSSO} stroke="#8d8471" strokeWidth="1" />
        {/* machado */}
        <line x1="74" y1="34" x2="74" y2="102" stroke={MADEIRA} strokeWidth="3.6" strokeLinecap="round" />
        <path d="M75 38 Q90 40 88 56 Q82 50 75 52 Z" fill={aco} stroke={ACO_ESCURO} strokeWidth="1" />
      </g>;

    case "xama":
      return <g>
        {/* máscara de osso */}
        <path d="M40 31 Q50 26 60 31 L58 46 Q50 51 42 46 Z" fill={OSSO} stroke="#8d8471" strokeWidth="1" />
        <path d="M43 36 l5 2 -5 2 z M57 36 l-5 2 5 2 z" fill="#1a120c" />
        <path d="M46 44 L54 44" stroke="#8a2a1a" strokeWidth="1.4" />
        {/* colar de dentes */}
        <path d="M38 55 Q50 63 62 55" stroke="#3b2414" strokeWidth="1.2" fill="none" />
        {[41, 45.5, 50, 54.5, 59].map((x) => <path key={x} d={`M${x} ${57 + (x === 50 ? 2 : 0.5)} l1.2 4 l1.2 -4 z`} fill={OSSO} />)}
        {/* cajado com caveirinha */}
        <line x1="74" y1="32" x2="74" y2="102" stroke={MADEIRA} strokeWidth="3.4" strokeLinecap="round" />
        <circle cx="74" cy="27" r="5.5" fill={OSSO} stroke="#8d8471" strokeWidth=".8" />
        <circle cx="72" cy="26.5" r="1.3" fill="#1a120c" /><circle cx="76" cy="26.5" r="1.3" fill="#1a120c" />
      </g>;

    case "fera":
      return <g>
        {/* orelhas e focinho de lobo */}
        <path d="M39 31 L37 16 L47 27 Z M61 31 L63 16 L53 27 Z" fill={cor} stroke={escuro} strokeWidth="1.3" />
        <ellipse cx="50" cy="44" rx="7" ry="5" fill={claro} stroke={escuro} strokeWidth="1" />
        <ellipse cx="50" cy="41.5" rx="2.4" ry="1.6" fill="#1a120c" />
        <g fill="#ffd34d"><circle cx="44.5" cy="35.5" r="1.8" /><circle cx="55.5" cy="35.5" r="1.8" /></g>
        {/* garras */}
        {[26, 74].map((x) => (
          <g key={x}>{[-4, 0, 4].map((d) => <path key={d} d={`M${x + d} 78 q1 7 -1 11`} stroke={OSSO} strokeWidth="1.8" fill="none" strokeLinecap="round" />)}</g>
        ))}
      </g>;

    case "morto-vivo":
      return <g>
        {/* caveira */}
        <g fill="#1a120c"><circle cx="45" cy="38" r="3.4" /><circle cx="55" cy="38" r="3.4" /></g>
        <circle cx="45" cy="38" r="1" fill="#9be7ff" /><circle cx="55" cy="38" r="1" fill="#9be7ff" />
        <path d="M50 41.5 L48.3 45 L51.7 45 Z" fill="#1a120c" />
        <path d="M44 48 L56 48 M46 46.5 L46 49.5 M50 46.5 L50 49.5 M54 46.5 L54 49.5" stroke="#1a120c" strokeWidth=".9" />
        {/* espada enferrujada */}
        <path d="M71 40 L75 40 L74.5 78 L72 80 L71.5 78 Z" fill="#9a7b5a" stroke="#4a3220" strokeWidth=".9" />
        <rect x="67" y="78" width="12" height="3" fill="#5a4a3a" />
        <rect x="71.6" y="81" width="2.8" height="7" fill="#3b2414" />
      </g>;

    case "chefe":
      return <g>
        {olhos("#ff6b4a")}
        {/* coroa */}
        <path d="M37 30 L39 18 L44 25 L50 14 L56 25 L61 18 L63 30 Z" fill={OURO} stroke="#7a5a10" strokeWidth="1.2" />
        <circle cx="50" cy="25" r="1.8" fill="#c0392b" />
        {/* espadão */}
        <path d="M71 22 L74 15 L77 22 L77 76 L71 76 Z" fill={aco} stroke={ACO_ESCURO} strokeWidth="1" />
        <rect x="64" y="76" width="18" height="4" rx="1" fill={OURO} stroke="#7a5a10" strokeWidth=".8" />
        <rect x="72.4" y="80" width="3.2" height="10" fill="#2a1a10" />
        {/* ombreiras */}
        <path d="M31 58 Q34 49 43 51 L41 60 Z M69 58 Q66 49 57 51 L59 60 Z" fill={aco} stroke={ACO_ESCURO} strokeWidth="1" />
      </g>;

    default:
      return olhos();
  }
}

/** Miniatura sozinha num <svg> (para listas, ficha e iniciativa). */
export function MiniaturaSvg({ classe, cor, tamanho, id, ativo, caido, vida, imagem }: {
  classe: string; cor: string; tamanho: number; id: string; ativo?: boolean; caido?: boolean; vida?: number; imagem?: string | null;
}) {
  return (
    <svg width={tamanho} height={tamanho * 1.2} viewBox="0 0 100 120" className="miniatura-svg" aria-hidden="true">
      <Miniatura classe={classe} cor={cor} id={id} ativo={ativo} caido={caido} vida={vida} imagem={imagem} />
    </svg>
  );
}

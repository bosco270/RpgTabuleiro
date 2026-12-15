// =============================================================
//  O que voa até o alvo, em pixels da tela (o tabuleiro e a prévia
//  do construtor usam o mesmo desenho). Cada forma tem o seu jeito:
//  bola/flecha/raio/dardo andam de quem usa até o alvo; meteoro cai
//  do céu em cima do alvo; feixe é uma linha que acende e apaga;
//  onda é um anel que sai de quem usa e se espalha.
// =============================================================
import { estiloDaCor, formaDoProjetil } from "../jogo/visual";

type Ponto = { X: number; Y: number };

export function Projetil({ de, para, elemento, forma, cor, ms, tam, atraso = 0 }: {
  de: Ponto; para: Ponto; elemento: string; forma?: string | null; cor?: string | null; ms: number; tam: number;
  /** Prévia: espera antes de sair (no tabuleiro cada projétil já entra na hora certa). */
  atraso?: number;
}) {
  const f = formaDoProjetil(elemento, forma);
  const base = { ...estiloDaCor(cor), ["--tam" as string]: `${tam}px`, animationDuration: `${ms}ms`, animationDelay: `${atraso}ms` };
  const dx = para.X - de.X, dy = para.Y - de.Y;
  if (f === "feixe") {
    const len = Math.hypot(dx, dy);
    return <div className={`feixe elem-${elemento}`} style={{ ...base, left: de.X, top: de.Y, width: len, transform: `rotate(${Math.atan2(dy, dx)}rad)` }} />;
  }
  if (f === "onda") {
    const raio = Math.max(tam, Math.hypot(dx, dy));
    return <div className={`onda-saida elem-${elemento}`} style={{ ...base, left: de.X, top: de.Y, width: raio * 2, height: raio * 2 }} />;
  }
  // meteoro: sai bem do alto, um pouco de lado, e cai no alvo
  const ini = f === "meteoro" ? { X: para.X - tam * 0.7, Y: para.Y - tam * 4 } : de;
  const px = para.X - ini.X, py = para.Y - ini.Y;
  return (
    <div className={`projetil elem-${elemento} forma-${f}`}
      style={{ ...base, left: ini.X, top: ini.Y, ["--px" as string]: `${px}px`, ["--py" as string]: `${py}px`, ["--ang" as string]: `${Math.atan2(py, px)}rad` }}>
      <span />
    </div>
  );
}

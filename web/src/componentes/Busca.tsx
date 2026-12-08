// =============================================================
//  Busca das listas do Preparar (personagens, skills, itens,
//  consumíveis, bestiário, arquétipos). Filtra enquanto digita,
//  sem ligar para acento nem maiúscula, e procura em vários
//  campos: "fogo" acha a Bola de Fogo e o Raio de Fogo, "truque"
//  acha os truques, "veneno" acha o que envenena.
// =============================================================

/** Minúsculas e sem acento: "Mísseis" vira "misseis". */
export const normalizar = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Todas as palavras da busca aparecem em algum dos campos? Busca vazia passa tudo. */
export function casaBusca(busca: string, ...campos: (string | number | null | undefined | false)[]) {
  const palavras = normalizar(busca).split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return true;
  const texto = normalizar(campos.filter((c) => c !== null && c !== undefined && c !== false).join(" "));
  return palavras.every((p) => texto.includes(p));
}

/** A caixa de busca, com o "x" para limpar e quantos sobraram. */
export function CampoBusca({ valor, aoMudar, placeholder, total, achados }: {
  valor: string; aoMudar: (v: string) => void; placeholder: string; total: number; achados: number;
}) {
  return (
    <div className="campo-busca" role="search">
      <span aria-hidden>🔍</span>
      <input type="search" value={valor} onChange={(e) => aoMudar(e.target.value)} placeholder={placeholder} aria-label={placeholder}
        onKeyDown={(e) => { if (e.key === "Escape" && valor) { e.stopPropagation(); aoMudar(""); } }} />
      {valor && <span className="sutil campo-busca-conta" aria-live="polite">{achados} de {total}</span>}
      {valor && <button type="button" className="link" onClick={() => aoMudar("")} aria-label="Limpar a busca">✕</button>}
    </div>
  );
}

/** Mensagem quando a busca não acha nada. */
export const NadaAchado = ({ busca }: { busca: string }) => <p className="sutil nada-achado">Nada com "{busca}". Tente outra palavra.</p>;

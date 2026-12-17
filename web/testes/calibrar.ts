// Mostra como a ajuda de equilíbrio vê as skills de exemplo (para calibrar). Rode: npm run calibrar
import { analisar, NOME_VEREDITO } from "../src/jogo/equilibrio";
import dados from "./skills-padrao.json";
import { MONSTRO } from "./equilibrio.test";
for (const s of dados.skills as any[]) {
  const para = MONSTRO.has(s.nome) ? "monstro" : "heroi";
  const a = analisar(s, 1, para, dados.modelos);
  console.log(`${s.nome.padEnd(22)} ${para.padEnd(7)} ${a.valor.toFixed(1).padStart(5)} / ${a.referencia.toFixed(1).padStart(5)} = ${a.razao.toFixed(2)} ${NOME_VEREDITO[a.veredito].padEnd(12)} ${a.partes.map((p) => `${p.rotulo}: ${p.valor.toFixed(1)}`).join(" | ")}`);
}

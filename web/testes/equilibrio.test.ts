// Testes da ajuda de equilíbrio (contas puras, sem tela). Rode: npm run teste
import type { Skill } from "../src/tipos";
import { analisar, casasDaArea, referencia } from "../src/jogo/equilibrio";
import { alertas, sugestoes } from "../src/jogo/equilibrioDicas";
import dados from "./skills-padrao.json";

/** Skills de exemplo que são de monstro (a régua de vilão é mais alta). */
export const MONSTRO = new Set(["Fuga Ágil", "Pedrada Atordoante", "Cuspe do Pântano", "Nuvem Venenosa", "Investida Brutal", "Fúria Orc",
  "Mordida que Derruba", "Uivo Aterrorizante", "Teia", "Picada Venenosa", "Badalada Fúnebre"]);
/** Fracas de propósito ou por diferença com o 5e (conferidas uma a uma; veja PLANO.md). */
const FRACAS_CONHECIDAS = new Set(["Toque Vampírico", "Causar Medo", "Velocidade", "Cuspe do Pântano", "Fúria Orc", "Uivo Aterrorizante",
  // Cegueira fica na beira (0,54): com resistência e 3 turnos; 4 turnos já ganharia o aviso de "muito tempo"
  "Cegueira"]);

let ok = 0, falhas = 0;
function teste(nome: string, corpo: () => void) {
  try { corpo(); ok++; console.log(`  ✔ ${nome}`); } catch (e) { falhas++; console.log(`  ✘ ${nome}\n      ${(e as Error).message}`); }
}
function verdade(c: boolean, msg: string) { if (!c) throw new Error(msg); }

const base: Skill = {
  id: 999, nome: "Teste", historia: "", categoria: "Dano", formato: "Alvo", alcance: 6, tamanhoArea: 0, quantidade: 1, faces: 10,
  atributo: "Int", afeta: "Inimigos", duracaoBuff: 2, som: "", condicao: "", superficie: "", sistema: "dnd", uso: "acao",
  nivelMagia: 0, teste: "ataque", resistencia: "Des", metadeSePassar: true,
} as Skill;
const sk = (m: Partial<Skill>): Skill => ({ ...base, ...m });
const padrao = dados.skills as unknown as Skill[];
const modelos = dados.modelos;

console.log("\nAjuda de equilíbrio");
teste("as skills de exemplo (que vêm do 5e) saem na medida, fora as fracas conhecidas", () => {
  const erradas = padrao.map((s) => ({ s, a: analisar(s, 1, MONSTRO.has(s.nome) ? "monstro" : "heroi", modelos) }))
    .filter(({ s, a }) => FRACAS_CONHECIDAS.has(s.nome) ? a.veredito !== "fraco" : a.veredito !== "ok");
  verdade(erradas.length === 0, erradas.map(({ s, a }) => `${s.nome}: ${a.veredito} (${a.razao.toFixed(2)})`).join("; "));
});
teste("Raio de Fogo (1d10, truque) é a régua: vale o mesmo que a referência", () => {
  const a = analisar(sk({}), 1);
  verdade(Math.abs(a.razao - 1) < 0.01, `razão ${a.razao}`);
});
teste("mais dados, área maior e vantagem valem mais; concentração num buff vale menos", () => {
  verdade(analisar(sk({ quantidade: 2 }), 1).valor > analisar(sk({}), 1).valor, "dados");
  const area = (r: number) => analisar(sk({ formato: "Raio", tamanhoArea: r, teste: "resistencia", nivelMagia: 3, quantidade: 8, faces: 6 }), 5).valor;
  verdade(area(3) > area(2) && area(2) > area(1), "área");
  verdade(analisar(sk({ rolagem: "vantagem" }), 1).valor > analisar(sk({}), 1).valor, "vantagem");
  const bencao = sk({ categoria: "Buff", quantidade: 0, faces: 1, condicao: "abencoado", afeta: "Aliados", formato: "Raio", tamanhoArea: 1, nivelMagia: 1, duracaoBuff: 3 });
  verdade(analisar({ ...bencao, concentracao: true }, 1).valor < analisar(bencao, 1).valor, "concentração");
});
teste("a régua cresce com o limite: ação bônus vale menos; truque dobra no nível 5; monstro pode mais", () => {
  verdade(referencia(sk({ uso: "bonus" }), 1, "heroi") < referencia(sk({}), 1, "heroi"), "bônus");
  verdade(Math.abs(referencia(sk({}), 5, "heroi") / referencia(sk({}), 1, "heroi") - 2) < 0.01, "truque no 5");
  verdade(referencia(sk({ nivelMagia: 3 }), 5, "heroi") > referencia(sk({ nivelMagia: 1 }), 5, "heroi"), "nível");
  verdade(referencia(sk({}), 1, "monstro") > referencia(sk({}), 1, "heroi"), "monstro");
});
teste("conta as casas da área como o tabuleiro", () => {
  verdade(casasDaArea(sk({ formato: "Raio", tamanhoArea: 1 })) === 9, `raio 1: ${casasDaArea(sk({ formato: "Raio", tamanhoArea: 1 }))}`);
  verdade(casasDaArea(sk({ formato: "Alvo" })) === 1, "alvo");
  verdade(casasDaArea(sk({ formato: "Linha", alcance: 8 })) === 8, "linha");
});
teste("Bola de Fogo de 16d6 é forte demais, e as sugestões testadas trazem para a medida", () => {
  const bola = padrao.find((s) => s.nome === "Bola de Fogo")!;
  const forte = { ...bola, quantidade: 16 };
  verdade(analisar(forte, 5).veredito === "muito forte", analisar(forte, 5).veredito);
  const sg = sugestoes(forte, 5);
  verdade(sg.length > 0, "sem sugestão");
  for (const s of sg) verdade(analisar({ ...forte, ...s.mudar }, 5).veredito === "ok", `"${s.texto}" não deixou na medida`);
  verdade(sg[0].mudar.quantidade != null, `a primeira devia mexer nos dados: ${sg[0].texto}`);
});
teste("skill fraca ganha sugestão para subir; na medida não ganha nenhuma", () => {
  const fraca = sk({ nivelMagia: 3, quantidade: 1, faces: 4 });
  const sg = sugestoes(fraca, 5);
  verdade(sg.length > 0 && sg.every((s) => analisar({ ...fraca, ...s.mudar }, 5).razao > analisar(fraca, 5).razao), "não subiu");
  verdade(sugestoes(sk({}), 1).length === 0, "sugeriu mudar o que já está bom");
});
teste("alertas: os combos que quebram e os enganos de \"Atinge\"", () => {
  const tem = (s: Skill, trecho: string) => alertas(s, 1).some((d) => d.texto.includes(trecho));
  verdade(tem(sk({ categoria: "Cura", afeta: "Aliados" }), "Cura à vontade"), "cura truque");
  verdade(tem(sk({ categoria: "Cura", afeta: "Aliados", modoCura: "reviver" }), "Reviver à vontade"), "reviver truque");
  verdade(tem(sk({ categoria: "Buff", quantidade: 2, afeta: "Proprio", nivelMagia: 0 }), "Buff como truque"), "buff truque");
  verdade(tem(sk({ formato: "Raio", tamanhoArea: 2, condicao: "atordoado", teste: "resistencia", nivelMagia: 2 }), "perder a vez em área"), "atordoar em área");
  verdade(tem(sk({ condicao: "atordoado", teste: "nenhum", nivelMagia: 1 }), "sem chance de escapar"), "atordoar sem teste");
  verdade(tem(sk({ afeta: "Aliados" }), "só pega aliados"), "dano em aliado");
  verdade(tem(sk({ categoria: "Buff", quantidade: 0, condicao: "", nivelMagia: 1 }), "não faz nada"), "buff vazio");
  verdade(tem(sk({ rouboVida: 100, nivelMagia: 2 }), "todo o dano"), "roubo 100%");
  verdade(tem(sk({ nivelMagia: 5 }), "ainda não tem espaço de 5º"), "nível acima do grupo");
  verdade(tem(sk({ alcance: 20 }), "Alcance 20"), "alcance");
  verdade(tem(sk({ uso: "bonus", somaModificador: true }), "ataque a mais em todo turno"), "golpe bônus truque");
  verdade(!alertas(padrao.find((s) => s.nome === "Mísseis Mágicos")!, 1).some((d) => d.nivel === "alto"), "Mísseis Mágicos não devia ter alerta");
});
teste("nenhuma skill de exemplo de herói tem alerta sério (nível 1 a 9: o grupo tem os espaços)", () => {
  const com = padrao.filter((s) => !MONSTRO.has(s.nome)).flatMap((s) => alertas(s, 9, "heroi", modelos).filter((d) => d.nivel === "alto").map((d) => `${s.nome}: ${d.texto}`));
  verdade(com.length === 0, com.join(" | "));
});

console.log(`\n${ok} passaram, ${falhas} falharam.\n`);
if (falhas) process.exit(1);

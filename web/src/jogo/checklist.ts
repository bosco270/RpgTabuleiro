// =============================================================
//  Checklist de preparação: o que falta (ou vale olhar) antes de
//  jogar. Só lê a mesa que o mestre já recebe; não muda nada.
//  "falta" = algo que vai travar a sessão; "dica" = pode jogar,
//  mas talvez você queira arrumar.
// =============================================================
import type { Mesa } from "../tipos";

/** Para onde o botão "Ir" leva (as abas do painel do mestre). */
export type Destino = "personagens" | "skills" | "encontros" | "mapa" | "aovivo" | "mesa" | "bau";
export type ItemChecklist = { chave: string; nivel: "falta" | "dica"; texto: string; onde?: Destino };

const lista = (nomes: string[], max = 3) =>
  nomes.length <= max ? nomes.join(", ").replace(/, ([^,]*)$/, " e $1") : `${nomes.slice(0, max).join(", ")} e mais ${nomes.length - max}`;

export function checklist(mesa: Mesa): ItemChecklist[] {
  const r: ItemChecklist[] = [];
  const herois = mesa.personagens.filter((p) => !p.npc && !p.invocadoPor);

  // ---- heróis
  if (herois.length === 0) r.push({ chave: "sem-herois", nivel: "falta", texto: "Nenhum herói na mesa ainda.", onde: "personagens" });
  const semSkill = herois.filter((p) => p.skillIds.length === 0).map((p) => p.nome);
  if (semSkill.length) r.push({ chave: "sem-skill", nivel: "dica", texto: `Sem nenhuma skill: ${lista(semSkill)}.`, onde: "personagens" });
  if (mesa.jogadores.length > 0) {
    const semJogador = herois.filter((p) => p.jogadorId === null).map((p) => p.nome);
    if (semJogador.length) r.push({ chave: "sem-jogador", nivel: "dica", texto: `Herói sem jogador: ${lista(semJogador)}.`, onde: "personagens" });
  }
  const caidos = herois.filter((p) => p.vidaAtual <= 0).map((p) => p.nome);
  if (caidos.length && !mesa.combate?.ativo) r.push({ chave: "caidos", nivel: "dica", texto: `Ainda caído desde a última luta: ${lista(caidos)}.`, onde: "personagens" });

  // ---- o que os jogadores mandaram
  const propostas = mesa.skills.filter((s) => s.proposta).length;
  if (propostas) r.push({ chave: "propostas", nivel: "falta", texto: `${propostas} proposta${propostas > 1 ? "s" : ""} de skill esperando você aprovar.`, onde: "skills" });

  // ---- lutas
  const encontros = mesa.encontros ?? [];
  if (encontros.length === 0) r.push({ chave: "sem-encontro", nivel: "dica", texto: "Nenhum encontro pronto para carregar de uma vez.", onde: "encontros" });
  const vazios = encontros.filter((e) => e.inimigos === 0).map((e) => e.nome);
  if (vazios.length) r.push({ chave: "encontro-vazio", nivel: "falta", texto: `Encontro sem inimigos: ${lista(vazios)}.`, onde: "encontros" });
  const semSaque = encontros.filter((e) => e.inimigos > 0 && e.temSaque === false).map((e) => e.nome);
  if (semSaque.length) r.push({ chave: "sem-saque", nivel: "dica", texto: `Encontro que não deixa saque (nem ouro nem item): ${lista(semSaque)}.`, onde: "encontros" });

  // ---- onde o grupo está
  if (!mesa.mapa.imagemFundo && !mesa.ambiente) r.push({ chave: "sem-fundo", nivel: "dica", texto: "O tabuleiro está sem fundo e sem cenário.", onde: "mapa" });
  const lugar = mesa.jornada.caminho[mesa.jornada.caminho.length - 1];
  if (lugar && !mesa.jornada.tabuleiro)
    r.push({ chave: "lugar-sem-tabuleiro", nivel: "dica", texto: `O grupo está em "${lugar.nome}", que não tem tabuleiro preparado.`, onde: "mapa" });

  // ---- baú e itens
  const bau = mesa.bau ?? [];
  if (bau.length === 0) r.push({ chave: "bau-vazio", nivel: "dica", texto: "O baú está vazio: nenhuma cena ou item raro preparado.", onde: "bau" });
  const largados = mesa.revelacoes.filter((v) => v.itemId && v.aberta && !v.itemCom).map((v) => v.titulo);
  if (largados.length) r.push({ chave: "item-largado", nivel: "dica", texto: `Item revelado que ninguém pegou: ${lista(largados)}.`, onde: "bau" });

  // ---- caderno e agenda
  const fixadas = (mesa.topicos ?? []).some((t) => t.notas.some((n) => n.fixada));
  if (!fixadas) r.push({ chave: "sem-fixadas", nivel: "dica", texto: "Nenhuma nota fixada: fixe (📌) o roteiro da sessão para ele aparecer aqui.", onde: "mesa" });
  if (!mesa.agenda.quando) r.push({ chave: "sem-data", nivel: "dica", texto: "A próxima sessão está sem data marcada (aba Mesa, do lado direito)." });
  else if (new Date(mesa.agenda.quando).getTime() < Date.now() - 6 * 3600_000)
    r.push({ chave: "data-velha", nivel: "dica", texto: "A data marcada para a sessão já passou: marque a próxima." });

  // o que trava vem primeiro
  return r.sort((a, b) => (a.nivel === b.nivel ? 0 : a.nivel === "falta" ? -1 : 1));
}

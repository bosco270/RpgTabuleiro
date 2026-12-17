import type { Mesa, Papel, Personagem } from "../../tipos";
import { motivoMagiaDnd, skillsDoSistema } from "../../jogo/dnd";
import type { Comando } from "../PaletaComandos";
import { SECOES, type Aba, type ModoMesa } from "../PainelMestre";
import type { Modo } from "../Tabuleiro";
import { abrirResumo } from "../ResumoCombate";
import type { Preferencias } from "./usePreferencias";
import type { Vista } from "./useVistaGiro";

export type Cena = "tabuleiro" | "jornada" | "loja";
export type AbaLateral = "cronica" | "diario" | "wiki" | "mesa";

/** O que a paleta precisa para montar os comandos de quem está olhando. */
export type ContextoComandos = {
  mesa: Mesa; papel: Papel; ator: Personagem | null; podeAgir: boolean; preparando: boolean; vista: Vista; pref: Preferencias;
  acao: (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;
  controla: (p: Personagem) => boolean;
  setModo: (m: Modo) => void; setBauAberto: (v: boolean) => void; usarModoMesa: (m: ModoMesa, aba?: Aba) => void;
  copiarConvite: () => void; trocarConvite: () => void; setMochilaDe: (id: number) => void; setCena: (c: Cena) => void;
  setSelecionadoId: (id: number) => void; abrirGuia: () => void; trocarCena: (c: Cena) => void; setAbaLateral: (a: AbaLateral) => void;
  setJanelaEntrar: (v: boolean) => void; trocarVista: () => void;
};

/** Tudo o que dá para fazer pela paleta (Ctrl+K), conforme quem está olhando. */
export function montarComandos(o: ContextoComandos): Comando[] {
  const { mesa, papel, ator } = o;
  const c: Comando[] = [];
  const mestre = papel === "mestre";
  const combate = mesa.combate?.ativo;
  // sua vez
  if (o.podeAgir && ator) {
    const est = mesa.combate?.estados[String(ator.id)];
    c.push({ id: "mover", grupo: `Vez de ${ator.nome}`, nome: "Mover", atalho: "M", rodar: () => o.setModo({ tipo: "mover" }) });
    c.push({ id: "atacar", grupo: `Vez de ${ator.nome}`, nome: "Atacar", atalho: "A", rodar: () => o.setModo({ tipo: "atacar" }) });
    const validas = skillsDoSistema(mesa);
    ator.skillIds.map((id) => validas.find((s) => s.id === id)).forEach((s, i) => {
      if (!s) return;
      c.push({ id: `skill-${s.id}`, grupo: `Vez de ${ator.nome}`, nome: `Usar ${s.nome}`, atalho: i < 9 ? String(i + 1) : undefined, busca: "skill magia",
        indisponivel: motivoMagiaDnd(mesa, ator, s) ?? undefined,
        rodar: () => o.setModo({ tipo: "skill", skill: s }) });
    });
    c.push({ id: "disparada", grupo: `Vez de ${ator.nome}`, nome: "Disparada (gasta a ação, anda de novo)", atalho: "D", busca: "correr mover",
      indisponivel: est?.acaoUsada ? "ação já usada" : undefined, rodar: () => o.acao("POST", "/combate/disparada", { personagemId: ator.id }) });
    c.push({ id: "passar", grupo: `Vez de ${ator.nome}`, nome: "Passar o turno", atalho: "P", busca: "encerrar fim", rodar: () => o.acao("POST", "/combate/passar", { personagemId: ator.id }) });
  }
  // mestre
  if (mestre) {
    c.push({ id: "bau", grupo: "Mestre", nome: "Abrir o baú", busca: "evento cena segredo revelar play", rodar: () => o.setBauAberto(true) });
    c.push({ id: "modo-preparar", grupo: "Mestre", nome: "Ir para Preparar", busca: "montar criar editar", rodar: () => o.usarModoMesa("preparar") });
    c.push({ id: "modo-jogar", grupo: "Mestre", nome: "Ir para Jogar", busca: "sessao", rodar: () => o.usarModoMesa("jogar") });
    if (!combate) c.push({ id: "iniciar", grupo: "Mestre", nome: "Iniciar combate", busca: "luta iniciativa", rodar: () => { o.usarModoMesa("jogar"); o.acao("POST", "/combate/iniciar"); } });
    else c.push({ id: "encerrar", grupo: "Mestre", nome: "Encerrar combate", busca: "fim luta", rodar: () => o.acao("POST", "/combate/encerrar", undefined, "Combate encerrado") });
    if (mesa.desfazer?.quantos) c.push({ id: "desfazer", grupo: "Mestre", nome: `Desfazer: ${mesa.desfazer.ultima}`, atalho: "Ctrl+Z", rodar: () => o.acao("POST", "/desfazer") });
    if (!combate) {
      c.push({ id: "descanso-curto", grupo: "Mestre", nome: "Descanso curto (dados de vida e usos de descanso curto)", busca: "descansar curar recuperar", rodar: () => o.acao("POST", "/descanso-curto", undefined, "Descanso curto") });
      c.push({ id: "descansar", grupo: "Mestre", nome: "Descanso longo (todo mundo vivo, inimigos também: vida, espaços de magia e usos de volta)", busca: "descansar curar recuperar", rodar: () => o.acao("POST", "/descansar", undefined, "Descanso longo") });
    }
    if (mesa.resumo) c.push({ id: "resumo", grupo: "Mestre", nome: "Ver resumo do último combate", rodar: abrirResumo });
    c.push({ id: "convite", grupo: "Mestre", nome: "Copiar convite", busca: "link chamar amigos", rodar: o.copiarConvite });
    c.push({ id: "convite-novo", grupo: "Mestre", nome: "Trocar o link de convite", busca: "link novo invalidar", rodar: o.trocarConvite });
    for (const [m, rotulo] of [["preparar", "Preparar"], ["jogar", "Jogar"]] as const)
      for (const [id, icone, nome, dica] of SECOES[m])
        c.push({ id: `sec-${m}-${id}`, grupo: rotulo, nome: `${icone} ${nome}`, busca: `${dica} novo nova criar editar`, rodar: () => o.usarModoMesa(m, id) });
  }
  // personagens
  for (const p of mesa.personagens) {
    if (!mestre && p.npc) continue;
    if (o.controla(p) || !p.npc)
      c.push({ id: `ficha-${p.id}`, grupo: "Personagens", nome: `Ficha de ${p.nome}`, busca: "mochila atributos inventario", rodar: () => o.setMochilaDe(p.id) });
    if (p.x !== null && (mestre || o.controla(p)))
      c.push({ id: `sel-${p.id}`, grupo: "Personagens", nome: `Selecionar ${p.nome}`, busca: "achar mostrar", rodar: () => { o.setCena("tabuleiro"); o.setSelecionadoId(p.id); } });
  }
  // mesa e tela
  c.push({ id: "guia", grupo: "Mesa", nome: "Abrir o guia", busca: "ajuda como jogar tutorial manual", rodar: () => o.abrirGuia() });
  c.push({ id: "cena-tab", grupo: "Mesa", nome: "Ver o tabuleiro", rodar: () => o.trocarCena("tabuleiro") });
  c.push({ id: "cena-jor", grupo: "Mesa", nome: "Ver a jornada", busca: "mapa mundo carroca", rodar: () => o.trocarCena("jornada") });
  for (const [id, nome] of [["cronica", "Crônica"], ["diario", "Diário"], ["wiki", "Wiki"], ["mesa", "Mesa (votação, agenda)"]] as const)
    c.push({ id: `lat-${id}`, grupo: "Mesa", nome: `Abrir ${nome}`, busca: "log", rodar: () => { if (o.preparando) o.usarModoMesa("jogar"); o.setAbaLateral(id); } });
  c.push({ id: "eu", grupo: "Mesa", nome: "Meus dados (nome, cor, dados)", rodar: () => o.setJanelaEntrar(true) });
  c.push({ id: "vista", grupo: "Tela", nome: o.vista === "cima" ? "Vista normal (inclinada)" : "Vista precisão (de cima)", atalho: "V", rodar: o.trocarVista });
  c.push({ id: "tema", grupo: "Tela", nome: o.pref.tema === "noite" ? "Tema Pergaminho" : "Tema Noite", busca: "cor escuro claro", rodar: o.pref.trocarTema });
  c.push({ id: "som", grupo: "Tela", nome: o.pref.somLigado ? "Desligar o som" : "Ligar o som", busca: "audio volume mudo", rodar: () => o.pref.ligarSom(!o.pref.somLigado) });
  c.push({ id: "dados", grupo: "Tela", nome: o.pref.animar ? "Dados sem animação" : "Dados animados", rodar: o.pref.alternarAnimar });
  return c;
}

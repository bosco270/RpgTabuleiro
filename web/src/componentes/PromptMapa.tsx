import { useEffect, useState } from "react";
import type { Mesa } from "../tipos";
import { promptJornada, promptTabuleiro } from "../jogo/promptsMapa";
import { promptBonequinho, promptItem, promptPoses } from "../jogo/imagem";
import { NOME_RARIDADE } from "../jogo/itens";
import { CLASSES } from "./Token";
import { descreverPersonagem } from "../jogo/aparencia";
import { FichaAparencia } from "./FichaAparencia";
import { AvisoArteLivre } from "./AvisoArteLivre";

/**
 * Texto pronto para gerar a imagem de um mapa numa IA. O mestre descreve o cenário,
 * copia o texto e depois envia a imagem pela ferramenta (Jornada ou fundo do tabuleiro).
 */
export function PromptMapa({ gerar, exemplo, rotulo = "Como é o lugar" }: { gerar: (cena: string) => string; exemplo: string; rotulo?: string }) {
  const [cena, setCena] = useState("");
  const [copiado, setCopiado] = useState(false);
  const texto = gerar(cena);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 1800); }
    catch { window.prompt("Copie o texto:", texto); }
  };
  return (
    <div className="prompt-mapa-corpo">
      <label>{rotulo}
        <textarea rows={2} value={cena} onChange={(e) => setCena(e.target.value)} placeholder={exemplo} maxLength={600} />
      </label>
      <textarea readOnly rows={9} value={texto} aria-label="Texto para a IA" onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="botao" onClick={copiar}>{copiado ? "Copiado!" : "Copiar texto"}</button>
    </div>
  );
}

/** O que abrir na janela de prompts (vem dos Ajustes ou de um atalho em outra tela). */
export interface AbrirPrompts {
  aba?: "personagem" | "item" | "jornada" | "tabuleiro";
  personagemId?: number;
  poses?: boolean;
  /** "equipamento:12" ou "consumivel:5". */
  item?: string;
}

/** Texto pronto com botão de copiar (para os prompts que não têm campo para descrever). */
function TextoPronto({ texto, linhas = 9 }: { texto: string; linhas?: number }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(texto); setCopiado(true); setTimeout(() => setCopiado(false), 1800); }
    catch { window.prompt("Copie o texto:", texto); }
  };
  return (
    <div className="prompt-mapa-corpo">
      <textarea readOnly rows={linhas} value={texto} aria-label="Texto para a IA" onFocus={(e) => e.currentTarget.select()} />
      <button type="button" className="botao" onClick={copiar}>{copiado ? "Copiado!" : "Copiar texto"}</button>
    </div>
  );
}

/**
 * Todos os textos para gerar imagens numa IA, num lugar só (⚙ Ajustes → ✨ Prompts para IA):
 * bonequinho do personagem, imagem de item, mapa da jornada e fundo do tabuleiro.
 */
export function JanelaPrompts({ mesa, papel, meusIds, inicial, aoCopiarConvite, chamar, aoFechar }: {
  mesa: Mesa; papel: string; meusIds: number[]; inicial: AbrirPrompts;
  /** Para salvar a aparência no personagem. */
  chamar: (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;
  /** Mestre: copia o convite da mesa junto com o prompt do bonequinho. */
  aoCopiarConvite?: () => void;
  aoFechar: () => void;
}) {
  const mestre = papel === "mestre";
  const j = mesa.jornada;
  const dentro = (j.caminho ?? []).length > 0;
  const herois = mesa.personagens.filter((p) => !p.npc && !p.invocadoPor && (mestre || meusIds.includes(p.id)));
  const [aba, setAba] = useState<NonNullable<AbrirPrompts["aba"]>>(inicial.aba ?? "personagem");
  const [heroiId, setHeroiId] = useState<number | "">(inicial.personagemId ?? herois[0]?.id ?? "");
  const [poses, setPoses] = useState(!!inicial.poses);
  const itens = [
    ...mesa.equipamentos.map((e) => ({ chave: `equipamento:${e.id}`, nome: e.nome, tipo: e.tipo === "Amuleto" ? "item mágico" : e.tipo.toLowerCase(), raridade: NOME_RARIDADE[e.raridade ?? "comum"], descricao: e.descricao })),
    ...mesa.consumiveis.map((c) => ({ chave: `consumivel:${c.id}`, nome: c.nome, tipo: c.efeito === "Livro" ? "livro" : c.efeito === "Pergaminho" ? "pergaminho" : "poção ou consumível", raridade: "", descricao: c.descricao })),
  ];
  const [item, setItem] = useState(inicial.item ?? "");
  const p = herois.find((h) => h.id === heroiId);
  // a aparência é editada aqui e só vai para o personagem ao salvar (o texto já usa o que está na tela)
  const [aparencia, setAparencia] = useState<Record<string, string>>(p?.aparencia ?? {});
  useEffect(() => setAparencia(p?.aparencia ?? {}), [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const salva = JSON.stringify(p?.aparencia ?? {}) === JSON.stringify(aparencia);
  const descricao = p ? descreverPersonagem({ ...p, aparencia }, mesa, CLASSES.find((c) => c.id === p.classe)?.nome ?? "") : undefined;
  const it = itens.find((x) => x.chave === item);

  const abas: [NonNullable<AbrirPrompts["aba"]>, string][] = [["personagem", "Personagem"]];
  if (mestre) abas.push(["item", "Item"], ["jornada", "Mapa da jornada"], ["tabuleiro", "Fundo do tabuleiro"]);

  return (
    <div className="modal-fundo modal-por-cima" role="dialog" aria-modal="true" aria-labelledby="prompts-titulo" onClick={aoFechar}
      onKeyDown={(e) => { if (e.key === "Escape") aoFechar(); }}>
      <div className="modal modal-largo" onClick={(e) => e.stopPropagation()}>
        <h2 id="prompts-titulo">✨ Prompts para IA</h2>
        <p className="sutil">Copie o texto e cole numa IA de imagem (ChatGPT, Gemini, Copilot...). Depois envie a imagem no lugar indicado.</p>
        <AvisoArteLivre />
        <div className="seletor-tipo-img" role="tablist" aria-label="Para que imagem">
          {abas.map(([id, nome]) => (
            <button key={id} type="button" role="tab" aria-selected={aba === id} className={aba === id ? "ativo" : ""} onClick={() => setAba(id)}>{nome}</button>
          ))}
        </div>

        {aba === "personagem" && (
          <>
            <div className="linha form">
              <label>Personagem
                <select value={heroiId} onChange={(e) => setHeroiId(e.target.value ? Number(e.target.value) : "")}>
                  <option value="">Em branco (para descrever)</option>
                  {herois.map((h) => <option key={h.id} value={h.id}>{h.nome}</option>)}
                </select>
              </label>
              <label className="check"><input type="checkbox" checked={poses} onChange={(e) => setPoses(e.target.checked)} /> Com poses (golpe, magia e caído)</label>
            </div>
            {p && (
              <details className="aparencia-prompt" open>
                <summary>Aparência de {p.nome} {!salva && <span className="sutil">· não salva</span>}</summary>
                <p className="sutil">Quanto mais detalhe, mais a IA acerta. A arma e o escudo vêm do que {p.nome} tem equipado; a roupa, da armadura (se você não escrever outra).</p>
                <FichaAparencia valor={aparencia} aoMudar={setAparencia} prefixo={`ap-prompt-${p.id}`} />
                {!salva && <div className="linha"><button type="button" className="botao principal"
                  onClick={() => chamar("PUT", `/personagens/${p.id}/aparencia`, aparencia, "Aparência salva")}>Salvar a aparência em {p.nome}</button></div>}
              </details>
            )}
            <TextoPronto key={`${heroiId}-${poses}`} texto={poses ? promptPoses(descricao) : promptBonequinho(descricao)} linhas={poses ? 11 : 9} />
            <p className="sutil">Envie a imagem na ficha do personagem, no botão "Trocar imagem".</p>
            {mestre && aoCopiarConvite && (
              <div className="linha">
                <button type="button" className="botao" onClick={aoCopiarConvite}
                  title="O link da mesa junto com este texto em branco, para cada jogador gerar o próprio bonequinho">Copiar convite com o prompt</button>
              </div>
            )}
          </>
        )}

        {aba === "item" && (
          <>
            <label className="form">Item
              <select value={item} onChange={(e) => setItem(e.target.value)}>
                <option value="">Em branco (para descrever)</option>
                {itens.map((x) => <option key={x.chave} value={x.chave}>{x.nome}</option>)}
              </select>
            </label>
            <TextoPronto key={item} texto={promptItem(it)} />
            <p className="sutil">Envie a imagem no editor do item (Preparar → Itens → Editar → Imagem do item). O fundo verde sai sozinho.</p>
          </>
        )}

        {aba === "jornada" && (
          <>
            <PromptMapa key="j" gerar={(c) => promptJornada(dentro ? j.nome : null, c)} rotulo={dentro ? `Como é ${j.nome}` : "Como é o mundo"}
              exemplo={dentro ? "Cidade portuária com muralhas, um castelo no morro, mercado no centro e docas ao sul" : "Um continente com deserto a oeste, montanhas geladas ao norte, um vulcão a leste e ilhas flutuantes"} />
            <p className="sutil">Envie a imagem em 🗺️ Jornada → Enviar mapa.</p>
          </>
        )}

        {aba === "tabuleiro" && (
          <>
            <PromptMapa key="t" gerar={(c) => promptTabuleiro(mesa.mapa.largura, mesa.mapa.altura, c)}
              exemplo="Taverna de madeira com balcão, mesas redondas, lareira acesa e uma escada no canto" />
            <p className="sutil">Envie a imagem em Preparar → Mapa → Enviar imagem própria.</p>
          </>
        )}

        <div className="linha"><button className="botao" onClick={aoFechar} autoFocus>Fechar</button></div>
      </div>
    </div>
  );
}

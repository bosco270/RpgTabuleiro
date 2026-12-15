// =============================================================
//  Gerador rápido de NPC (wiki e painel da sessão). Rola um NPC
//  inteiro ou só uma linha; "Salvar no wiki" grava o verbete já
//  escondido dos jogadores, pronto para revelar quando o grupo
//  conhecer a pessoa.
// =============================================================
import { useState } from "react";
import { POVOS, gerarNpc, nomePovo, npcParaVerbete, rolarCampo, type CampoNpc, type Genero, type Npc, type Povo } from "../jogo/geradorNpc";

type Chamar = (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;

const LINHAS: [CampoNpc, string][] = [
  ["ocupacao", "Ocupação"], ["aparencia", "Aparência"], ["jeito", "Jeito"],
  ["desejo", "Quer"], ["segredo", "Segredo"], ["gancho", "Gancho"],
];
/** O que só o mestre sabe (vai para o segredo do verbete). */
const DO_MESTRE = new Set<CampoNpc>(["desejo", "segredo", "gancho"]);

export function GeradorNpc({ chamar, aoFechar }: { chamar: Chamar; aoFechar?: () => void }) {
  const [genero, setGenero] = useState<Genero | "">("");
  const [povo, setPovo] = useState<Povo | "">("");
  const [npc, setNpc] = useState<Npc>(() => gerarNpc());
  const [salvos, setSalvos] = useState<string[]>([]);
  const rolar = (c: CampoNpc) => setNpc((n) => rolarCampo(n, c));
  const outro = (g = genero, p = povo) => setNpc(gerarNpc(g, p));

  const salvar = async () => {
    if (!npc.nome.trim()) return;
    if (await chamar("POST", "/wiki", { ...npcParaVerbete(npc), nome: npc.nome.trim() }, `${npc.nome.trim()} foi para o wiki, escondido`)) {
      setSalvos((s) => [npc.nome.trim(), ...s].slice(0, 5));
      outro();
    }
  };

  return (
    <section className="gerador-npc" aria-label="Gerador de NPC">
      <div className="gerador-npc-filtros">
        <select value={genero} onChange={(e) => { const g = e.target.value as Genero | ""; setGenero(g); outro(g, povo); }} aria-label="Gênero">
          <option value="">Homem ou mulher</option><option value="m">Homem</option><option value="f">Mulher</option>
        </select>
        <select value={povo} onChange={(e) => { const p = e.target.value as Povo | ""; setPovo(p); outro(genero, p); }} aria-label="Povo">
          <option value="">Qualquer povo</option>
          {POVOS.map(([id, m]) => <option key={id} value={id}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>)}
        </select>
        <button type="button" className="botao" onClick={() => outro()} title="Rolar um NPC inteiro de novo">🎲 Outro NPC</button>
      </div>

      <div className="gerador-npc-ficha">
        <div className="gerador-npc-nome">
          <input value={npc.nome} onChange={(e) => setNpc({ ...npc, nome: e.target.value })} maxLength={80} aria-label="Nome do NPC" />
          <button type="button" className="link" onClick={() => rolar("nome")} title="Outro nome" aria-label="Rolar outro nome">🎲</button>
        </div>
        <p className="sutil">{nomePovo(npc).charAt(0).toUpperCase() + nomePovo(npc).slice(1)}</p>
        <dl>
          {LINHAS.map(([campo, rotulo]) => (
            <div key={campo} className={DO_MESTRE.has(campo) ? "do-mestre" : ""}>
              <dt>{DO_MESTRE.has(campo) ? "🔒 " : ""}{rotulo}</dt>
              <dd>{npc[campo]}</dd>
              <button type="button" className="link" onClick={() => rolar(campo)} title={`Outro: ${rotulo.toLowerCase()}`} aria-label={`Rolar ${rotulo.toLowerCase()} de novo`}>🎲</button>
            </div>
          ))}
        </dl>
        <p className="sutil">🔒 = só você vê (vai para o segredo). O resto é o que os heróis percebem quando conhecem.</p>
      </div>

      <div className="form-botoes">
        <button type="button" className="botao principal" onClick={salvar} disabled={!npc.nome.trim()}>Salvar no wiki (escondido)</button>
        {aoFechar && <button type="button" className="botao" onClick={aoFechar}>Fechar</button>}
      </div>
      {salvos.length > 0 && <p className="sutil">Salvos agora: {salvos.join(", ")}. Revele no wiki quando o grupo conhecer.</p>}
    </section>
  );
}

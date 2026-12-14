import { IconeItem } from "./ImagemItem";
import { useState } from "react";
import type { Arquetipo, AtributoDnd, Equipamento, Mesa, Skill } from "../tipos";
import { MATRIZ_PADRAO, NOME_ATR, SEIS, SIGLA, descreverDnd, mod } from "../jogo/dnd";
import { resumoItem } from "../jogo/itens";
import { resumoArquetipo } from "./Arquetipos";
import { MiniaturaSvg } from "./Miniatura";

const VISUAIS: [string, string][] = [["guerreiro", "Guerreiro"], ["mago", "Mago"], ["arqueiro", "Arqueiro"], ["curandeiro", "Curandeiro"], ["ladino", "Ladino"]];
const DICA: Record<AtributoDnd, string> = {
  For: "golpes pesados, carregar peso", Des: "arcos, esquiva, agilidade", Con: "vida e resistência",
  Int: "magia de estudo, conhecimento", Sab: "percepção, magia divina", Car: "presença, magia de carisma",
};

/**
 * O jogador monta o próprio herói pelo convite: nome, visual, arquétipo e atributos pela matriz padrão
 * (15, 14, 13, 12, 10, 8 na ordem que ele quiser). Nasce no nível 1; o mestre põe no tabuleiro e dá as skills.
 */
export function CriarPersonagem({ mesa, cor, aoCriar, aoFechar }: {
  mesa: Mesa; cor: string;
  aoCriar: (dados: { nome: string; historia: string; visual: string; arquetipoId: number | null; ordem: AtributoDnd[];
    armaId: number | null; armaduraId: number | null; escudoId: number | null; skillIds: number[]; estilo: Partial<Arquetipo> | null }) => Promise<boolean>;
  aoFechar: () => void;
}) {
  const arquetipos = (mesa.arquetipos ?? []).filter((a) => !a.proposta);
  const PROPRIO = -1;   // "montar o meu estilo"
  const [nome, setNome] = useState("");
  const [historia, setHistoria] = useState("");
  const [visual, setVisual] = useState("guerreiro");
  const [arqId, setArqId] = useState<number | null>(arquetipos[0]?.id ?? null);
  const [ordem, setOrdem] = useState<AtributoDnd[]>(() => arquetipos[0]?.prioridade?.length === 6 ? [...arquetipos[0].prioridade] : [...SEIS]);
  const [enviando, setEnviando] = useState(false);
  const arq = arquetipos.find((a) => a.id === arqId) ?? null;
  const proprio = arqId === PROPRIO;
  const [estilo, setEstilo] = useState({ nome: "", descricao: "", dadoVida: 8, conjurador: "nenhum" as Arquetipo["conjurador"], ataquesExtras: 0,
    resistencias: [] as AtributoDnd[], atributoMagia: "Int" as AtributoDnd });

  // equipamento e skills que o mestre liberou para a criação
  const livres = mesa.equipamentos.filter((e) => e.naCriacao);
  const armas = livres.filter((e) => e.tipo === "Arma"), armaduras = livres.filter((e) => e.tipo === "Armadura"), escudos = livres.filter((e) => e.tipo === "Escudo");
  const sugerido = (id: number | null | undefined, lista: Equipamento[]) => (id != null && lista.some((e) => e.id === id) ? id : null);
  const [armaId, setArmaId] = useState<number | null>(() => sugerido(arquetipos[0]?.armaId, armas));
  const [armaduraId, setArmaduraId] = useState<number | null>(() => sugerido(arquetipos[0]?.armaduraId, armaduras));
  const [escudoId, setEscudoId] = useState<number | null>(() => sugerido(arquetipos[0]?.secundariaId, escudos));
  const conjurador = arq?.conjurador ?? "nenhum";
  const truque = (s: Skill) => (s.nivelMagia ?? 0) === 0 && (s.usosPorDescanso ?? 0) === 0;
  const podePegar = (s: Skill) => !!s.naCriacao && !s.proposta && (s.nivelMagia ?? 0) <= 1 && ((s.nivelMagia ?? 0) === 0 || conjurador === "completo");
  const skillsLivres = mesa.skills.filter(podePegar);
  const [skillIds, setSkillIds] = useState<number[]>([]);
  const escolhidas = skillIds.filter((id) => skillsLivres.some((s) => s.id === id));
  const nTruques = escolhidas.filter((id) => truque(skillsLivres.find((s) => s.id === id)!)).length;
  const nHabil = escolhidas.length - nTruques;
  const arma = armas.find((e) => e.id === armaId), duasMaos = !!arma?.propriedades?.includes("duasMaos");

  const escolherArq = (id: number | null) => {
    setArqId(id);
    if (id === PROPRIO) { setSkillIds([]); return; }
    const a = arquetipos.find((x) => x.id === id);
    if (a?.prioridade?.length === 6) setOrdem([...a.prioridade]);
    // o arquétipo sugere o equipamento; o jogador troca à vontade
    if (a) { setArmaId(sugerido(a.armaId, armas)); setArmaduraId(sugerido(a.armaduraId, armaduras)); setEscudoId(sugerido(a.secundariaId, escudos)); }
    setSkillIds([]);
  };
  // trocar o atributo de uma linha troca de lugar com a linha que tinha ele
  const trocar = (i: number, atr: AtributoDnd) => {
    const n = [...ordem]; const j = n.indexOf(atr);
    n[j] = n[i]; n[i] = atr; setOrdem(n);
  };
  const valor = (a: AtributoDnd) => MATRIZ_PADRAO[ordem.indexOf(a)];
  const dadoVida = proprio ? 8 : arq?.dadoVida ?? 8;
  const vida = Math.max(1, dadoVida + mod(valor("Con")));
  const armadura = armaduras.find((e) => e.id === armaduraId);
  const des = mod(valor("Des"));
  const escudo = !duasMaos ? escudos.find((e) => e.id === escudoId) : undefined;
  const ca = (!armadura ? 10 + des
    : armadura.tipoArmadura === "pesada" ? (armadura.caBase ?? 10)
    : armadura.tipoArmadura === "media" ? (armadura.caBase ?? 10) + Math.min(2, des)
    : (armadura.caBase ?? 10) + des) + (armadura?.bonusMagico ?? 0) + (escudo ? (escudo.armadura || 2) + (escudo.bonusMagico ?? 0) : 0);
  const repetido = mesa.personagens.some((p) => p.nome.trim().toLowerCase() === nome.trim().toLowerCase());

  return (
    <div className="modal-fundo" role="dialog" aria-modal="true" aria-labelledby="criar-titulo">
      <form className="modal modal-largo criar-personagem form" onSubmit={async (e) => {
        e.preventDefault();
        setEnviando(true);
        const ok = await aoCriar({ nome: nome.trim(), historia, visual, arquetipoId: arqId, ordem,
          armaId, armaduraId, escudoId: duasMaos ? null : escudoId, skillIds: escolhidas,
          estilo: proprio ? { ...estilo, nome: estilo.nome.trim() || `Estilo de ${nome.trim()}`, prioridade: ordem, deslocamento: 6 } : null });
        setEnviando(false);
        if (ok) aoFechar();
      }}>
        <h2 id="criar-titulo">Criar meu personagem</h2>
        <p className="sutil">Ele começa no nível 1. Depois o mestre põe no tabuleiro, e você pode trocar o bonequinho por uma imagem sua na ficha.</p>

        <label>Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} maxLength={30} autoFocus required placeholder="Thalia, a Brasa" />
          {repetido && <span className="aviso-campo">Já tem alguém com esse nome na mesa.</span>}
        </label>

        <fieldset className="criar-visual">
          <legend>Aparência</legend>
          {VISUAIS.map(([id, rotulo]) => (
            <button type="button" key={id} className={visual === id ? "ativo" : ""} aria-pressed={visual === id} onClick={() => setVisual(id)}>
              <MiniaturaSvg classe={id} cor={cor} tamanho={52} id={`cv-${id}`} />
              <span>{rotulo}</span>
            </button>
          ))}
        </fieldset>

        <fieldset className="criar-arquetipo">
          <legend>Estilo de jogo</legend>
          {arquetipos.map((a) => (
            <label key={a.id} className={`criar-opcao ${arqId === a.id ? "ativo" : ""}`}>
              <input type="radio" name="arquetipo" checked={arqId === a.id} onChange={() => escolherArq(a.id)} />
              <span><strong>{a.nome}</strong> <span className="sutil">{resumoArquetipo(a)}</span>{a.descricao && <em>{a.descricao}</em>}</span>
            </label>
          ))}
          <label className={`criar-opcao ${proprio ? "ativo" : ""}`}>
            <input type="radio" name="arquetipo" checked={proprio} onChange={() => escolherArq(PROPRIO)} />
            <span><strong>✍️ Montar o meu estilo</strong> <span className="sutil">você monta e o mestre aprova</span></span>
          </label>
          {proprio && (
            <div className="criar-estilo">
              <label>Nome do estilo
                <input value={estilo.nome} maxLength={40} onChange={(e) => setEstilo({ ...estilo, nome: e.target.value })} placeholder="Bardo da Lâmina" />
              </label>
              <div className="linha">
                <label>Vida por nível
                  <select value={estilo.dadoVida} onChange={(e) => setEstilo({ ...estilo, dadoVida: Number(e.target.value) })}>
                    <option value={6}>d6 · frágil</option><option value={8}>d8 · médio</option><option value={10}>d10 · resistente</option><option value={12}>d12 · muito resistente</option>
                  </select>
                </label>
                <label>Magia
                  <select value={estilo.conjurador} onChange={(e) => setEstilo({ ...estilo, conjurador: e.target.value as Arquetipo["conjurador"] })}>
                    <option value="nenhum">Sem magia</option><option value="meio">Meio conjurador (a partir do nível 2)</option><option value="completo">Conjurador completo</option>
                  </select>
                </label>
                {estilo.conjurador !== "nenhum" && (
                  <label>Atributo da magia
                    <select value={estilo.atributoMagia} onChange={(e) => setEstilo({ ...estilo, atributoMagia: e.target.value as AtributoDnd })}>
                      {SEIS.map((a) => <option key={a} value={a}>{NOME_ATR[a]}</option>)}
                    </select>
                  </label>
                )}
                <label>Ataque extra
                  <select value={estilo.ataquesExtras} onChange={(e) => setEstilo({ ...estilo, ataquesExtras: Number(e.target.value) })}>
                    <option value={0}>Não</option><option value={1}>No nível 5</option><option value={2}>No 5 e no 11</option>
                  </select>
                </label>
              </div>
              <fieldset className="criar-resist">
                <legend>Resistências <span className="sutil">escolha 2</span></legend>
                {SEIS.map((a) => {
                  const marcado = estilo.resistencias.includes(a);
                  return (
                    <label key={a} className="check">
                      <input type="checkbox" checked={marcado} disabled={!marcado && estilo.resistencias.length >= 2}
                        onChange={(e) => setEstilo({ ...estilo, resistencias: e.target.checked ? [...estilo.resistencias, a] : estilo.resistencias.filter((x) => x !== a) })} />
                      {SIGLA[a]}
                    </label>
                  );
                })}
              </fieldset>
              <label>Como ele luta? <span className="sutil">(para o mestre entender a ideia)</span>
                <textarea rows={2} maxLength={600} value={estilo.descricao} onChange={(e) => setEstilo({ ...estilo, descricao: e.target.value })}
                  placeholder="Canta para animar o grupo e luta com a espada quando precisa." />
              </label>
              <p className="sutil">Até o mestre aprovar, o herói joga com o básico (d8 de vida, sem magia). Quando ele aprovar, a ficha muda sozinha.
                As magias de espaço você pede depois, quando o estilo for aprovado.</p>
            </div>
          )}
        </fieldset>

        <fieldset className="criar-atributos">
          <legend>Atributos <span className="sutil">o maior valor vai no que o seu herói faz melhor</span></legend>
          {MATRIZ_PADRAO.map((v, i) => (
            <div key={i} className="criar-atr">
              <span className="criar-valor">{v} <span className="sutil">({mod(v) >= 0 ? "+" : ""}{mod(v)})</span></span>
              <select value={ordem[i]} aria-label={`Atributo com ${v}`} onChange={(e) => trocar(i, e.target.value as AtributoDnd)}>
                {SEIS.map((a) => <option key={a} value={a}>{NOME_ATR[a]} ({SIGLA[a]})</option>)}
              </select>
              <span className="sutil">{DICA[ordem[i]]}</span>
            </div>
          ))}
        </fieldset>

        {livres.length > 0 && (
          <fieldset className="criar-equipamento">
            <legend>Equipamento <span className="sutil">qualquer um combina com qualquer estilo</span></legend>
            <label>Arma
              <select value={armaId ?? ""} onChange={(e) => setArmaId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Punhos</option>
                {armas.map((e) => <option key={e.id} value={e.id}>{e.nome} · {resumoItem(e)}</option>)}
              </select>
            </label>
            <label>Armadura
              <select value={armaduraId ?? ""} onChange={(e) => setArmaduraId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Sem armadura</option>
                {armaduras.map((e) => <option key={e.id} value={e.id}>{e.nome} · {resumoItem(e)}</option>)}
              </select>
            </label>
            {escudos.length > 0 && (
              <label>Escudo
                <select value={duasMaos ? "" : escudoId ?? ""} disabled={duasMaos} onChange={(e) => setEscudoId(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">{duasMaos ? "Arma de duas mãos: sem escudo" : "Sem escudo"}</option>
                  {escudos.map((e) => <option key={e.id} value={e.id}>{e.nome} · {resumoItem(e)}</option>)}
                </select>
              </label>
            )}
            {/* o que foi escolhido, com a imagem de cada item (se o mestre pôs) */}
            {[arma, armaduras.find((e) => e.id === armaduraId), duasMaos ? undefined : escudos.find((e) => e.id === escudoId)].some((e) => e?.imagem) && (
              <div className="criar-equip-imagens" aria-hidden>
                {[arma, armaduras.find((e) => e.id === armaduraId), duasMaos ? undefined : escudos.find((e) => e.id === escudoId)]
                  .filter((e): e is NonNullable<typeof e> => !!e).map((e) => <figure key={e.id}><IconeItem e={e} tamanho={56} /><figcaption>{e.nome}</figcaption></figure>)}
              </div>
            )}
          </fieldset>
        )}

        {skillsLivres.length > 0 && (
          <fieldset className="criar-skills">
            <legend>Skills iniciais <span className="sutil">até 2 truques e 2 habilidades</span></legend>
            {[["Truques", "à vontade, todo turno", skillsLivres.filter(truque), nTruques, 2],
              ["Habilidades", conjurador === "completo" ? "magias de 1º círculo e golpes com usos por descanso" : "golpes com usos por descanso (magia de espaço é só para conjurador)", skillsLivres.filter((s) => !truque(s)), nHabil, 2],
            ].map(([titulo, dica, lista, n, max]) => (lista as Skill[]).length > 0 && (
              <div key={titulo as string} className="criar-grupo-skills">
                <h4>{titulo as string} <span className="sutil">{n as number}/{max as number} · {dica as string}</span></h4>
                {(lista as Skill[]).map((sk) => {
                  const marcado = escolhidas.includes(sk.id);
                  const cheio = !marcado && (n as number) >= (max as number);
                  return (
                    <label key={sk.id} className={`criar-skill ${marcado ? "ativo" : ""} ${cheio ? "cheio" : ""}`}>
                      <input type="checkbox" checked={marcado} disabled={cheio}
                        onChange={(e) => setSkillIds(e.target.checked ? [...escolhidas, sk.id] : escolhidas.filter((x) => x !== sk.id))} />
                      <span><strong>{sk.nome}</strong> <span className="sutil">{descreverDnd(sk)}</span>{sk.historia && <em>{sk.historia}</em>}</span>
                    </label>
                  );
                })}
              </div>
            ))}
          </fieldset>
        )}

        <label>Quem é ele? <span className="sutil">(opcional)</span>
          <textarea rows={2} value={historia} onChange={(e) => setHistoria(e.target.value)} maxLength={300} placeholder="De onde veio, o que procura, um segredo..." />
        </label>

        <p className="criar-resumo">❤️ Vida {vida} · 🛡️ CA {ca} · d{dadoVida}{arq ? ` · ${arq.nome}` : proprio ? " · estilo próprio esperando o mestre" : ""}</p>

        <div className="form-botoes">
          <button className="botao principal" disabled={!nome.trim() || repetido || enviando}>{enviando ? "Criando…" : "Criar e abrir a ficha"}</button>
          <button type="button" className="botao" onClick={aoFechar}>Voltar</button>
        </div>
      </form>
    </div>
  );
}

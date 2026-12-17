import { useState } from "react";
import type { Equipamento } from "../../tipos";
import { resumoConsumivel, resumoItem } from "../../jogo/itens";
import { IconeItem } from "../ImagemItem";
import { Retrato } from "../Token";
import { PainelNumeros } from "./PainelNumeros";
import { AcoesGuardado } from "./AcoesItem";
import { MestreFicha } from "./MestreFicha";
import { SkillsFicha, skillsDe, usosTexto } from "./SkillsFicha";
import { IconeSkill } from "../BarraAcoes";
import { descreverDnd } from "../../jogo/dnd";
import type { Ficha } from "./tipos";

/** Um lugar do corpo onde vai um item. `slot` é o nome que o servidor usa para desequipar. */
interface Slot { slot: string; nome: string; icone: string; e?: Equipamento; aviso?: string }

/** O que está selecionado para ver os detalhes: um slot do corpo ou um item da bolsa. */
type Escolha = { tipo: "slot"; slot: string } | { tipo: "bolsa"; id: number } | { tipo: "skill"; id: number } | null;

const BOLSA_MIN = 12; // a grade sempre mostra pelo menos isso de casas (vazias ficam apagadas)

/**
 * A aba principal da ficha, como num jogo: números à esquerda, o personagem no meio com os itens
 * equipados em volta, e a bolsa em grade à direita. Clicar num item mostra os detalhes e o que dá para fazer.
 */
export function AbaEquipamento(f: Ficha) {
  const { mesa, p, mestre, podeMexer, emCombate, chamar } = f;
  const [escolha, setEscolha] = useState<Escolha>(null);
  const eq = (id?: number | null) => (id != null ? mesa.equipamentos.find((e) => e.id === id) : undefined);
  const principal = eq(p.armaId);
  const duasMaos = !!principal?.propriedades?.includes("duasMaos");

  const esquerda: Slot[] = [
    { slot: "arma", nome: "Mão principal", icone: "🗡️", e: principal },
    { slot: "armadura", nome: "Armadura", icone: "🥋", e: eq(p.armaduraId) },
  ];
  const direita: Slot[] = [
    { slot: "secundaria", nome: "Outra mão", icone: "🛡️", e: eq(p.secundariaId), aviso: duasMaos ? "ocupada: arma de duas mãos" : undefined },
    ...(p.amuletoId ? [{ slot: "amuleto", nome: "Amuleto", icone: "📿", e: eq(p.amuletoId) }] : []),
  ];
  const magicos = (p.magicosIds ?? []).map((id) => ({ slot: `magico:${id}`, nome: "Item mágico", icone: "💍", e: eq(id) }));
  // sempre 3 lugares de item mágico (o limite de sintonização); quem usa mais sem sintonizar ganha mais lugares
  const slotsMagicos: Slot[] = [...magicos, ...Array.from({ length: Math.max(0, 3 - magicos.length) }, (_, i) => ({ slot: `vazio:${i}`, nome: "Item mágico", icone: "💍" }))];
  const sintonizados = magicos.filter((m) => m.e?.sintonizacao).length;
  const todos = [...esquerda, ...direita, ...slotsMagicos];

  const itens = p.inventario.map((i) => ({
    i, e: i.tipo === "equipamento" ? eq(i.refId) : undefined,
    c: i.tipo === "consumivel" ? mesa.consumiveis.find((c) => c.id === i.refId) : undefined,
  })).filter((x) => x.e || x.c);
  const vazias = Math.max(0, BOLSA_MIN - itens.length, (4 - (itens.length % 4)) % 4);

  const slotEscolhido = escolha?.tipo === "slot" ? todos.find((s) => s.slot === escolha.slot) : undefined;
  const itemEscolhido = escolha?.tipo === "bolsa" ? itens.find((x) => x.i.id === escolha.id) : undefined;
  const skillEscolhida = escolha?.tipo === "skill" ? skillsDe(f).find((s) => s.id === escolha.id) : undefined;

  const SlotBotao = ({ s }: { s: Slot }) => (
    <button type="button" className={`ficha-slot ${s.e ? `cheio raridade-${s.e.raridade ?? "comum"}` : "vazio"} ${escolha?.tipo === "slot" && escolha.slot === s.slot ? "escolhido" : ""}`}
      onClick={() => s.e && setEscolha({ tipo: "slot", slot: s.slot })} disabled={!s.e}
      aria-label={`${s.nome}: ${s.e?.nome ?? s.aviso ?? "vazio"}`} title={s.e ? `${s.nome}: ${s.e.nome}` : s.aviso ?? `${s.nome}: vazio`}>
      {s.e ? <IconeItem e={s.e} tamanho={40} /> : <span className="ficha-slot-fantasma" aria-hidden>{s.icone}</span>}
      <small>{s.e?.nome ?? s.nome}</small>
    </button>
  );

  return (
    <div className="ficha-equip">
      <PainelNumeros {...f} />

      <section className="ficha-boneco" aria-label="Equipado">
        <div className="ficha-boneco-meio">
          <div className="ficha-slots-col">{esquerda.map((s) => <SlotBotao key={s.slot} s={s} />)}</div>
          <div className="ficha-boneco-retrato"><Retrato p={p} cor={p.cor} tamanho={150} sufixo="ficha" /></div>
          <div className="ficha-slots-col">{direita.map((s) => <SlotBotao key={s.slot} s={s} />)}</div>
        </div>
        <div className="ficha-slots-magicos">{slotsMagicos.map((s) => <SlotBotao key={s.slot} s={s} />)}</div>
        <p className="sutil ficha-sinto" title="Itens mágicos que pedem sintonização: no máximo 3">sintonizados {sintonizados}/3</p>

        {(slotEscolhido?.e || itemEscolhido) && (
          <article className="ficha-item-detalhe" aria-live="polite">
            <header>
              <IconeItem e={slotEscolhido?.e ?? itemEscolhido?.e} c={itemEscolhido?.c} tamanho={36} />
              <div>
                <strong>{itemEscolhido && itemEscolhido.i.quantidade > 1 ? `${itemEscolhido.i.quantidade}× ` : ""}{(slotEscolhido?.e ?? itemEscolhido?.e ?? itemEscolhido?.c)!.nome}</strong>
                <small>{slotEscolhido ? slotEscolhido.nome : itemEscolhido?.e ? "Na bolsa" : "Consumível"}</small>
              </div>
              <button className="link" onClick={() => setEscolha(null)} aria-label="Fechar detalhes">✕</button>
            </header>
            <p className="ficha-item-resumo">{(slotEscolhido?.e ?? itemEscolhido?.e) ? resumoItem((slotEscolhido?.e ?? itemEscolhido?.e)!) : resumoConsumivel(itemEscolhido!.c!, mesa.skills)}</p>
            {(slotEscolhido?.e ?? itemEscolhido?.e ?? itemEscolhido?.c)?.descricao && <p className="ficha-item-desc">{(slotEscolhido?.e ?? itemEscolhido?.e ?? itemEscolhido?.c)!.descricao}</p>}
            {slotEscolhido && podeMexer && !emCombate && (
              <div className="linha"><button className="botao" onClick={async () => {
                if (await chamar("POST", `/personagens/${p.id}/desequipar`, { slot: slotEscolhido.slot })) setEscolha(null);
              }}>Guardar na bolsa</button></div>
            )}
            {itemEscolhido && podeMexer && (
              <AcoesGuardado f={f} i={itemEscolhido.i} e={itemEscolhido.e} c={itemEscolhido.c} duasMaos={duasMaos} aoTerminar={() => setEscolha(null)} />
            )}
          </article>
        )}
        {skillEscolhida && (
          <article className="ficha-item-detalhe" aria-live="polite">
            <header>
              <span className="ficha-detalhe-icone" aria-hidden><IconeSkill s={skillEscolhida} tamanho={32} /></span>
              <div>
                <strong>{skillEscolhida.nome}</strong>
                <small>{usosTexto(p, skillEscolhida)}</small>
              </div>
              <button className="link" onClick={() => setEscolha(null)} aria-label="Fechar detalhes">✕</button>
            </header>
            <p className="ficha-item-resumo">{descreverDnd(skillEscolhida)}</p>
            {skillEscolhida.historia && <p className="ficha-item-desc">{skillEscolhida.historia}</p>}
          </article>
        )}
      </section>

      <div className="ficha-direita">
      {mestre && <MestreFicha {...f} />}
      <section className="ficha-bolsa" aria-label="Bolsa">
        <div className="ficha-bolsa-topo">
          <h3>🎒 Bolsa</h3>
          <span className="ouro" title="Ouro">🪙 {p.ouro}</span>
        </div>
        <div className="ficha-bolsa-grade">
          {itens.map(({ i, e, c }) => (
            <button key={i.id} type="button" className={`ficha-slot cheio ${e ? `raridade-${e.raridade ?? "comum"}` : "consumivel"} ${escolha?.tipo === "bolsa" && escolha.id === i.id ? "escolhido" : ""}`}
              onClick={() => setEscolha({ tipo: "bolsa", id: i.id })} title={(e ?? c)!.nome} aria-label={`${i.quantidade}× ${(e ?? c)!.nome}`}>
              <IconeItem e={e} c={c} tamanho={36} />
              {i.quantidade > 1 && <span className="ficha-qtd">{i.quantidade}</span>}
            </button>
          ))}
          {Array.from({ length: vazias }, (_, k) => <span key={`v${k}`} className="ficha-slot vazio" aria-hidden />)}
        </div>
        {itens.length === 0 && <p className="sutil">A bolsa está vazia.</p>}
      </section>
      <SkillsFicha f={f} escolhida={escolha?.tipo === "skill" ? escolha.id : undefined} aoEscolher={(id) => setEscolha({ tipo: "skill", id })} />
      </div>
    </div>
  );
}


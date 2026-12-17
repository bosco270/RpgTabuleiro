import { useCallback, useEffect, useMemo, useRef } from "react";
import type { EntradaLog, Mesa, Papel, Personagem, Pos } from "../../tipos";
import { som, tocarAmbiente, tocarEntrada } from "../../jogo/som";

type Opcoes = {
  mesa: Mesa | null; papel: Papel; meus: Personagem[]; animar: boolean; somLigado: boolean;
  quantosPings: number; novasRolagens: EntradaLog[]; consumirRolagem: () => void;
};

/**
 * Sons da mesa: ambiente do mestre, "plim" do apontar e o som de cada linha nova da crônica.
 * Entradas sem dado tocam na hora; as que vêm depois de uma rolagem esperam os dados pararem
 * (para o "morreu" não tocar antes do golpe). Devolve `aoAssentar`, chamado quando os dados param.
 */
export function useSonsDaMesa({ mesa, papel, meus, animar, somLigado, quantosPings, novasRolagens, consumirRolagem }: Opcoes) {
  // som ambiente escolhido pelo mestre
  useEffect(() => { tocarAmbiente(somLigado ? mesa?.ambiente ?? "" : ""); }, [mesa?.ambiente, somLigado]);
  useEffect(() => () => tocarAmbiente(""), []);
  // um "plim" quando alguém aponta no mapa
  const qtdPings = useRef(0);
  useEffect(() => { if (quantosPings > qtdPings.current) som.ping(); qtdPings.current = quantosPings; }, [quantosPings]);

  const ultimoSom = useRef<number | null>(null);
  const depoisDaRolagem = useRef(new Map<number, EntradaLog[]>());
  const nomesMeus = useMemo(() => new Set(papel === "jogador" ? meus.map((p) => p.nome) : []), [meus, papel]);
  // o chão de cada casa muda o som dos passos
  const mapaRef = useRef(mesa?.mapa);
  mapaRef.current = mesa?.mapa;
  const chaoDe = useCallback((p: Pos) => {
    const m = mapaRef.current;
    if (!m) return "";
    const obj = m.obstaculos.find((o) => o.x === p.x && o.y === p.y)?.tipo;
    const sup = m.superficies.find((o) => o.x === p.x && o.y === p.y)?.tipo;
    if (obj === "agua" || sup === "oleo" || sup === "veneno") return "agua";
    if (sup === "gelo") return "gelo";
    if (obj === "arbusto") return "mato";
    return m.imagemFundo === "masmorra" || m.imagemFundo === "taverna" ? "pedra" : "terra";
  }, []);
  const tocar = useCallback((e: EntradaLog) => tocarEntrada(e, !!e.autor && nomesMeus.has(e.autor), chaoDe), [nomesMeus, chaoDe]);
  const tocarEmFila = useCallback((lista: EntradaLog[], inicio = 0) => {
    lista.forEach((e, i) => setTimeout(() => tocar(e), inicio + i * 260));
  }, [tocar]);

  useEffect(() => {
    if (!mesa) return;
    const log = mesa.log;
    const ultimo = log.length ? log[log.length - 1].id : 0;
    if (ultimoSom.current === null) { ultimoSom.current = ultimo; return; }
    const novas = log.filter((e) => e.id > ultimoSom.current!);
    ultimoSom.current = ultimo;
    if (!novas.length) return;

    if (!animar) {
      // sem animação: chacoalha rapidinho e toca tudo em sequência
      let t = 0;
      for (const e of novas) {
        if (e.rolagens.length) {
          setTimeout(() => som.chacoalhar(0.25), t);
          setTimeout(() => som.quicar(e.rolagens.reduce((s, r) => s + r.finais.length, 0)), t + 260);
          t += 420;
        }
        setTimeout(() => tocar(e), t);
        t += 260;
      }
      return;
    }
    const agora: EntradaLog[] = [];
    let ancora: number | null = null;
    for (const e of novas) {
      if (e.rolagens.length) { ancora = e.id; depoisDaRolagem.current.set(e.id, []); }
      else if (ancora !== null) depoisDaRolagem.current.get(ancora)!.push(e);
      else agora.push(e);
    }
    tocarEmFila(agora);
  }, [mesa?.log, animar, tocar, tocarEmFila]); // eslint-disable-line react-hooks/exhaustive-deps

  const aoAssentar = useCallback((e: EntradaLog) => {
    tocar(e);
    const depois = depoisDaRolagem.current.get(e.id) ?? [];
    depoisDaRolagem.current.delete(e.id);
    tocarEmFila(depois, 420);
  }, [tocar, tocarEmFila]);

  // os dados não animam se a pessoa desligou
  useEffect(() => { if (!animar && novasRolagens.length) consumirRolagem(); }, [animar, novasRolagens.length, consumirRolagem]);

  return aoAssentar;
}

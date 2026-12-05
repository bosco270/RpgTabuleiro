import { useCallback, useEffect, useRef, useState } from "react";
import * as signalR from "@microsoft/signalr";
import { chamar, lerIdentidade } from "./api";
import type { EntradaLog, Mesa, Papel } from "./tipos";

/** Sinal "olha aqui!" que alguém fez no tabuleiro ou no mapa. */
export interface Ping { id: number; onde: "tabuleiro" | "jornada"; x: number; y: number; nome: string; cor: string }

/**
 * Mantém a mesa sincronizada em tempo real. Toda vez que alguém faz
 * qualquer coisa, o servidor manda o estado novo para todo mundo.
 */
export function useMesa(mesaId: string) {
  const [mesa, setMesa] = useState<Mesa | null>(null);
  const [papel, setPapel] = useState<Papel>("visitante");
  const [jogadorId, setJogadorId] = useState<number | null>(null);
  const [conectado, setConectado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [novasRolagens, setNovasRolagens] = useState<EntradaLog[]>([]);
  const ultimoLog = useRef<number | null>(null);
  const [pings, setPings] = useState<Ping[]>([]);
  const conexaoRef = useRef<signalR.HubConnection | null>(null);

  const atualizarIdentidade = useCallback(async () => {
    try {
      const eu = await chamar<{ papel: Papel; jogadorId: number | null }>(mesaId, "GET", "/eu");
      setPapel(eu.papel);
      setJogadorId(eu.jogadorId);
    } catch (e) { setErro((e as Error).message); }
  }, [mesaId]);

  useEffect(() => {
    atualizarIdentidade();
    const conexao = new signalR.HubConnectionBuilder()
      .withUrl("/hub")
      .withAutomaticReconnect([0, 1000, 2000, 5000, 10000, 10000, 30000])
      .configureLogging(signalR.LogLevel.Warning)
      .build();

    conexao.on("estado", (m: Mesa) => {
      setMesa(m);
      const ultimo = m.log.length ? m.log[m.log.length - 1].id : 0;
      if (ultimoLog.current !== null) {
        const visto = ultimoLog.current;
        const novas = m.log.filter((e) => e.id > visto && e.rolagens.length > 0);
        if (novas.length) setNovasRolagens((f) => [...f, ...novas]);
      }
      ultimoLog.current = ultimo;
    });
    conexao.on("ping", (p: Omit<Ping, "id">) => {
      const id = Date.now() + Math.random();
      setPings((l) => [...l.slice(-8), { ...p, id }]);
      setTimeout(() => setPings((l) => l.filter((x) => x.id !== id)), 2600);
    });
    // entra com a identidade, para receber a versão certa do estado (mestre vê os segredos)
    const entrar = () => { const id = lerIdentidade(mesaId); return conexao.invoke("Entrar", mesaId, id.mestre ?? null, id.jogadorToken ?? null); };
    conexao.onreconnecting(() => setConectado(false));
    conexao.onreconnected(() => { setConectado(true); entrar(); });
    conexao.onclose(() => setConectado(false));
    conexaoRef.current = conexao;

    conexao.start()
      .then(() => { setConectado(true); return entrar(); })
      .catch(() => setErro("Não consegui conectar ao servidor."));

    // se a mesa não existir, o hub não responde: confere pelo REST
    chamar(mesaId, "GET", "").catch((e) => setErro((e as Error).message));

    return () => { conexao.stop(); };
  }, [mesaId, atualizarIdentidade]);

  const consumirRolagem = useCallback(() => setNovasRolagens((f) => f.slice(1)), []);

  /** Depois de entrar como jogador, reconecta ao grupo certo. */
  const reentrar = useCallback(async () => {
    const c = conexaoRef.current;
    if (!c || c.state !== signalR.HubConnectionState.Connected) return;
    const id = lerIdentidade(mesaId);
    await c.invoke("Entrar", mesaId, id.mestre ?? null, id.jogadorToken ?? null);
  }, [mesaId]);

  const apontar = useCallback((onde: Ping["onde"], x: number, y: number, nome: string, cor: string) => {
    conexaoRef.current?.invoke("Apontar", mesaId, onde, x, y, nome, cor).catch(() => { /* sem conexão */ });
  }, [mesaId]);

  return {
    mesa, papel, jogadorId, conectado, erro, novasRolagens, consumirRolagem, atualizarIdentidade, reentrar, pings, apontar,
    identidade: lerIdentidade(mesaId),
  };
}

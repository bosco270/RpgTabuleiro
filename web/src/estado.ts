import { useCallback, useEffect, useRef, useState } from "react";
import * as signalR from "@microsoft/signalr";
import { chamar } from "./api";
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
    conexao.on("apagada", () => { setMesa(null); setErro("O mestre apagou esta mesa."); });
    conexao.on("ping", (p: Omit<Ping, "id">) => {
      const id = Date.now() + Math.random();
      setPings((l) => [...l.slice(-8), { ...p, id }]);
      setTimeout(() => setPings((l) => l.filter((x) => x.id !== id)), 2600);
    });
    // o servidor sabe quem é pela sessão e manda a versão certa do estado (mestre vê os segredos)
    const entrar = () => conexao.invoke("Entrar", mesaId).catch(() => setErro("Você não está nesta mesa. Peça o link de convite ao mestre."));
    // caiu: se foi a sessão (conta suspensa, senha trocada), a conferência dá 401 e a tela volta para "Entrar"
    const conferirSessao = () => chamar(null, "GET", "/conta/eu").catch(() => {});
    conexao.onreconnecting(() => { setConectado(false); conferirSessao(); });
    conexao.onreconnected(() => { setConectado(true); entrar(); });
    conexao.onclose(() => { setConectado(false); conferirSessao(); });
    conexaoRef.current = conexao;

    conexao.start()
      .then(() => { setConectado(true); return entrar(); })
      .catch(() => setErro("Não consegui conectar ao servidor."));

    // se a mesa não existir, o hub não responde: confere pelo REST
    chamar(mesaId, "GET", "").catch((e) => setErro((e as Error).message));

    return () => { conexao.stop(); };
  }, [mesaId, atualizarIdentidade]);

  const consumirRolagem = useCallback(() => setNovasRolagens((f) => f.slice(1)), []);

  const apontar = useCallback((onde: Ping["onde"], x: number, y: number, nome: string, cor: string) => {
    conexaoRef.current?.invoke("Apontar", mesaId, onde, x, y, nome, cor).catch(() => { /* sem conexão */ });
  }, [mesaId]);

  return {
    mesa, papel, jogadorId, conectado, erro, novasRolagens, consumirRolagem, atualizarIdentidade, pings, apontar,
  };
}

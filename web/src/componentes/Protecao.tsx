import { Component, type ReactNode } from "react";

/** Manda o erro para o servidor (fica em data/erros.log) para dar para investigar depois. */
export function relatarErro(erro: unknown, onde: string) {
  try {
    const e = erro instanceof Error ? erro : new Error(String(erro));
    const corpo = JSON.stringify({
      onde, mensagem: e.message, pilha: (e.stack ?? "").slice(0, 4000),
      url: location.pathname, navegador: navigator.userAgent,
    });
    navigator.sendBeacon?.("/api/erros", new Blob([corpo], { type: "application/json" }))
      || fetch("/api/erros", { method: "POST", headers: { "Content-Type": "application/json" }, body: corpo, keepalive: true }).catch(() => {});
  } catch { /* nada a fazer */ }
}

/**
 * Se alguma parte da tela quebrar, mostra um aviso com um botão para voltar ao jogo
 * em vez de deixar a página preta (antes era preciso dar F5).
 */
export class Protecao extends Component<{ children: ReactNode }, { erro: Error | null; tentativas: number }> {
  state = { erro: null as Error | null, tentativas: 0 };

  static getDerivedStateFromError(erro: Error) { return { erro }; }

  componentDidCatch(erro: Error, info: { componentStack?: string | null }) {
    relatarErro(Object.assign(erro, { stack: `${erro.stack ?? ""}\n--- componentes ---${info.componentStack ?? ""}` }), "tela");
  }

  render() {
    const { erro, tentativas } = this.state;
    if (!erro) return <div key={tentativas} style={{ display: "contents" }}>{this.props.children}</div>;
    return (
      <div className="tela-erro" role="alert">
        <h1>Algo deu errado na tela</h1>
        <p>O jogo continua salvo no servidor. Clique para voltar à mesa.</p>
        <button className="botao principal" autoFocus onClick={() => this.setState((s) => ({ erro: null, tentativas: s.tentativas + 1 }))}>Voltar ao jogo</button>
        <details>
          <summary>Detalhes do erro (já foi registrado)</summary>
          <pre>{erro.message}</pre>
        </details>
      </div>
    );
  }
}

// erros fora do React (som, temporizadores) também ficam registrados
window.addEventListener("error", (e) => relatarErro(e.error ?? e.message, "janela"));
window.addEventListener("unhandledrejection", (e) => relatarErro(e.reason, "promessa"));

import type { Mesa, Papel, Personagem } from "../../tipos";
import { Log } from "../Log";
import { Diario, MesaInfo, Wiki } from "../Lateral";
import type { AbaLateral } from "./comandos";

type Props = {
  mesa: Mesa; papel: Papel; jogadorId: number | null; aba: AbaLateral; setAba: (a: AbaLateral) => void;
  meusNaCronica: number[]; ator: Personagem | null; controla: (p: Personagem) => boolean;
  acao: (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;
};

/** Coluna da direita: Crônica, Diário, Wiki e Mesa (votação, testes, agenda). */
export function LateralMesa({ mesa, papel, jogadorId, aba, setAba, meusNaCronica, ator, controla, acao }: Props) {
  return (
    <aside className="lateral">
      <nav className="abas-lateral" role="tablist" aria-label="Painel">
        {([["cronica", "Crônica"], ["diario", "Diário"], ["wiki", "Wiki"], ["mesa", "Mesa"]] as const).map(([id, nome]) => (
          <button key={id} role="tab" aria-selected={aba === id} className={aba === id ? "ativa" : ""} onClick={() => setAba(id)}>
            {nome}{id === "mesa" && (mesa.votacao?.aberta || mesa.testes.length > 0) ? " •" : ""}
          </button>
        ))}
      </nav>
      {aba === "cronica" && (
        <Log mesa={mesa} entradas={mesa.log} papel={papel} meus={meusNaCronica}
          aoLimpar={papel === "mestre" ? () => {
            if (confirm("Apagar a crônica para todo mundo? O que foi guardado no diário (📌) continua lá.")) acao("DELETE", "/log", undefined);
          } : undefined}
          aoFalar={async (t, o) => { await acao("POST", "/log/falar", { texto: t, ...o }); }}
          aoNarrar={async (t) => { await acao("POST", "/log/narrar", { texto: t }); }}
          aoRolar={async (expressao, motivo, secreto) => {
            await acao("POST", "/rolar", { expressao, motivo, secreto, personagemId: ator && controla(ator) ? ator.id : null });
          }}
          aoDestacar={(id) => acao("POST", "/diario/destacar", { entradaId: id }, "Mandado para o diário")} />
      )}
      {aba === "diario" && <Diario mesa={mesa} papel={papel} chamar={acao} />}
      {aba === "wiki" && <Wiki mesa={mesa} papel={papel} chamar={acao} />}
      {aba === "mesa" && <MesaInfo mesa={mesa} papel={papel} jogadorId={jogadorId} chamar={acao} />}
    </aside>
  );
}

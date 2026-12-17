import type { Mesa, Papel, Personagem } from "../../tipos";
import { Entrar } from "../Entrar";
import { CriarPersonagem } from "../CriarPersonagem";
import { JanelaFicha } from "../ficha/JanelaFicha";
import { JanelaImagem } from "../JanelaImagem";
import type { Modo } from "../Tabuleiro";

type Props = {
  mesa: Mesa; papel: Papel; jogadorId: number | null; atualId: number | null;
  acao: (metodo: string, caminho: string, corpo?: unknown, ok?: string) => Promise<boolean>;
  corAnel: (p: Personagem) => string; controla: (p: Personagem) => boolean;
  meusDados: boolean; setMeusDados: (v: boolean) => void;
  criando: boolean; setCriando: (v: boolean) => void; aoCriado: (nome: string) => void;
  mochilaDe: number | null; setMochilaDe: (id: number | null) => void;
  imagemDe: number | null; setImagemDe: (id: number | null) => void;
  setSelecionadoId: (id: number | null) => void; setModo: (m: Modo) => void;
};

/** Janelas sobre a mesa: meus dados (assumir/soltar herói), criar herói, ficha e trocar o bonequinho. */
export function JanelasPersonagem(o: Props) {
  const { mesa, papel, jogadorId, acao, corAnel, controla } = o;
  const mochila = o.mochilaDe !== null ? mesa.personagens.find((p) => p.id === o.mochilaDe) : undefined;
  const imagem = o.imagemDe !== null ? mesa.personagens.find((x) => x.id === o.imagemDe) : undefined;
  return (
    <>
      {o.meusDados && (
        <Entrar mesa={mesa} papel={papel} jogadorId={jogadorId}
          aoFechar={() => o.setMeusDados(false)}
          aoEntrar={async () => { /* hoje se entra pelo link de convite */ }}
          aoAtualizar={async (d) => { await acao("PUT", "/eu", d, "Salvo"); }}
          aoAssumir={async (pid) => { if (await acao("POST", `/personagens/${pid}/assumir`)) o.setMeusDados(false); }}
          aoSoltar={async (pid) => { await acao("POST", `/personagens/${pid}/soltar`); }}
          aoCriar={papel === "jogador" ? () => { o.setMeusDados(false); o.setCriando(true); } : undefined} />
      )}

      {o.criando && papel === "jogador" && (
        <CriarPersonagem mesa={mesa} cor={mesa.jogadores.find((j) => j.id === jogadorId)?.cor ?? "#3fa34d"}
          aoFechar={() => o.setCriando(false)}
          aoCriar={async (d) => {
            const ok = await acao("POST", "/personagens/meu", d, d.estilo ? `${d.nome} criado! O estilo foi para o mestre aprovar.` : `${d.nome} criado!`);
            if (ok) o.aoCriado(d.nome);
            return ok;
          }} />
      )}

      {mochila && (
        <JanelaFicha mesa={mesa} p={mochila} cor={corAnel(mochila)} mestre={papel === "mestre"} podeMexer={controla(mochila)}
          emCombate={!!mesa.combate?.ativo && mesa.combate.ordem.includes(mochila.id)} chamar={acao}
          aoImagem={controla(mochila) ? () => o.setImagemDe(mochila.id) : undefined}
          aoUsar={(item, c) => { o.setSelecionadoId(mochila.id === o.atualId ? null : mochila.id); o.setModo({ tipo: "item", item, consumivel: c }); }}
          aoFechar={() => o.setMochilaDe(null)} />
      )}
      {imagem && (
        <JanelaImagem p={imagem} cor={corAnel(imagem)} aoFechar={() => o.setImagemDe(null)}
          aoEnviar={async (blob, pose) => {
            const fd = new FormData();
            fd.append("imagem", blob, "bonequinho.png");
            return acao("POST", `/personagens/${imagem.id}/imagem${pose ? `?pose=${pose}` : ""}`, fd,
              pose ? `Pose de ${pose === "golpe" ? "golpe" : pose === "caido" ? "caído" : "magia"} salva` : "Bonequinho trocado");
          }}
          aoRemover={() => acao("DELETE", `/personagens/${imagem.id}/imagem`, undefined, "Voltou ao bonequinho padrão")} />
      )}
    </>
  );
}

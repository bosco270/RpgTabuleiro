// Conversa com o servidor. A identidade (mestre ou jogador) fica
// guardada no navegador, por mesa.

export interface Identidade { mestre?: string; jogadorToken?: string; jogadorId?: number }

const chave = (mesaId: string) => `rpg-tabuleiro:${mesaId}`;

export function lerIdentidade(mesaId: string): Identidade {
  try { return JSON.parse(localStorage.getItem(chave(mesaId)) ?? "{}"); } catch { return {}; }
}

export function salvarIdentidade(mesaId: string, id: Identidade) {
  try { localStorage.setItem(chave(mesaId), JSON.stringify(id)); } catch { /* navegador sem storage */ }
}

/** Mesas que este navegador já abriu, para a tela inicial. */
export function mesasConhecidas(): { id: string; nome: string; mestre: boolean }[] {
  try { return JSON.parse(localStorage.getItem("rpg-tabuleiro:mesas") ?? "[]"); } catch { return []; }
}

export function lembrarMesa(id: string, nome: string, mestre: boolean) {
  const lista = mesasConhecidas().filter((m) => m.id !== id);
  lista.unshift({ id, nome, mestre });
  try { localStorage.setItem("rpg-tabuleiro:mesas", JSON.stringify(lista.slice(0, 12))); } catch { /* ignora */ }
}

export class ErroApi extends Error {}

export async function chamar<T = unknown>(mesaId: string | null, metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (mesaId) {
    const id = lerIdentidade(mesaId);
    if (id.mestre) headers["X-Mestre"] = id.mestre;
    if (id.jogadorToken) headers["X-Jogador"] = id.jogadorToken;
  }
  let body: BodyInit | undefined;
  if (corpo instanceof FormData) body = corpo;
  else if (corpo !== undefined) { headers["Content-Type"] = "application/json"; body = JSON.stringify(corpo); }

  const url = mesaId ? `/api/mesas/${mesaId}${caminho}` : `/api${caminho}`;
  let resp: Response;
  try { resp = await fetch(url, { method: metodo, headers, body }); }
  catch { throw new ErroApi("Sem conexão com o servidor."); }

  const texto = await resp.text();
  const dados = texto ? JSON.parse(texto) : {};
  if (!resp.ok) throw new ErroApi(dados.mensagem ?? `Erro ${resp.status}`);
  return dados as T;
}

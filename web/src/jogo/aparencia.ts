import type { Mesa, Personagem } from "../tipos";

/**
 * A ficha de aparência: cada campo tem sugestões, mas aceita qualquer texto (sandbox).
 * As chaves e os tamanhos máximos são os mesmos do servidor (server/Dominio/Aparencia.cs).
 */
export interface CampoAparencia { chave: string; nome: string; max: number; sugestoes: string[]; dica?: string }

export const CAMPOS_APARENCIA: CampoAparencia[] = [
  { chave: "raca", nome: "Raça", max: 40, sugestoes: ["humano", "elfo", "anão", "halfling", "gnomo", "meio-elfo", "meio-orc", "tiefling", "draconato", "golias", "tabaxi (gato)", "aasimar"] },
  { chave: "genero", nome: "Aparência", max: 30, sugestoes: ["masculina", "feminina", "andrógina"] },
  { chave: "idade", nome: "Idade", max: 30, sugestoes: ["jovem", "adulta", "madura", "idosa"] },
  { chave: "corpo", nome: "Corpo", max: 40, sugestoes: ["magro", "atlético", "musculoso", "robusto", "baixo e largo", "alto e esguio", "gordo"] },
  { chave: "pele", nome: "Pele", max: 40, sugestoes: ["clara", "bronzeada", "morena", "negra", "pálida", "azulada", "acinzentada", "vermelha", "com escamas"] },
  { chave: "cabelo", nome: "Cabelo", max: 60, sugestoes: ["curto castanho", "longo loiro", "longo preto", "trança ruiva", "rabo de cavalo", "moicano", "careca", "grisalho e desgrenhado", "branco e liso", "cacheado volumoso"] },
  { chave: "barba", nome: "Barba", max: 40, sugestoes: ["sem barba", "rala", "curta", "longa", "longa e trançada", "bigode"] },
  { chave: "olhos", nome: "Olhos", max: 40, sugestoes: ["castanhos", "verdes", "azuis", "cinzentos", "dourados", "vermelhos brilhantes", "um olho só (tapa-olho)"] },
  { chave: "roupa", nome: "Roupa", max: 80, dica: "vazio = a armadura equipada",
    sugestoes: ["armadura de placas", "cota de malha", "armadura de couro", "roupa de viajante com capa", "manto de mago com capuz", "veste de sacerdote", "roupa nobre", "trapos remendados", "peles de animal"] },
  { chave: "cores", nome: "Cores principais", max: 60, sugestoes: ["vermelho e dourado", "azul e prata", "verde-musgo e marrom", "preto e roxo", "branco e dourado", "laranja e marrom"] },
  { chave: "atitude", nome: "Atitude", max: 40, sugestoes: ["confiante", "séria", "alegre", "sombria", "nervosa", "arrogante", "gentil"] },
  { chave: "detalhe", nome: "Detalhe marcante", max: 240, dica: "Cicatriz, tatuagem, chapéu, bicho de estimação, joia...",
    sugestoes: ["cicatriz no rosto", "tatuagens tribais nos braços", "um corvo no ombro", "chapéu de aba larga", "tapa-olho", "colar de dentes", "livro preso no cinto"] },
];

const sortear = <T,>(l: T[]) => l[Math.floor(Math.random() * l.length)];

/** Preenche tudo com sugestões aleatórias (o detalhe só às vezes). Mantém o que estiver travado. */
export function sortearAparencia(manter: Record<string, string> = {}): Record<string, string> {
  const r: Record<string, string> = {};
  for (const c of CAMPOS_APARENCIA) {
    if (manter[c.chave]) { r[c.chave] = manter[c.chave]; continue; }
    if (c.chave === "detalhe" && Math.random() < 0.5) continue;
    if (c.chave === "barba" && r.genero === "feminina") { r.barba = "sem barba"; continue; }
    if (c.chave === "roupa") continue; // a roupa vem da armadura equipada, se houver
    r[c.chave] = sortear(c.sugestoes);
  }
  return r;
}

/** O que o personagem leva equipado, pelo nome (arma, mão secundária, armadura). */
function equipado(p: Personagem, mesa: Mesa) {
  const nome = (id?: number | null) => (id != null ? mesa.equipamentos.find((e) => e.id === id)?.nome : undefined);
  return { arma: nome(p.armaId), secundaria: nome(p.secundariaId), armadura: nome(p.armaduraId) };
}

/**
 * A descrição que vai no fim do texto para a IA: nome, aparência, roupa, o que leva nas mãos e a história.
 * Sem aparência preenchida, volta só nome, classe e história (como antes).
 */
export function descreverPersonagem(p: Personagem, mesa: Mesa, classe: string): string {
  const a = p.aparencia ?? {};
  const eq = equipado(p, mesa);
  const l: string[] = [`Nome: ${p.nome}${classe ? ` (${classe})` : ""}.`];
  const quem = [a.raca, a.genero && `aparência ${a.genero}`, a.idade && `idade ${a.idade}`].filter(Boolean).join(", ");
  if (quem) l.push(`Quem é: ${quem}.`);
  const corpo = [a.corpo && `corpo ${a.corpo}`, a.pele && `pele ${a.pele}`, a.olhos && `olhos ${a.olhos}`].filter(Boolean).join(", ");
  if (corpo) l.push(`Corpo: ${corpo}.`);
  // "longa e trançada" sozinho não diz que é barba
  const barba = a.barba && (/barba|bigode/i.test(a.barba) ? a.barba : `barba ${a.barba}`);
  const cabeca = [a.cabelo && `cabelo ${a.cabelo}`, barba].filter(Boolean).join(", ");
  if (cabeca) l.push(`Cabelo e rosto: ${cabeca}.`);
  const roupa = a.roupa || eq.armadura;
  if (roupa) l.push(`Roupa: ${roupa}.`);
  const maos = [eq.arma && `${eq.arma} na mão principal`, eq.secundaria && `${eq.secundaria} na outra mão`].filter(Boolean).join(", ");
  if (maos) l.push(`Nas mãos: ${maos}.`);
  if (a.cores) l.push(`Cores principais: ${a.cores}.`);
  if (a.atitude) l.push(`Atitude: ${a.atitude}.`);
  if (a.detalhe) l.push(`Detalhe marcante: ${a.detalhe}.`);
  if (p.historia?.trim()) l.push(`História (só para inspirar, não desenhe cenas): ${p.historia.trim()}`);
  return l.join("\n");
}

/** Para quem ainda não tem personagem na mesa (convite): os campos para preencher à mão. */
export const DESCRICAO_EM_BRANCO = [
  "Nome: [nome do personagem]",
  "Quem é: [raça, aparência masculina/feminina, idade]",
  "Corpo: [magro, atlético, robusto...; cor da pele; cor dos olhos]",
  "Cabelo e rosto: [cabelo, barba]",
  "Roupa: [armadura, manto, roupa de viajante...]",
  "Nas mãos: [arma e, se tiver, escudo ou tocha]",
  "Cores principais: [duas ou três cores]",
  "Atitude: [confiante, sombria, alegre...]",
  "Detalhe marcante: [cicatriz, chapéu, bicho de estimação...]",
].join("\n");

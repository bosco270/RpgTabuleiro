// =============================================================
//  Gerador rápido de NPC: tabelas nossas (nada copiado de livro).
//  O mestre rola, troca uma linha de cada vez e salva no wiki já
//  escondido dos jogadores. O texto do verbete é o que os heróis
//  veem quando conhecem o NPC; o segredo guarda o que ele quer,
//  o que esconde e o gancho para a aventura.
// =============================================================

export type Genero = "m" | "f";
export type Povo = "humano" | "anao" | "elfo" | "halfling" | "meio-orc" | "gnomo" | "tiefling";

export const POVOS: [Povo, string, string][] = [
  // id, masculino, feminino
  ["humano", "humano", "humana"], ["anao", "anão", "anã"], ["elfo", "elfo", "elfa"], ["halfling", "halfling", "halfling"],
  ["meio-orc", "meio-orc", "meio-orc"], ["gnomo", "gnomo", "gnoma"], ["tiefling", "tiefling", "tiefling"],
];

const NOMES: Record<Povo, Record<Genero, string[]>> = {
  humano: {
    m: ["Bento", "Tomé", "Gaspar", "Rodrigo", "Afonso", "Lázaro", "Vicente", "Duarte", "Martim", "Simão", "Ivo", "Fausto"],
    f: ["Inês", "Leonor", "Beatriz", "Brites", "Catarina", "Mécia", "Joana", "Urraca", "Teresa", "Violante", "Aurora", "Graça"],
  },
  anao: {
    m: ["Durgo", "Brannok", "Gundar", "Hrolm", "Torvik", "Kazdur", "Morgrim", "Dalgren", "Barúk", "Thorgo"],
    f: ["Hilda", "Brunna", "Dagna", "Thora", "Gerda", "Rangrid", "Ilsa", "Kettra", "Sigrun", "Bera"],
  },
  elfo: {
    m: ["Aelion", "Sylvar", "Ithral", "Faelan", "Caelir", "Nimeron", "Elaris", "Thalien", "Orveth", "Luthis"],
    f: ["Lyriel", "Naeris", "Sariel", "Elowen", "Ilythra", "Aerin", "Miriel", "Faylen", "Tessaly", "Vaelia"],
  },
  halfling: {
    m: ["Milo", "Bartô", "Pimpo", "Nilo", "Teco", "Juca", "Quico", "Tadeu", "Lino", "Zeca"],
    f: ["Rosinha", "Marieta", "Lila", "Pupi", "Belinha", "Dora", "Cotinha", "Nina", "Tetê", "Florinda"],
  },
  "meio-orc": {
    m: ["Gorash", "Brug", "Krom", "Durza", "Thokk", "Margash", "Urzol", "Grenk", "Volgar", "Hruk"],
    f: ["Ruga", "Shara", "Ghora", "Brakka", "Vonna", "Ursha", "Kesh", "Murra", "Dashka", "Yrna"],
  },
  gnomo: {
    m: ["Tibério", "Fennick", "Zook", "Pimbel", "Quirino", "Nackle", "Bolívar", "Fizo", "Tobble", "Wendel"],
    f: ["Fizzy", "Bimba", "Nissa", "Tilda", "Quila", "Zinnia", "Pepita", "Lollia", "Mabbel", "Trixa"],
  },
  tiefling: {
    m: ["Malakar", "Azrael", "Kallias", "Mordai", "Vexar", "Sombrio", "Ezequiel", "Damastor", "Iravel", "Xandor"],
    f: ["Nyxa", "Zaria", "Morrigan", "Vesper", "Kalista", "Seraphine", "Ruína", "Lamenta", "Esmera", "Tessaria"],
  },
};

/** Apelido ou sobrenome (metade dos NPCs ganha um). */
const EPITETOS = [
  "da Ponte Velha", "Mão-Leve", "do Moinho", "Pé-de-Vento", "Olho-Torto", "de Vale Fundo", "Sete-Dedos", "da Encruzilhada",
  "Ferro-Velho", "do Porto", "Meia-Lua", "Cinzas", "Corvo", "da Colina", "Sal-Grosso", "Quebra-Ossos", "Fala-Mansa", "do Brejo",
];

/** Ocupação: [masculino, feminino]. */
const OCUPACOES: [string, string][] = [
  ["ferreiro", "ferreira"], ["taverneiro", "taverneira"], ["guarda da cidade", "guarda da cidade"], ["mercador", "mercadora"],
  ["sacerdote", "sacerdotisa"], ["caçador", "caçadora"], ["pescador", "pescadora"], ["curandeiro", "curandeira"],
  ["ladrão", "ladra"], ["bardo", "barda"], ["mineiro", "mineira"], ["fazendeiro", "fazendeira"], ["moleiro", "moleira"],
  ["coveiro", "coveira"], ["escriba", "escriba"], ["mensageiro", "mensageira"], ["veterano de guerra", "veterana de guerra"],
  ["alquimista", "alquimista"], ["contrabandista", "contrabandista"], ["pastor", "pastora"], ["carpinteiro", "carpinteira"],
  ["cozinheiro", "cozinheira"], ["barqueiro", "barqueira"], ["nobre falido", "nobre falida"], ["cartógrafo", "cartógrafa"],
  ["domador de feras", "domadora de feras"], ["artesão", "artesã"], ["mendigo", "mendiga"], ["cobrador de impostos", "cobradora de impostos"],
  ["aprendiz de mago", "aprendiz de maga"], ["caçador de recompensas", "caçadora de recompensas"], ["vidente de feira", "vidente de feira"],
];

const APARENCIAS = [
  "Tem uma cicatriz que corta a sobrancelha", "Usa um tapa-olho de couro gasto", "Tem olhos de cores diferentes",
  "Anda com uma bengala de madeira escura", "Tem as mãos sempre sujas de tinta", "Cheira a fumaça e ervas",
  "Usa roupas finas, mas cheias de remendos", "Tem uma tatuagem de serpente no pescoço", "Tem o cabelo trançado com contas de osso",
  "Falta um dedo na mão esquerda", "Tem a pele marcada de sol e sal", "Usa um chapéu largo com uma pena quebrada",
  "Tem um dente de ouro que brilha quando sorri", "Carrega um gato magro no ombro", "Tem sardas pelo rosto inteiro",
  "Usa um amuleto que nunca tira do peito", "Tem a voz rouca de quem grita muito", "Tem olheiras fundas de quem não dorme",
  "Tem uma queimadura antiga no braço", "Usa luvas mesmo no calor", "Tem o nariz torto de tanto apanhar",
  "Tem um sorriso largo e muito branco", "Só veste roupas pretas", "Tem cabelos brancos, apesar de jovem",
  "Tem as orelhas cheias de argolas", "Carrega uma mochila maior que o próprio corpo", "Tem um olhar que não para quieto",
  "Usa um colar de dentes de lobo", "Tem as unhas pintadas de preto", "Manca da perna direita",
];

const JEITOS = [
  "Fala baixo e olha para os lados o tempo todo", "Ri das próprias piadas antes de terminar", "Responde pergunta com outra pergunta",
  "Conta moedas enquanto conversa", "Chama todo mundo de \"meu bem\"", "Desconfia de quem é de fora",
  "Promete demais e cumpre de menos", "Fala de si na terceira pessoa", "Interrompe quem está falando",
  "Cita provérbios que ninguém conhece", "Só olha nos olhos de quem paga", "Assobia quando fica sem graça",
  "Pede desculpas por tudo", "Nunca diz o próprio nome de primeira", "Exagera cada história que conta",
  "Fala com animais como se fossem gente", "Tem medo de magia e faz o sinal de proteção", "Troca fofocas por favores",
  "Fala pouco, mas escuta tudo", "Trata os heróis como velhos amigos", "Pechincha até o último cobre",
  "Bebe mais do que devia", "Se ofende com facilidade", "Ri alto e bate nas costas de quem está perto",
  "Fala rápido e se enrola nas palavras", "Lembra o nome de todo mundo que conhece", "Reza baixinho antes de cada decisão",
  "Mente mal: a orelha fica vermelha",
];

/** Completa "Quer ...". */
const DESEJOS = [
  "juntar dinheiro para sair da cidade", "vingar a morte do irmão", "reaver uma herança roubada",
  "entrar para a guilda dos mercadores", "achar o pai que sumiu na estrada", "provar que não é covarde",
  "pagar uma dívida antes do fim do mês", "casar com alguém muito acima do seu nível", "ver o mar pelo menos uma vez",
  "esconder o que fez na última guerra", "reabrir a mina fechada", "limpar o nome da família", "ganhar o torneio da colheita",
  "aprender a ler", "se livrar de um chefe que explora todo mundo", "achar a cura para a filha doente", "ficar em paz, longe de confusão",
  "recuperar o livro que emprestou a um mago", "derrubar o prefeito", "ter o nome cantado nas tavernas",
  "proteger a vila a qualquer preço",
];

const SEGREDOS = [
  "Deve uma fortuna à guilda dos ladrões", "Espiona para um nobre rival", "Roubou o que vende",
  "É procurado em outra cidade, com outro nome", "Viu o crime que todos dizem que foi acidente", "Tem sangue nobre e esconde isso",
  "Faz parte de um culto que se reúne num porão", "Já foi da quadrilha que hoje ataca a estrada",
  "Envenenou alguém há anos e ninguém descobriu", "Esconde um mapa costurado no casaco", "Tem um filho que ninguém sabe que existe",
  "Vende informações para os dois lados", "Vira lobo nas noites de lua cheia", "Fez um pacto com algo que mora no fundo do poço",
  "Está sendo chantageado pelo dono da taverna", "Sabe a entrada secreta do castelo", "Trocou de lugar com o irmão gêmeo",
  "Guarda o ouro da vila e já gastou metade", "Não é quem diz ser: o verdadeiro morreu na estrada",
  "Ouve a voz de alguém que já morreu", "Esconde um fugitivo em casa", "Foi quem abriu o portão na noite do ataque",
];

const GANCHOS = [
  "Pede ajuda para achar uma carga que sumiu na floresta", "Oferece um mapa em troca de escolta até a próxima cidade",
  "Precisa que alguém entregue uma carta sem abrir", "Quer que os heróis assustem um cobrador",
  "Ouviu barulhos no cemitério e paga para investigar", "Perdeu a chave de um baú que não pode abrir sozinho",
  "Contrata guarda-costas para uma noite só", "Pede para resgatar o animal que os bandidos levaram",
  "Desafia o mais forte do grupo para uma queda de braço valendo dinheiro", "Vende uma relíquia que parece falsa (será?)",
  "Pede que os heróis falem a seu favor num julgamento", "Precisa de alguém que traga ervas do pântano",
  "Avisa sobre uma emboscada na estrada, e sabe demais sobre ela", "Implora que levem uma criança até os parentes",
  "Quer comprar algo que um dos heróis carrega", "Paga bem para recuperar um diário roubado",
  "Pede ajuda para expulsar um espírito da casa", "Oferece abrigo, mas cobra um favor no dia seguinte",
];

export type Npc = {
  genero: Genero; povo: Povo; nome: string; ocupacao: string; aparencia: string; jeito: string;
  desejo: string; segredo: string; gancho: string;
};
export type CampoNpc = "nome" | "ocupacao" | "aparencia" | "jeito" | "desejo" | "segredo" | "gancho";

const sortear = <T,>(lista: T[], menos?: T): T => {
  const opcoes = lista.length > 1 && menos !== undefined ? lista.filter((x) => x !== menos) : lista;
  return opcoes[Math.floor(Math.random() * opcoes.length)];
};

function nomeDe(povo: Povo, genero: Genero, menos?: string): string {
  const base = sortear(NOMES[povo][genero]);
  const nome = Math.random() < 0.5 ? `${base} ${sortear(EPITETOS)}` : base;
  return nome === menos ? nomeDe(povo, genero) : nome;
}

/** Um NPC novo. Gênero e povo vêm da escolha do mestre ou do sorteio. */
export function gerarNpc(genero?: Genero | "", povo?: Povo | ""): Npc {
  const g: Genero = genero || (Math.random() < 0.5 ? "m" : "f");
  // humanos aparecem mais (metade das vezes), como numa vila qualquer
  const p: Povo = povo || (Math.random() < 0.5 ? "humano" : sortear(POVOS.map(([id]) => id).filter((x) => x !== "humano")));
  const oc = sortear(OCUPACOES);
  return {
    genero: g, povo: p, nome: nomeDe(p, g), ocupacao: g === "m" ? oc[0] : oc[1],
    aparencia: sortear(APARENCIAS), jeito: sortear(JEITOS), desejo: sortear(DESEJOS), segredo: sortear(SEGREDOS), gancho: sortear(GANCHOS),
  };
}

/** Rola só uma linha de novo (sem repetir a que estava). */
export function rolarCampo(n: Npc, campo: CampoNpc): Npc {
  switch (campo) {
    case "nome": return { ...n, nome: nomeDe(n.povo, n.genero, n.nome) };
    case "ocupacao": {
      const atual = OCUPACOES.find((o) => o.includes(n.ocupacao));
      const oc = sortear(OCUPACOES, atual);
      return { ...n, ocupacao: n.genero === "m" ? oc[0] : oc[1] };
    }
    case "aparencia": return { ...n, aparencia: sortear(APARENCIAS, n.aparencia) };
    case "jeito": return { ...n, jeito: sortear(JEITOS, n.jeito) };
    case "desejo": return { ...n, desejo: sortear(DESEJOS, n.desejo) };
    case "segredo": return { ...n, segredo: sortear(SEGREDOS, n.segredo) };
    case "gancho": return { ...n, gancho: sortear(GANCHOS, n.gancho) };
  }
}

export const nomePovo = (n: Pick<Npc, "povo" | "genero">) => {
  const p = POVOS.find(([id]) => id === n.povo)!;
  return n.genero === "m" ? p[1] : p[2];
};

const maiuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** O verbete do wiki: o texto é o que os heróis veem ao conhecer; o segredo é só do mestre. */
export function npcParaVerbete(n: Npc) {
  return {
    tipo: "npc", nome: n.nome, imagem: null, visivel: false,
    texto: `${maiuscula(n.ocupacao)}, ${nomePovo(n)}. ${n.aparencia}. ${n.jeito}.`,
    segredo: `Quer ${n.desejo}.\nSegredo: ${n.segredo}.\nGancho: ${n.gancho}.`,
  };
}

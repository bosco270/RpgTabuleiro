// Formato do estado que o servidor manda (Infra/Visao.cs).

export type Atributo = "For" | "Des" | "Con" | "Int";
/** No sistema D&D são 6 atributos. */
export type AtributoDnd = Atributo | "Sab" | "Car";
export type Sistema = "legado" | "dnd";

/** Ficha do sistema D&D (valores na escala do D&D: 10 = comum). */
export interface FichaDnd {
  for: number; des: number; con: number; int: number; sab: number; car: number;
  vidaMax: number; ca: number; deslocamento: number; atributoMagia: AtributoDnd; resistencias: AtributoDnd[];
  espacos: number[]; espacosUsados: number[]; dadoVida: number; dadosVidaUsados: number; pontosAtributoUsados?: number;
  /** Usos gastos das skills com limite por descanso (id da skill → quantos). */
  usosGastos?: Record<string, number>;
  /** Como os espaços de magia crescem: escritos à mão ou pela tabela do tipo de conjurador. */
  conjurador?: "manual" | "completo" | "meio" | "nenhum";
  /** Ataque extra: 0 nenhum; 1 = +1 no nível 5; 2 = também no 11; 3 = também no 20. */
  ataquesExtras?: number;
  sucessos: number; falhas: number; estabilizado: boolean; morto: boolean;
}

/** Números do D&D calculados pelo servidor (só quando a mesa está no D&D). */
export interface CalcDnd {
  prof: number; ca: number; cd: number; acertoMagia: number; acertoArma: number; iniciativa: number;
  mods: Record<AtributoDnd, number>; resist: Record<AtributoDnd, number>; caido: boolean;
  /** Pontos de atributo para distribuir (ganha 2 nos níveis 4, 8, 12, 16 e 19). */
  pontosLivres?: number; sintonizados?: number;
  /** Ataques com arma por ação (1 + ataque extra). */
  ataquesPorAcao?: number;
}
/** No D&D o Amuleto é qualquer item mágico; o Escudo vai na mão livre. */
export type TipoEquipamento = "Arma" | "Armadura" | "Amuleto" | "Escudo";
export type PropriedadeArma = "acuidade" | "leve" | "pesada" | "duasMaos" | "alcance";
export type Raridade = "comum" | "incomum" | "raro" | "muitoRaro" | "lendario";
export type CategoriaSkill = "Dano" | "Cura" | "Buff" | "Teleporte" | "Invocacao";
export type FormatoArea = "Alvo" | "Raio" | "Linha" | "Cone" | "Livre";
export type AlvoPermitido = "Inimigos" | "Aliados" | "Todos" | "Proprio";

export interface Pos { x: number; y: number }

/** Objeto do cenário numa casa (tipo: pedra, arvore, muro, barril, cerca, arbusto, buraco, agua). */
export interface ObjetoMapa { x: number; y: number; tipo: string }

export interface Superficie { x: number; y: number; tipo: string; rodadas: number }

export interface MapaSalvo { id: number; nome: string; salvoEm: string; mapa: Mapa }

export interface Mapa {
  largura: number;
  altura: number;
  imagemFundo: string | null;
  /** Só na tela: quantas vezes 90° este mapa foi girado para desenhar (a imagem de fundo gira junto). */
  giro?: number;
  obstaculos: ObjetoMapa[];
  clima: string;
  nevoa: boolean;
  /** Densidade da névoa: fraca (8 casas de visão), média (6) ou forte (4). "fina"/"densa" são nomes antigos. */
  nevoaDensidade?: "fraca" | "media" | "forte" | "fina" | "densa";
  /** Casas que o mestre revelou na mão (sempre à vista). */
  reveladas: Pos[];
  superficies: Superficie[];
  saques?: Saque[];
}

/** Saquinho no chão com o que um inimigo tinha na mochila. */
export interface Saque { id: number; x: number; y: number; ouro: number; itens: ItemInventario[]; de: string }

export interface LinhaResumo {
  personagemId: number; nome: string; cor: string; npc: boolean; caiu: boolean;
  dano: number; recebido: number; cura: number; abates: number; xp: number;
}
export interface ResumoCombate {
  id: number; vitoria: boolean | null; rodadas: number; fim: string;
  linhas: LinhaResumo[]; destaque: string; saques: string[];
}

export interface Jogador { id: number; nome: string; cor: string; skin: string }

export interface Calc {
  vidaMax: number; movimento: number; xpProximo: number; xpRecompensa: number;
}

export interface ItemInventario { id: number; tipo: "equipamento" | "consumivel"; refId: number; quantidade: number }

export interface Limites {
  nivelMaximo: number; itemBonusMax: number; itemBonusTotalMax: number; armaduraMax: number;
  armaDadosMax: number; armaFacesMax: number; armaAlcanceMax: number;
  skillDadosMax: number; skillFacesMax: number; skillAlcanceMax: number; skillRaioMax: number; skillConeMax: number;
  buffValorMax: number; buffDuracaoMax: number;
}

export interface Personagem {
  /** Tamanho em casas de lado: 1 (pequeno/médio), 2 (grande), 3 (enorme), 4 (imenso). x/y é a casa de cima à esquerda. */
  tamanho?: number;
  id: number; nome: string; classe: string; cor: string; npc: boolean; jogadorId: number | null;
  /** Vida temporária (escudo), some no fim do combate. */
  vidaTemp?: number;
  /** Lado no combate (null = padrão: herói em Heróis, NPC em Inimigos). */
  lado?: string | null;
  /** Jogador que criou este herói pelo convite. */
  criadoPor?: number | null;
  historia: string; imagem: string | null;
  /** Como o personagem é (raça, cabelo, roupa...): chaves em jogo/aparencia.ts. NPC: só o mestre recebe. */
  aparencia?: Record<string, string>;
  /** Personalidade e origem (traços, ideal, vínculo, defeito, antecedente, idiomas). */
  detalhes?: Record<string, string>;
  /** Anotações: só chegam para o dono e o mestre (null para os outros). */
  anotacoes?: string | null;
  /** Poses opcionais: na hora do golpe e na hora de conjurar. */
  imagemGolpe?: string | null; imagemCast?: string | null;
  /** Pose "caído", mostrada a 0 de vida. */
  imagemCaido?: string | null;
  level: number; xp: number; ouro: number; inventario: ItemInventario[];
  vidaAtual: number; x: number | null; y: number | null;
  armaId: number | null; armaduraId: number | null; amuletoId: number | null; skillIds: number[];
  dnd: FichaDnd;
  /** D&D: mão secundária (escudo ou arma leve) e itens mágicos em uso. */
  secundariaId?: number | null; magicosIds?: number[];
  /** Números calculados da ficha D&D (CA, CD, acertos, modificadores...). */
  dnd2: CalcDnd;
  /** Criatura invocada: por quem e quantos turnos ainda fica (0 = até o fim do combate). */
  invocadoPor?: number | null; invocacaoTurnos?: number;
  calc: Calc;
}

export interface Skill {
  id: number; nome: string; historia: string; categoria: CategoriaSkill; formato: FormatoArea;
  alcance: number; tamanhoArea: number; quantidade: number; faces: number; atributo: Atributo;
  afeta: AlvoPermitido; duracaoBuff: number; som: string; condicao: string; superficie: string;
  /** Visual próprio: cor (#rrggbb) e o que voa (bola, flecha, raio, nenhum). Vazio = o do elemento. */
  visualCor?: string | null; visualForma?: string | null;
  /** Só no ataque contra a CA: rola com vantagem (golpe habilidoso) ou desvantagem. */
  rolagem?: "" | "vantagem" | "desvantagem";
  /** Cura: "" cura, "escudo" (vida temporária), "limpar" (tira condições ruins), "reviver" (quem morreu). */
  modoCura?: "" | "escudo" | "limpar" | "reviver";
  /** Dano: % do dano que volta como cura para quem usou; empurra (+) ou puxa (−) em casas; projéteis num alvo. */
  rouboVida?: number; empurrar?: number; projeteis?: number; espalhar?: boolean;
  /** Ícone da skill (sem fundo), no card e na barra. */
  imagem?: string | null;
  /** Invocação: criatura do bestiário que aparece. */
  modeloId?: number | null; modeloNome?: string | null;
  /** Formato Livre: casas relativas a quem usa, desenhadas olhando para cima (girar conforme a mira). */
  hitbox?: Pos[];
  /** Rodadas que a superfície deixada fica no chão (0 = padrão). */
  duracaoSuperficie?: number;
  /** Turnos da condição nos atingidos (0 = o padrão da condição). */
  duracaoCondicao?: number;
  /** "dnd". Skills antigas do Legado ("legado") ficam guardadas, mas escondidas. */
  sistema?: Sistema;
  /** D&D: gasta a ação ou a ação bônus. */
  uso?: "acao" | "bonus";
  /** D&D: 0 = truque; 1 a 9 gasta espaço de magia. */
  nivelMagia?: number;
  /** D&D: ataque contra a CA, resistência do alvo ou acerta sempre. */
  teste?: "ataque" | "resistencia" | "nenhum";
  resistencia?: AtributoDnd;
  metadeSePassar?: boolean;
  somaModificador?: boolean;
  /** Bate com a arma equipada: dado, atributo, bônus mágico e (num alvo só) alcance vêm da arma. */
  usaArma?: boolean;
  /** Jogadores podem escolher na criação do herói. */
  naCriacao?: boolean;
  /** Proposta de um jogador esperando o mestre (ninguém usa nem aprende até ele aprovar). */
  proposta?: boolean; propostaPor?: number | null; propostaPara?: number | null;
  /** D&D: usos por descanso (0 = sem esse limite). */
  usosPorDescanso?: number;
  /** D&D: em qual descanso os usos voltam. */
  voltaNoDescanso?: "curto" | "longo";
  /** D&D: exige concentração (uma por vez; dano pode quebrar). */
  concentracao?: boolean;
  /** D&D, buff: o que ele mexe ("" = o atributo). */
  buffEm?: BuffEm;
}

export interface Equipamento {
  id: number; nome: string; descricao: string; tipo: TipoEquipamento;
  /** Imagem do item (opcional). */
  imagem?: string | null;
  /** Arma: maestria (derrubar, empurrar, atrasar, enfraquecer, atormentar, raspao, trespassar, corteDuplo). */
  maestria?: string | null;
  quantidade: number; faces: number; alcance: number; atributo: Atributo; armadura: number;
  bonusFor: number; bonusDes: number; bonusCon: number; bonusInt: number;
  bonusSab?: number; bonusCar?: number;
  // D&D
  propriedades?: PropriedadeArma[]; bonusMagico?: number;
  tipoArmadura?: "" | "leve" | "media" | "pesada"; caBase?: number;
  raridade?: Raridade; sintonizacao?: boolean; bonusCa?: number; bonusResistencia?: number;
  /** Jogadores podem escolher na criação do herói. */
  naCriacao?: boolean;
}

/** em: "" = atributo, "ca", "acerto" ou "dano" (valor d faces; faces 1 = fixo). */
export interface Buff { nome: string; atributo: Atributo; valor: number; turnosRestantes: number; aplicadoPor: string; em?: BuffEm; faces?: number }
export type BuffEm = "" | "ca" | "acerto" | "dano";

export interface Condicao { tipo: string; turnos: number }

export interface EstadoCombatente {
  iniciativa: number; movimentoRestante: number; buffs: Buff[]; condicoes: Condicao[];
  /** D&D: a skill de concentração que ele mantém. */
  concentrando?: { skillId: number; nome: string } | null;
  /** D&D: o que já gastou neste turno. */
  acaoUsada?: boolean; bonusUsada?: boolean; reacaoUsada?: boolean; atacou?: boolean;
  /** D&D: ataques com arma já feitos nesta ação (ataque extra). */
  ataquesFeitos?: number;
  /** D&D: vantagem/desvantagem dada pelo mestre para a próxima rolagem. */
  proximaRolagem?: "" | "vantagem" | "desvantagem";
}

export interface Combate {
  ativo: boolean; rodada: number; ordem: number[]; indice: number; atualId: number | null; turnoComecouEm: string;
  estados: Record<string, EstadoCombatente>;
}

export interface Rolagem {
  rotulo: string; quantidade: number; faces: number; piso: number;
  naturais: number[]; finais: number[]; bonus: number; total: number; skin: string;
  somaDados: number; critico: boolean; usouPiso: boolean;
}

export interface EntradaLog {
  id: number; rodada: number; tipo: string; texto: string; autor: string | null; cor: string | null;
  rolagens: Rolagem[]; som: string; quando: string; privado?: boolean; personagemId?: number | null;
  /** Linha de uma revelação: clicar reabre o que foi mostrado. */
  revelacaoId?: number | null;
  /** Movimento: casas por onde passou (o boneco anda por elas). */
  caminho?: Pos[] | null;
  /** Roteiro para a tela animar a ação (bote, pose, efeito nas casas, números). */
  animacao?: Animacao | null;
}

export interface Animacao {
  tipo: "ataque" | "skill" | "item" | "oportunidade" | string;
  autorId: number; de: Pos | null; casas: Pos[]; elemento: string; pose: "golpe" | "cast" | string;
  /** Mudança de vida por personagem: negativo = dano, positivo = cura. */
  vida: Record<string, number>;
  critico?: boolean;
  /** Visual próprio da skill (cor e o que voa). */
  cor?: string | null; forma?: string | null;
  /** Vários projéteis: a casa de cada um, na ordem. */
  projeteis?: Pos[];
  /** D&D: quem foi errado e quem passou na resistência. */
  errou?: number[]; resistiu?: number[];
}

export interface Mesa {
  /** Segredo do link de convite (só o mestre recebe). */
  codigoConvite?: string | null;
  id: string; nome: string; skinMestre: string; mapa: Mapa;
  /** Névoa ligada: casas que os heróis enxergam agora, juntos (o servidor calcula). */
  visiveis?: Pos[] | null;
  /** D&D: dados de dano e cura nunca rolam menos que a metade ("" = desligada). */
  sorteSuave?: "" | "herois" | "todos";
  /** Maestria de armas ligada (cada arma usa o efeito dela ao acertar). */
  maestriaArmas?: boolean;
  jogadores: Jogador[]; personagens: Personagem[]; skills: Skill[]; equipamentos: Equipamento[];
  combate: Combate | null; log: EntradaLog[]; limites: Limites;
  resumo: ResumoCombate | null;
  /** Só o mestre: quantas ações de combate dá para desfazer e qual é a última. */
  desfazer?: { quantos: number; ultima: string } | null;
  cena: "tabuleiro" | "jornada";
  jornada: Jornada;
  diario: PaginaDiario[];
  wiki: Verbete[];
  /** Revelações recentes que eu posso ver (abertas e fechadas). A aberta mais nova aparece na tela. */
  revelacoes: Revelacao[];
  /** Só o mestre: o baú de eventos preparados. */
  bau?: EventoBau[] | null;
  ambiente: string;
  /** Só o mestre: o caderno (tópicos com notas). */
  topicos?: TopicoNotas[] | null;
  /** Lados do combate criados pelo mestre, além de Heróis e Inimigos. */
  lados?: Lado[];
  /** A loja (os jogadores só recebem quando ela está aberta). */
  loja?: { aberta: boolean; nome: string; itens: ItemLoja[] } | null;
  /** Só o mestre: mapas de batalha guardados. */
  mapasSalvos?: MapaSalvo[] | null;
  /** Jogadores podem propor skills para os próprios personagens. */
  jogadoresPropoem?: boolean;
  /** Jogadores criam o próprio herói pelo convite. */
  jogadoresCriam?: boolean;
  /** D&D: arquétipos opcionais (só o mestre recebe). */
  arquetipos?: Arquetipo[] | null;
  consumiveis: Consumivel[];
  testes: PedidoTeste[];
  modelos: Personagem[] | null;
  encontros: { id: number; nome: string; inimigos: number; largura: number; altura: number; temSaque?: boolean }[] | null;
  votacao: Votacao | null;
  tempoTurno: number;
  agenda: Agenda;
  efeitos: {
    condicoes: Record<string, { nome: string; emoji: string; turnos: number; ruim: boolean; descricao: string }>;
    superficies: Record<string, { nome: string; emoji: string; condicao: string | null; rodadas: number; dificil?: boolean }>;
    objetos: Record<string, { nome: string; emoji: string; bloqueiaPasso: boolean; bloqueiaVisao: boolean; descricao: string }>;
  };
}

export interface Marcador {
  id: number; tipo: string; nome: string; x: number; y: number; rastro: { x: number; y: number }[];
  /** Não se arrasta (cidades, marcos). */
  fixo?: boolean;
  /** Só o mestre: o lugar (mapa) que este marcador abre. */
  levaA?: number | null;
}
/** O mapa onde o grupo está agora (o do mundo ou um lugar dentro dele). */
export interface Jornada {
  id: number; nome: string; imagemMapa: string | null; mostrarRastro: boolean; marcadores: Marcador[];
  /** Lugares abertos a partir do mundo, em ordem (vazio = no mapa do mundo). */
  caminho: { id: number; nome: string }[];
  /** Nome do mapa do mundo (o primeiro do caminho). */
  mundo?: string;
  /** Só o mestre: todos os lugares preparados. */
  lugares?: { id: number; nome: string; tem: boolean }[] | null;
  /** Só o mestre, dentro de um lugar: o tabuleiro preparado para ele (mapa salvo ou encontro). */
  tabuleiro?: { tipo: "mapa" | "encontro"; id: number; nome: string | null } | null;
}
export interface Comentario { autor: string; cor: string | null; texto: string; quando: string }
export interface PaginaDiario { id: number; titulo: string; data: string; texto: string; destaques: string[]; comentarios: Comentario[]; arquivada: boolean }
export interface Verbete { id: number; tipo: string; nome: string; imagem: string | null; texto: string; segredo: string; visivel: boolean }
/** Evento do baú do mestre: preparado antes e revelado com um play. */
export interface EventoBau {
  id: number; titulo: string; texto: string; imagem: string | null; opcoes: string[]; criadoEm: string; revelacoes: { quando: string; para: string; respostas: string[] }[];
  /** Card de item: o item revelado junto e o botão que o entrega (nulo = o mestre entrega na mão). */
  itemTipo?: "equipamento" | "consumivel" | null; itemId?: number | null; botaoItem?: number | null;
}
export interface Revelacao {
  id: number; titulo: string; texto: string; imagem: string | null; para: number[];
  /** Botões de escolha do evento e quem já escolheu (jogador → botão). O jogador só recebe a própria resposta. */
  eventoId?: number | null; opcoes?: string[]; respostas?: Record<string, number>;
  /** Aberta = ainda vale escolher; o mestre fecha com "Fechar para todos". */
  aberta: boolean; quando: string;
  /** Card de item e com quem ele ficou (nome do herói). */
  itemTipo?: "equipamento" | "consumivel" | null; itemId?: number | null; botaoItem?: number | null; itemCom?: string | null;
}
export interface Consumivel {
  id: number; nome: string; descricao: string; efeito: "Cura" | "Dano" | "Buff" | "Remedio" | "Livro" | "Pergaminho";
  /** Imagem do item (opcional). */
  imagem?: string | null;
  /** Livro de habilidade: a skill que ele ensina. */
  skillId?: number | null;
  quantidade: number; faces: number; alcance: number; raio: number; atributo: Atributo; valor: number; duracao: number;
  condicao: string; superficie: string;
  // D&D
  bonusFixo?: number; uso?: "acao" | "bonus"; cd?: number; resistencia?: AtributoDnd; metadeSePassar?: boolean;
}
export interface PedidoTeste {
  id: number; atributo: Atributo; dificuldade: number; motivo: string; pendentes: number[];
  /** Condição que pega em quem falha, e por quantos turnos (0 = a duração de sempre). */
  condicaoFalha?: string | null; turnosCondicao?: number;
}
export interface Votacao { id: number; pergunta: string; opcoes: string[]; votos: Record<string, number>; aberta: boolean }
export interface Agenda { quando: string | null; observacao: string; presencas: Record<string, string> }

export type Papel = "mestre" | "jogador" | "visitante";

/** Arquétipo do D&D: referência opcional para montar personagens. Aplicar preenche a ficha uma vez; nada fica preso. */
export interface Arquetipo {
  id: number; nome: string; descricao: string; dadoVida: number;
  /** Estilo montado por um jogador, esperando o mestre aprovar. */
  proposta?: boolean; propostaPor?: number | null; propostaPara?: number | null;
  resistencias: AtributoDnd[];
  /** Os seis atributos do mais importante para o menos (a matriz padrão vai nessa ordem). */
  prioridade: AtributoDnd[];
  atributoMagia: AtributoDnd;
  conjurador: "manual" | "completo" | "meio" | "nenhum";
  ataquesExtras: number; deslocamento: number;
  armaId: number | null; armaduraId: number | null; secundariaId: number | null;
}

export interface Nota { id: number; titulo: string; texto: string; fixada: boolean }
export interface TopicoNotas { id: number; nome: string; notas: Nota[] }
export interface Lado { id: string; nome: string; cor: string }
export interface ItemLoja { id: number; tipo: "equipamento" | "consumivel" | "skill"; refId: number; preco: number; estoque: number | null }

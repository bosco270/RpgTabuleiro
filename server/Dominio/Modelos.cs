namespace RpgTabuleiro.Dominio;

// ===========================================================
//  MODELOS
//  Tudo que pertence a uma mesa fica dentro dela e é salvo
//  como um único documento JSON (jsonb) na tabela "mesas" do banco.
// ===========================================================

/// <summary>Os seis atributos do D&D.</summary>
public enum Atributo { For, Des, Con, Int, Sab, Car }

/// <summary>Sistema de regras da mesa.</summary>
public static class Sistemas
{
    public const string Legado = "legado", Dnd = "dnd";
}

/// <summary>No D&D o Amuleto é qualquer item mágico (anel, amuleto, capa, botas...) e o Escudo vai na mão livre.</summary>
public enum TipoEquipamento { Arma, Armadura, Amuleto, Escudo }

public enum CategoriaSkill { Dano, Cura, Buff, Teleporte, Invocacao }

/// <summary>Formato da área que a skill atinge no tabuleiro.</summary>
public enum FormatoArea
{
    Alvo,   // uma casa só
    Raio,   // círculo em volta da casa escolhida
    Linha,  // reta saindo do conjurador
    Cone,   // leque saindo do conjurador
    Livre,  // desenho do mestre (hitbox): casas em volta do conjurador, girando para onde ele mira
}

/// <summary>Proprio = só quem usa (autobuff), em qualquer formato.</summary>
public enum AlvoPermitido { Inimigos, Aliados, Todos, Proprio }

public record Pos(int X, int Y);

public class Mesa
{
    public string Id { get; set; } = "";
    public string Nome { get; set; } = "";
    /// <summary>Conta dona da mesa: é o mestre.</summary>
    public Guid DonoId { get; set; }
    /// <summary>Segredo do link de convite. O mestre pode trocar (o link antigo para de valer).</summary>
    public string CodigoConvite { get; set; } = "";
    public DateTime CriadaEm { get; set; } = DateTime.UtcNow;
    public string SkinMestre { get; set; } = "obsidiana";

    public Mapa Mapa { get; set; } = new();
    public List<Jogador> Jogadores { get; set; } = new();
    public List<Personagem> Personagens { get; set; } = new();
    public List<Skill> Skills { get; set; } = new();
    public List<Equipamento> Equipamentos { get; set; } = new();

    public Combate? Combate { get; set; }
    /// <summary>O quadro do último combate que terminou (quem bateu, curou, derrubou...).</summary>
    public ResumoCombate? Resumo { get; set; }
    public List<EntradaLog> Log { get; set; } = new();

    /// <summary>O que o mestre está mostrando para a mesa: "tabuleiro" ou "jornada".</summary>
    public string Cena { get; set; } = "tabuleiro";
    public Jornada Jornada { get; set; } = new();

    // história
    public List<PaginaDiario> Diario { get; set; } = new();
    public List<Verbete> Wiki { get; set; } = new();
    /// <summary>Revelações recentes (as abertas e as já fechadas, para reler pela crônica). A mais nova aparece na tela.</summary>
    public List<Revelacao> Revelacoes { get; set; } = new();
    /// <summary>Baú do mestre: eventos preparados (cenas, segredos) para revelar com um play.</summary>
    public List<EventoBau> Bau { get; set; } = new();
    /// <summary>Vida ganha ao subir de nível durante a ação atual (não entra no "+X" da crônica). Não é salvo.</summary>
    [System.Text.Json.Serialization.JsonIgnore] public Dictionary<int, int> VidaDeNivel { get; } = new();
    /// <summary>Som ambiente para a mesa toda: "", chuva, fogueira, vento, taverna, floresta, masmorra.</summary>
    public string Ambiente { get; set; } = "";
    /// <summary>Texto único das anotações antigas. Só serve para migrar (ajuste 4) para os tópicos.</summary>
    public string NotasMestre { get; set; } = "";
    /// <summary>Caderno do mestre: tópicos com notas dentro (dois níveis só). Só o mestre vê.</summary>
    public List<TopicoNotas> Topicos { get; set; } = new();
    /// <summary>Lados do combate criados pelo mestre, além de Heróis e Inimigos.</summary>
    public List<Lado> Lados { get; set; } = new();
    /// <summary>A loja: o mestre põe o que quiser e abre quando o grupo encontra um vendedor.</summary>
    public Loja Loja { get; set; } = new();
    /// <summary>
    /// Sempre "dnd". O padrão "legado" fica só para reconhecer arquivo antigo (sem o campo) e convertê-lo
    /// ao carregar (RegrasDnd.ConverterLegado); o motor do Legado saiu do jogo.
    /// </summary>
    public string Sistema { get; set; } = Sistemas.Legado;

    /// <summary>
    /// Até qual ajuste automático de dados esta mesa já passou (Exemplos.AjustarDados). Cada ajuste roda uma vez só:
    /// o que o mestre mudar depois fica como ele deixou. Mesa nova já nasce em dia.
    /// </summary>
    public int AjustesFeitos { get; set; }
    /// <summary>D&D, opção do mestre para quem está começando: dados de dano e de cura nunca rolam menos que a metade.
    /// "" = desligada, "herois" = só os heróis, "todos" = heróis e inimigos.</summary>
    public string SorteSuave { get; set; } = "";
    /// <summary>D&D: arquétipos (modelos opcionais de personagem). Aplicar um preenche a ficha uma vez; nada fica preso a ele.</summary>
    public List<Arquetipo> Arquetipos { get; set; } = new();
    /// <summary>Jogadores podem propor skills para os próprios personagens (o mestre aprova, ajusta ou recusa).</summary>
    public bool JogadoresPropoem { get; set; }
    /// <summary>Jogadores podem criar o próprio herói pelo convite (nome, visual, arquétipo e atributos). Ligado por padrão.</summary>
    public bool JogadoresCriam { get; set; } = true;
    /// <summary>Maestria de armas ligada: cada arma usa o efeito dela ao acertar.</summary>
    public bool MaestriaArmas { get; set; } = true;
    /// <summary>Mapas de batalha guardados pelo mestre para usar de novo (só o mestre vê).</summary>
    public List<MapaSalvo> MapasSalvos { get; set; } = new();

    // mecânicas
    public List<Consumivel> Consumiveis { get; set; } = new();
    public List<PedidoTeste> Testes { get; set; } = new();

    // preparação do mestre
    public List<Personagem> Modelos { get; set; } = new();
    public List<Encontro> Encontros { get; set; } = new();

    // mesa
    public Votacao? Votacao { get; set; }
    /// <summary>Segundos por turno (0 = sem limite).</summary>
    public int TempoTurno { get; set; }
    public Agenda Agenda { get; set; } = new();

    public int ProximoId { get; set; } = 1;
    public int NovoId() => ProximoId++;

    public Personagem? Personagem(int id) => Personagens.FirstOrDefault(p => p.Id == id);
    public Skill? Skill(int id) => Skills.FirstOrDefault(s => s.Id == id);
    public Equipamento? Equipamento(int? id) => id == null ? null : Equipamentos.FirstOrDefault(e => e.Id == id);
}

/// <summary>Um mapa de batalha guardado: o cenário inteiro, sem quem está nele.</summary>
public class MapaSalvo
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public DateTime SalvoEm { get; set; } = DateTime.UtcNow;
    public Mapa Mapa { get; set; } = new();

    public const int Maximo = 40;

    /// <summary>Cópia do cenário, sem o que é da batalha (saques, casas reveladas, fogo que ia apagar).</summary>
    public static Mapa Copiar(Mapa m) => new()
    {
        Largura = m.Largura, Altura = m.Altura, ImagemFundo = m.ImagemFundo, Clima = m.Clima, Nevoa = m.Nevoa, NevoaDensidade = m.NevoaDensidade,
        Obstaculos = m.Obstaculos.Select(o => new ObjetoMapa(o.X, o.Y, o.Tipo)).ToList(),
        Superficies = m.Superficies.Where(s => s.Rodadas < 0).Select(s => new Superficie { X = s.X, Y = s.Y, Tipo = s.Tipo, Rodadas = s.Rodadas }).ToList(),
    };
}

public class Mapa
{
    public int Largura { get; set; } = 16;
    public int Altura { get; set; } = 11;
    public string? ImagemFundo { get; set; }
    /// <summary>Objetos do cenário (pedra, árvore, cerca, buraco, lago...). Ver <see cref="ObjetosMapa"/>.</summary>
    public List<ObjetoMapa> Obstaculos { get; set; } = new();
    public List<Saque> Saques { get; set; } = new();
    /// <summary>"", noite, chuva, neblina, neve, crepusculo</summary>
    public string Clima { get; set; } = "";
    /// <summary>Névoa de guerra ligada: os heróis enxergam em volta deles (alcance pela densidade).</summary>
    public bool Nevoa { get; set; }
    /// <summary>"fraca", "media" ou "forte": quantas casas os heróis enxergam (veja <see cref="NevoaGuerra"/>).</summary>
    public string NevoaDensidade { get; set; } = "media";
    /// <summary>Casas que o mestre revelou na mão (ficam sempre à vista, além do que os heróis enxergam).</summary>
    public List<Pos> Reveladas { get; set; } = new();
    public List<Superficie> Superficies { get; set; } = new();

    public Superficie? SuperficieEm(int x, int y) => Superficies.FirstOrDefault(s => s.X == x && s.Y == y);
    public bool Revelada(int x, int y) => !Nevoa || Reveladas.Any(r => r.X == x && r.Y == y);

    public bool Dentro(int x, int y) => x >= 0 && y >= 0 && x < Largura && y < Altura;
    public ObjetoMapa? ObjetoEm(int x, int y) => Obstaculos.FirstOrDefault(o => o.X == x && o.Y == y);
    /// <summary>Ninguém anda nem para nessa casa.</summary>
    public bool Bloqueado(int x, int y) => ObjetoEm(x, y) is { } o && ObjetosMapa.De(o.Tipo).BloqueiaPasso;
    /// <summary>Não dá para ver (nem mirar) através dessa casa.</summary>
    public bool BloqueiaVisao(int x, int y) => ObjetoEm(x, y) is { } o && ObjetosMapa.De(o.Tipo).BloqueiaVisao;
    /// <summary>Sólido de verdade (pedra, árvore, muro): áreas de skill não entram.</summary>
    public bool Solido(int x, int y) => Bloqueado(x, y) && BloqueiaVisao(x, y);
}

/// <summary>Um objeto numa casa do tabuleiro. Mesas antigas só tinham {x, y}: viram pedra.</summary>
public class ObjetoMapa
{
    public int X { get; set; }
    public int Y { get; set; }
    public string Tipo { get; set; } = "pedra";
    public ObjetoMapa() { }
    public ObjetoMapa(int x, int y, string tipo = "pedra") { X = x; Y = y; Tipo = tipo; }
}

/// <summary>Catálogo dos objetos que o mestre pode pôr no mapa.</summary>
public static class ObjetosMapa
{
    public record Def(string Nome, string Emoji, bool BloqueiaPasso, bool BloqueiaVisao, string Descricao);

    public static readonly Dictionary<string, Def> Todos = new()
    {
        ["pedra"] = new("Pedra", "🪨", true, true, "Bloqueia passagem e visão."),
        ["arvore"] = new("Árvore", "🌳", true, true, "Bloqueia passagem e visão."),
        ["muro"] = new("Muro", "🧱", true, true, "Bloqueia passagem e visão."),
        ["barril"] = new("Barril", "🛢️", true, false, "Ninguém passa, mas dá para mirar por cima."),
        ["cerca"] = new("Cerca", "🚧", true, false, "Ninguém passa, mas dá para mirar por cima."),
        ["arbusto"] = new("Arbusto", "🌿", false, true, "Dá para entrar, mas esconde quem está atrás. Fogo queima."),
        ["buraco"] = new("Buraco", "🕳️", true, false, "Ninguém passa, mas dá para mirar por cima."),
        ["agua"] = new("Lago", "🌊", true, false, "Água funda: ninguém passa. Gelo congela e vira caminho."),
        ["barreira"] = new("Barreira invisível", "🔲", true, true, "Parede sem desenho: bloqueia passagem e visão. Ponha em cima das paredes da imagem de fundo; só o mestre vê o contorno."),
    };

    public static Def De(string? tipo) => tipo != null && Todos.TryGetValue(tipo, out var d) ? d : Todos["pedra"];
    public static bool Valido(string? tipo) => tipo != null && Todos.ContainsKey(tipo);
}

public class Jogador
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string Cor { get; set; } = "#3fa34d";
    public string Skin { get; set; } = "esmeralda";   // aparência dos dados
    /// <summary>Conta de quem joga. Null: a conta foi apagada (o lugar e os heróis ficam na mesa).</summary>
    public Guid? ContaId { get; set; }
}

public class Personagem
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string Classe { get; set; } = "guerreiro"; // ícone do bonequinho
    public string Cor { get; set; } = "#c0392b";
    public bool Npc { get; set; }
    /// <summary>Lado no combate (Lados). Null = o padrão: herói em Heróis, NPC em Inimigos.</summary>
    public string? Lado { get; set; }
    public int? JogadorId { get; set; }
    public string Historia { get; set; } = "";
    /// <summary>Jogador que criou este herói pelo convite (conta para o limite de cada um).</summary>
    public int? CriadoPor { get; set; }
    /// <summary>Imagem própria do bonequinho (já convertida pela tela). Null = bonequinho padrão.</summary>
    public string? Imagem { get; set; }
    /// <summary>Poses opcionais do mesmo personagem: na hora do golpe e ao conjurar.</summary>
    public string? ImagemGolpe { get; set; }
    public string? ImagemCast { get; set; }
    /// <summary>Pose opcional "caído": aparece quando o personagem está a 0 de vida.</summary>
    public string? ImagemCaido { get; set; }

    public int Level { get; set; } = 1;

    public int VidaAtual { get; set; }
    /// <summary>Vida temporária (escudo): apanha antes da vida e some no fim do combate.</summary>
    public int VidaTemp { get; set; }

    public int? X { get; set; }
    public int? Y { get; set; }

    public int Xp { get; set; }
    public int Ouro { get; set; }
    public List<ItemInventario> Inventario { get; set; } = new();

    public int? ArmaId { get; set; }
    public int? ArmaduraId { get; set; }
    public int? AmuletoId { get; set; }
    /// <summary>D&D: mão secundária (escudo ou uma segunda arma leve).</summary>
    public int? SecundariaId { get; set; }
    /// <summary>D&D: itens mágicos em uso (os que pedem sintonização contam no limite de 3).</summary>
    public List<int> MagicosIds { get; set; } = new();
    public List<int> SkillIds { get; set; } = new();

    /// <summary>Ficha do D&D: atributos, vida, CA, espaços de magia, progressão.</summary>
    public FichaDnd Dnd { get; set; } = new();

    /// <summary>Criatura invocada por uma skill: quem chamou e quantos turnos ainda fica (0 = até o fim do combate).</summary>
    public int? InvocadoPor { get; set; }
    public int InvocacaoTurnos { get; set; }

    public bool Vivo => VidaAtual > 0;
    public bool NoTabuleiro => X != null && Y != null;
    /// <summary>Tamanho em casas de lado: 1 (pequeno/médio), 2 (grande), 3 (enorme), 4 (imenso). X/Y é a casa de cima à esquerda.</summary>
    public int Tamanho { get; set; } = 1;
    [System.Text.Json.Serialization.JsonIgnore] public int Tam => Math.Clamp(Tamanho, 1, 4);
    /// <summary>A casa faz parte do corpo dele?</summary>
    public bool Ocupa(Pos c) => X != null && Y != null && c.X >= X && c.X < X + Tam && c.Y >= Y && c.Y < Y + Tam;
    [System.Text.Json.Serialization.JsonIgnore] public Pos Ancora => new(X ?? 0, Y ?? 0);
}

/// <summary>
/// A ficha no sistema D&D. Atributos na escala do D&D (10 = pessoa comum, modificador = (valor − 10) ÷ 2).
/// Vida, CA e deslocamento são escritos à mão (classes ficam para depois).
/// </summary>
public class FichaDnd
{
    public int For { get; set; } = 10;
    public int Des { get; set; } = 10;
    public int Con { get; set; } = 10;
    public int Int { get; set; } = 10;
    public int Sab { get; set; } = 10;
    public int Car { get; set; } = 10;
    public int VidaMax { get; set; } = 10;
    /// <summary>Classe de Armadura sem a armadura equipada (a armadura equipada soma em cima).</summary>
    public int Ca { get; set; } = 10;
    /// <summary>Casas por turno (6 casas = 30 pés).</summary>
    public int Deslocamento { get; set; } = 6;
    /// <summary>Atributo usado nas magias (acerto e CD).</summary>
    public Atributo AtributoMagia { get; set; } = Atributo.Int;
    /// <summary>Testes de resistência em que é proficiente (soma o bônus de proficiência).</summary>
    public List<Atributo> Resistencias { get; set; } = new();
    /// <summary>Espaços de magia por nível (índice 0 = nível 1) e quantos já gastou.</summary>
    public List<int> Espacos { get; set; } = new() { 0, 0, 0, 0, 0, 0, 0, 0, 0 };
    public List<int> EspacosUsados { get; set; } = new() { 0, 0, 0, 0, 0, 0, 0, 0, 0 };
    /// <summary>Dado de vida (gasto no descanso curto); tem um por nível.</summary>
    public int DadoVida { get; set; } = 8;
    public int DadosVidaUsados { get; set; }
    /// <summary>Pontos de atributo já gastos (ganha 2 nos níveis 4, 8, 12, 16 e 19).</summary>
    public int PontosAtributoUsados { get; set; }
    /// <summary>Como os espaços de magia crescem: "manual" (escritos à mão), "completo", "meio" ou "nenhum".
    /// Fora do manual, os espaços seguem a tabela do nível sozinhos.</summary>
    public string Conjurador { get; set; } = "manual";
    /// <summary>Ataque extra: 0 = nenhum; 1 = +1 ataque por ação no nível 5; 2 = também no 11; 3 = também no 20.</summary>
    public int AtaquesExtras { get; set; }
    /// <summary>Usos gastos das skills com limite por descanso (id da skill → quantos).</summary>
    public Dictionary<int, int> UsosGastos { get; set; } = new();
    /// <summary>Testes contra a morte (só heróis caídos).</summary>
    public int Sucessos { get; set; }
    public int Falhas { get; set; }
    public bool Estabilizado { get; set; }
    public bool Morto { get; set; }
}

public class Equipamento
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string Descricao { get; set; } = "";
    public TipoEquipamento Tipo { get; set; }
    /// <summary>Imagem do item (opcional; enviada pelo mestre). Sem ela, o jogo usa o emoji do tipo.</summary>
    public string? Imagem { get; set; }
    /// <summary>Arma: maestria (veja <see cref="Dominio.Maestria"/>): derrubar, empurrar, atrasar... Nula = nenhuma.</summary>
    public string? Maestria { get; set; }

    // Arma
    public int Quantidade { get; set; } = 1;
    public int Faces { get; set; } = 4;
    public int Alcance { get; set; } = 1;
    public Atributo Atributo { get; set; } = Atributo.For;

    // Armadura
    public int Armadura { get; set; }

    // Bônus (qualquer tipo, mas pensado para amuletos)
    public int BonusFor { get; set; }
    public int BonusDes { get; set; }
    public int BonusCon { get; set; }
    public int BonusInt { get; set; }
    public int BonusSab { get; set; }
    public int BonusCar { get; set; }

    // ----- D&D -----
    /// <summary>Arma: acuidade (FOR ou DES), leve (dá para lutar com duas), pesada, duasMaos (sem escudo), alcance (2 casas).</summary>
    public List<string> Propriedades { get; set; } = new();
    /// <summary>+1 a +3: arma soma no acerto e no dano; armadura e escudo somam na CA.</summary>
    public int BonusMagico { get; set; }
    /// <summary>Armadura: "leve" (CA base + DES), "media" (CA base + DES até +2), "pesada" (só a CA base). Vazio = só soma o valor de Armadura na CA da ficha.</summary>
    public string TipoArmadura { get; set; } = "";
    /// <summary>Jogadores podem escolher este item (arma, armadura, escudo) ao criar o próprio herói.</summary>
    public bool NaCriacao { get; set; }
    /// <summary>CA da armadura (leve 11–12, média 12–15, pesada 14–18).</summary>
    public int CaBase { get; set; }
    /// <summary>comum, incomum, raro, muitoRaro, lendario.</summary>
    public string Raridade { get; set; } = "comum";
    /// <summary>Item mágico que precisa de sintonização (cada personagem usa no máximo 3).</summary>
    public bool Sintonizacao { get; set; }
    /// <summary>Item mágico: soma na CA e em todos os testes de resistência.</summary>
    public int BonusCa { get; set; }
    public int BonusResistencia { get; set; }

    public bool Tem(string propriedade) => Propriedades.Contains(propriedade);
}

public class Skill
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string Historia { get; set; } = "";
    public CategoriaSkill Categoria { get; set; } = CategoriaSkill.Dano;
    public FormatoArea Formato { get; set; } = FormatoArea.Alvo;
    public int Alcance { get; set; } = 1;        // em casas (0 = em si mesmo)
    public int TamanhoArea { get; set; } = 1;    // raio, ou comprimento do cone
    public int Quantidade { get; set; } = 1;     // dados
    public int Faces { get; set; } = 6;
    public Atributo Atributo { get; set; } = Atributo.Int;
    public AlvoPermitido Afeta { get; set; } = AlvoPermitido.Inimigos;
    public int DuracaoBuff { get; set; } = 2;    // só buff
    /// <summary>Som ao usar: fogo, gelo, raio, flecha, corte, impacto, sombra, veneno, luz. Vazio = automático.</summary>
    public string Som { get; set; } = "";
    /// <summary>Cor própria do efeito (#rrggbb). Vazio = a cor do elemento. Bola de Fogo Negra = fogo + preto.</summary>
    public string? VisualCor { get; set; }
    /// <summary>O que voa até o alvo: bola, flecha, raio ou nenhum. Vazio = o do elemento.</summary>
    public string? VisualForma { get; set; }
    /// <summary>Condição aplicada em quem é atingido (envenenado, queimando...). Vazio = nenhuma.</summary>
    public string Condicao { get; set; } = "";
    /// <summary>Superfície deixada nas casas da área (fogo, oleo, agua, gelo, veneno). Vazio = nenhuma.</summary>
    public string Superficie { get; set; } = "";
    /// <summary>
    /// Formato Livre: as casas atingidas, relativas a quem usa, desenhadas olhando para cima
    /// (frente = y negativo). Na hora de usar, giram para a direção da mira.
    /// </summary>
    public List<Pos> Hitbox { get; set; } = new();
    /// <summary>Quantas rodadas a superfície deixada fica no chão. 0 = o padrão (fogo 3, o resto até alguém apagar).</summary>
    public int DuracaoSuperficie { get; set; }
    /// <summary>Quantos turnos a condição dura nos atingidos (0 = o padrão da condição). Buff usa a duração do buff.</summary>
    public int DuracaoCondicao { get; set; }
    /// <summary>Invocação: qual criatura do bestiário aparece (Quantidade = quantas, DuracaoBuff = quantos turnos ficam).</summary>
    public int? ModeloId { get; set; }

    /// <summary>"dnd". Skills antigas do Legado ("legado", o padrão de arquivo velho) ficam guardadas, mas escondidas e sem uso.</summary>
    public string Sistema { get; set; } = Sistemas.Legado;
    /// <summary>"acao" ou "bonus" (ação bônus).</summary>
    public string Uso { get; set; } = "acao";
    /// <summary>0 = truque (à vontade); 1 a 9 gasta um espaço de magia desse nível.</summary>
    public int NivelMagia { get; set; }
    /// <summary>"ataque" (rola contra a CA), "resistencia" (o alvo rola contra a CD) ou "nenhum" (acerta sempre).</summary>
    public string Teste { get; set; } = "ataque";
    /// <summary>Cura: "" cura vida, "escudo" dá vida temporária, "limpar" tira as condições ruins, "reviver" levanta quem morreu.</summary>
    public string ModoCura { get; set; } = "";
    /// <summary>Dano: quanto do dano causado volta como cura para quem usou (0, 25, 50 ou 100%).</summary>
    public int RouboVida { get; set; }
    /// <summary>Dano: empurra (positivo) ou puxa (negativo) quem foi atingido, em casas.</summary>
    public int Empurrar { get; set; }
    /// <summary>Dano num alvo: quantos projéteis saem (cada um rola o próprio acerto e os dados da skill).</summary>
    public int Projeteis { get; set; } = 1;
    /// <summary>Os projéteis se espalham pelos inimigos mais perto da mira (dentro do alcance) em vez de irem todos no mesmo.</summary>
    public bool Espalhar { get; set; }
    /// <summary>Só no teste de ataque: "" normal, "vantagem" (golpe habilidoso) ou "desvantagem" (golpe imprudente, que costuma bater mais forte).</summary>
    public string Rolagem { get; set; } = "";
    /// <summary>Ícone da skill (upload do mestre, sem fundo), no card e na barra de ações.</summary>
    public string? Imagem { get; set; }
    /// <summary>Atributo do teste de resistência do alvo.</summary>
    public Atributo Resistencia { get; set; } = Atributo.Des;
    /// <summary>Quem passa na resistência leva metade (senão, nada).</summary>
    public bool MetadeSePassar { get; set; } = true;
    /// <summary>Soma o modificador do atributo no dano (como ataque com arma).</summary>
    public bool SomaModificador { get; set; }
    /// <summary>
    /// Bate com a arma equipada (só Dano): o dado, o atributo (FOR, ou DES em arco e acuidade), o bônus mágico e,
    /// no formato "um alvo", o alcance vêm da arma. Trocou de arma, a skill acompanha. Ex.: Ímpeto (golpe extra na ação bônus).
    /// </summary>
    public bool UsaArma { get; set; }
    /// <summary>Proposta de um jogador, esperando o mestre. Enquanto isso, ninguém usa nem aprende.</summary>
    public bool Proposta { get; set; }
    /// <summary>Quem propôs (jogador) e para qual personagem.</summary>
    public int? PropostaPor { get; set; }
    public int? PropostaPara { get; set; }
    /// <summary>Usos por descanso (golpes de guerreiro e afins). 0 = sem esse limite.</summary>
    public int UsosPorDescanso { get; set; }
    /// <summary>Jogadores podem escolher esta skill ao criar o próprio herói pelo convite.</summary>
    public bool NaCriacao { get; set; }
    /// <summary>Em qual descanso os usos voltam: "curto" (volta nos dois) ou "longo".</summary>
    public string VoltaNoDescanso { get; set; } = "curto";
}

// ------------------------- COMBATE -------------------------

public class Combate
{
    public bool Ativo { get; set; } = true;
    public int Rodada { get; set; } = 1;
    public List<int> Ordem { get; set; } = new();
    public int Indice { get; set; }
    public Dictionary<int, EstadoCombatente> Estados { get; set; } = new();
    public DateTime TurnoComecouEm { get; set; } = DateTime.UtcNow;
    /// <summary>Números de cada um neste combate (as criaturas invocadas contam para quem chamou).</summary>
    public Dictionary<int, EstatCombate> Estatisticas { get; set; } = new();
    /// <summary>O que caiu dos inimigos neste combate (para o resumo).</summary>
    public List<string> Saques { get; set; } = new();

    /// <summary>Vários projéteis: a casa de cada alvo, um por projétil, para a animação (não vai para o arquivo).</summary>
    [System.Text.Json.Serialization.JsonIgnore] public List<Pos> Projeteis { get; set; } = new();
    /// <summary>Durante um ataque de oportunidade, quem bate não é quem está jogando.</summary>
    [System.Text.Json.Serialization.JsonIgnore] public int? AutorForcado { get; set; }
    /// <summary>D&D: quem foi errado e quem passou na resistência na ação que está acontecendo.</summary>
    [System.Text.Json.Serialization.JsonIgnore] public List<int> Erros { get; set; } = new();
    [System.Text.Json.Serialization.JsonIgnore] public List<int> Resistiram { get; set; } = new();

    public EstatCombate Stats(int personagemId)
    {
        if (!Estatisticas.TryGetValue(personagemId, out var e)) Estatisticas[personagemId] = e = new EstatCombate();
        return e;
    }

    public int? AtualId => Ativo && Ordem.Count > 0 ? Ordem[Indice] : null;

    public EstadoCombatente Estado(int personagemId)
    {
        if (!Estados.TryGetValue(personagemId, out var e))
            Estados[personagemId] = e = new EstadoCombatente();
        return e;
    }
}

public class EstadoCombatente
{
    public int Iniciativa { get; set; }
    public int MovimentoRestante { get; set; }
    public List<Buff> Buffs { get; set; } = new();
    public List<Condicao> Condicoes { get; set; } = new();

    // ----- D&D -----
    public bool AcaoUsada { get; set; }
    /// <summary>Atacou com a ação neste turno (libera o ataque da mão secundária como ação bônus).</summary>
    public bool Atacou { get; set; }
    /// <summary>D&D: ataques com arma já feitos nesta ação (ataque extra deixa fazer mais de um).</summary>
    public int AtaquesFeitos { get; set; }
    public bool BonusUsada { get; set; }
    public bool ReacaoUsada { get; set; }
    /// <summary>O mestre deu "vantagem" ou "desvantagem" para a próxima rolagem desse personagem.</summary>
    public string ProximaRolagem { get; set; } = "";
    /// <summary>Maestria: já usou o trespassar / o corte duplo neste turno.</summary>
    public bool Trespassou { get; set; }
    public bool CorteDuplo { get; set; }
}

public class Condicao
{
    public string Tipo { get; set; } = "";
    public int Turnos { get; set; }
    /// <summary>Benefício ganho no próprio turno: o fim deste turno não conta (senão "1 turno" acabava na hora).</summary>
    public bool NovoNoTurno { get; set; }
    /// <summary>Quem causou (provocado: só pode atacar ele).</summary>
    public int? De { get; set; }
}

public class Superficie
{
    public int X { get; set; }
    public int Y { get; set; }
    /// <summary>fogo, oleo, agua, gelo, veneno</summary>
    public string Tipo { get; set; } = "";
    /// <summary>Rodadas até sumir (-1 = fica até alguém mudar).</summary>
    public int Rodadas { get; set; } = -1;
}

public class Buff
{
    public string Nome { get; set; } = "";
    public Atributo Atributo { get; set; }
    public int Valor { get; set; }
    public int TurnosRestantes { get; set; }
    public string AplicadoPor { get; set; } = "";
    /// <summary>Buff ganho no próprio turno: o fim deste turno não conta (senão "1 turno" acabava na hora).</summary>
    public bool NovoNoTurno { get; set; }
}

// --------------------------- LOG ---------------------------

/// <summary>
/// O que a tela precisa para animar uma ação: quem fez, de onde, em quais casas, com que elemento,
/// e quanto a vida de cada um mudou (negativo = dano, positivo = cura).
/// </summary>
public class Animacao
{
    /// <summary>ataque, skill, item ou oportunidade.</summary>
    public string Tipo { get; set; } = "";
    public int AutorId { get; set; }
    public Pos? De { get; set; }
    public List<Pos> Casas { get; set; } = new();
    /// <summary>fogo, gelo, raio, veneno, sombra, luz, cura, buff, corte, impacto, flecha...</summary>
    public string Elemento { get; set; } = "";
    /// <summary>golpe (pose de ataque) ou cast (pose de conjurar).</summary>
    public string Pose { get; set; } = "golpe";
    public Dictionary<int, int> Vida { get; set; } = new();
    public bool Critico { get; set; }
    /// <summary>Visual escolhido na skill (cor própria e o que voa). Null = o do elemento.</summary>
    public string? Cor { get; set; }
    public string? Forma { get; set; }
    /// <summary>Vários projéteis: a casa de cada um (na ordem em que saem).</summary>
    public List<Pos> Projeteis { get; set; } = new();
    public List<int> Errou { get; set; } = new();
    public List<int> Resistiu { get; set; } = new();
}

public class EntradaLog
{
    public int Id { get; set; }
    public int Rodada { get; set; }
    /// <summary>acao, cura, buff, turno, rodada, sistema, narracao, fala, rolagem, morte, vitoria</summary>
    public string Tipo { get; set; } = "sistema";
    public string Texto { get; set; } = "";
    public string? Autor { get; set; }
    public string? Cor { get; set; }
    public List<Rolagem> Rolagens { get; set; } = new();
    /// <summary>Entrada privada: só o mestre e os jogadores em <see cref="Jogadores"/> veem.</summary>
    public bool Privado { get; set; }
    public List<int> Jogadores { get; set; } = new();
    public int? PersonagemId { get; set; }
    /// <summary>Linha de uma revelação: clicar nela reabre o que foi mostrado.</summary>
    public int? RevelacaoId { get; set; }
    /// <summary>Qual som a tela toca para esta entrada (vazio = nenhum especial).</summary>
    public string Som { get; set; } = "";
    /// <summary>Movimento: as casas por onde o personagem passou (a tela anima o boneco andando).</summary>
    public List<Pos>? Caminho { get; set; }
    /// <summary>Ataque, skill ou item: o roteiro para a tela animar (quem, onde, quanto).</summary>
    public Animacao? Animacao { get; set; }
    public DateTime Quando { get; set; } = DateTime.UtcNow;
}

// ------------------------- JORNADA -------------------------
// O mapa do mundo: o mestre sobe uma imagem e arrasta marcadores
// (a carruagem, o grupo, o navio...) contando a viagem.

/// <summary>Posição no mapa da jornada, de 0 a 1 (fração da largura e da altura da imagem).</summary>
public record PosMapa(double X, double Y);

/// <summary>Um mapa da jornada: o do mundo (a própria Jornada, id 0) ou um lugar dentro dele (cidade, taverna, masmorra).</summary>
public class MapaJornada
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string? ImagemMapa { get; set; }
    public bool MostrarRastro { get; set; } = true;
    public List<Marcador> Marcadores { get; set; } = new();
    /// <summary>Tabuleiro preparado para este lugar: "mapa" (mapa salvo) ou "encontro" (mapa + inimigos). Nulo = só narrativa.</summary>
    public string? TabuleiroTipo { get; set; }
    public int? TabuleiroId { get; set; }
}

/// <summary>
/// O mapa do mundo e os lugares dentro dele. Um marcador pode levar a um lugar (reino → Argentis → taverna).
/// O mestre coordena: quando ele entra num lugar, a tela de todos vai junto.
/// </summary>
public class Jornada : MapaJornada
{
    public const int MaxLugares = 60;
    public List<MapaJornada> Lugares { get; set; } = new();
    /// <summary>Onde o grupo está: os lugares abertos a partir do mundo, em ordem. Vazio = no mapa do mundo.</summary>
    public List<int> Caminho { get; set; } = new();

    public IEnumerable<MapaJornada> Todos() => Lugares.Prepend(this);
    public MapaJornada Atual() => Caminho.Count > 0 && Lugares.FirstOrDefault(l => l.Id == Caminho[^1]) is { } l ? l : this;
    public Marcador? AcharMarcador(int id) => Todos().SelectMany(x => x.Marcadores).FirstOrDefault(x => x.Id == id);
    public MapaJornada? Lugar(int id) => Lugares.FirstOrDefault(l => l.Id == id);
}

public class Marcador
{
    public int Id { get; set; }
    /// <summary>grupo, carruagem, navio, acampamento, cidade, perigo, tesouro, bandeira</summary>
    public string Tipo { get; set; } = "grupo";
    public string Nome { get; set; } = "";
    public double X { get; set; } = 0.5;
    public double Y { get; set; } = 0.5;
    /// <summary>Fixo = não se arrasta (cidades, marcos). O mestre solta de novo quando quiser.</summary>
    public bool Fixo { get; set; }
    /// <summary>Lugar (mapa) que este marcador abre: clicar nele leva todos para dentro. Só o mestre vê.</summary>
    public int? LevaA { get; set; }
    /// <summary>Por onde já passou (só para marcadores que viajam).</summary>
    public List<PosMapa> Rastro { get; set; } = new();
}

// ------------------------- HISTÓRIA -------------------------

public class PaginaDiario
{
    public int Id { get; set; }
    public string Titulo { get; set; } = "";
    public DateTime Data { get; set; } = DateTime.UtcNow;
    public string Texto { get; set; } = "";
    public List<string> Destaques { get; set; } = new();
    public List<Comentario> Comentarios { get; set; } = new();
    /// <summary>Sessões antigas vão para o arquivo para o diário não ficar poluído.</summary>
    public bool Arquivada { get; set; }
}

public class Comentario
{
    public string Autor { get; set; } = "";
    public string? Cor { get; set; }
    public string Texto { get; set; } = "";
    public DateTime Quando { get; set; } = DateTime.UtcNow;
}

public class Loja
{
    /// <summary>Fechada = os jogadores nem veem a aba.</summary>
    public bool Aberta { get; set; }
    public string Nome { get; set; } = "Loja";
    public List<ItemLoja> Itens { get; set; } = new();
}

public class ItemLoja
{
    public int Id { get; set; }
    /// <summary>equipamento, consumivel ou skill</summary>
    public string Tipo { get; set; } = "equipamento";
    public int RefId { get; set; }
    /// <summary>Em ouro.</summary>
    public int Preco { get; set; }
    /// <summary>Quantos ainda tem (null = não acaba).</summary>
    public int? Estoque { get; set; }
}

public class TopicoNotas
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public List<Nota> Notas { get; set; } = new();
}

public class Nota
{
    public int Id { get; set; }
    public string Titulo { get; set; } = "";
    public string Texto { get; set; } = "";
    /// <summary>Fixada aparece no painel da sessão.</summary>
    public bool Fixada { get; set; }
}

public class Verbete
{
    public int Id { get; set; }
    /// <summary>npc, lugar, faccao, item, outro</summary>
    public string Tipo { get; set; } = "npc";
    public string Nome { get; set; } = "";
    public string? Imagem { get; set; }
    public string Texto { get; set; } = "";
    /// <summary>Só o mestre lê.</summary>
    public string Segredo { get; set; } = "";
    /// <summary>Falso = escondido dos jogadores (ainda não descobriram).</summary>
    public bool Visivel { get; set; } = true;
}

public class Revelacao
{
    public int Id { get; set; }
    public string Titulo { get; set; } = "";
    public string Texto { get; set; } = "";
    public string? Imagem { get; set; }
    /// <summary>Vazio = todos os jogadores.</summary>
    public List<int> Para { get; set; } = new();
    /// <summary>Evento do baú que gerou esta revelação (nulo = improvisada).</summary>
    public int? EventoId { get; set; }
    /// <summary>Botões de escolha (até 3) que o mestre escreveu para o evento.</summary>
    public List<string> Opcoes { get; set; } = new();
    /// <summary>Quem já escolheu: id do jogador → índice do botão.</summary>
    public Dictionary<int, int> Respostas { get; set; } = new();
    /// <summary>Card de item mostrado junto (veja <see cref="EventoBau.ItemTipo"/>).</summary>
    public string? ItemTipo { get; set; }
    public int? ItemId { get; set; }
    public int? BotaoItem { get; set; }
    /// <summary>Quem ficou com o item (nome do herói). Nulo = ninguém ainda.</summary>
    public string? ItemCom { get; set; }
    /// <summary>Aberta = ainda vale escolher. O mestre fecha com "Fechar para todos"; dá para reler depois.</summary>
    public bool Aberta { get; set; } = true;
    public DateTime Quando { get; set; } = DateTime.UtcNow;
}

/// <summary>
/// Evento do baú: preparado antes da sessão e revelado na hora com um play. Para quem e o teste (ex.: Percepção)
/// são escolhidos só no play. Só o mestre vê o baú.
/// </summary>
public class EventoBau
{
    public int Id { get; set; }
    public string Titulo { get; set; } = "";
    public string Texto { get; set; } = "";
    public string? Imagem { get; set; }
    /// <summary>Até 3 botões para quem recebe escolher (ex.: "Pegar a chave", "Ignorar"). Vazio = só narrativa.</summary>
    public List<string> Opcoes { get; set; } = new();
    /// <summary>Card de item: "equipamento" ou "consumivel" (nulo = evento sem item).</summary>
    public string? ItemTipo { get; set; }
    public int? ItemId { get; set; }
    /// <summary>Botão que entrega o item: o primeiro que clicar leva. Nulo = o mestre entrega na mão.</summary>
    public int? BotaoItem { get; set; }
    public DateTime CriadoEm { get; set; } = DateTime.UtcNow;
    /// <summary>Cada play: quando e para quem foi (vazio = ainda não revelado).</summary>
    public List<UsoBau> Revelacoes { get; set; } = new();
}

public class UsoBau
{
    public DateTime Quando { get; set; } = DateTime.UtcNow;
    /// <summary>"todos", os nomes de quem viu, ou "ninguém" quando o teste não passou para ninguém.</summary>
    public string Para { get; set; } = "";
    /// <summary>O que cada um escolheu nos botões: "Joana (Lyra): Pegar a chave".</summary>
    public List<string> Respostas { get; set; } = new();
}

// ------------------------- MECÂNICAS -------------------------

public class Consumivel
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string Descricao { get; set; } = "";
    /// <summary>Imagem do item (opcional).</summary>
    public string? Imagem { get; set; }
    /// <summary>Cura, Dano, Buff, Remedio (tira condições ruins), Livro (ensina uma skill)</summary>
    public string Efeito { get; set; } = "Cura";
    /// <summary>Livro de habilidade: a skill que ele ensina.</summary>
    public int? SkillId { get; set; }
    public int Quantidade { get; set; } = 2;
    public int Faces { get; set; } = 4;
    public int Alcance { get; set; }          // 0 = em si mesmo
    public int Raio { get; set; }             // 0 = um alvo
    public Atributo Atributo { get; set; } = Atributo.For; // buff
    public int Valor { get; set; } = 2;       // buff
    public int Duracao { get; set; } = 2;     // buff
    public string Condicao { get; set; } = "";
    public string Superficie { get; set; } = "";

    // ----- D&D -----
    /// <summary>Soma fixa no dado (a poção comum cura 2d4 + 2).</summary>
    public int BonusFixo { get; set; }
    /// <summary>"acao" ou "bonus".</summary>
    public string Uso { get; set; } = "acao";
    /// <summary>Dano: CD do teste de resistência de quem é atingido (0 = acerta direto).</summary>
    public int Cd { get; set; }
    public Atributo Resistencia { get; set; } = Atributo.Des;
    public bool MetadeSePassar { get; set; } = true;
}

public class EstatCombate
{
    public int Dano { get; set; }
    public int Recebido { get; set; }
    public int Cura { get; set; }
    public int Abates { get; set; }
    public int Xp { get; set; }
}

public class ResumoCombate
{
    public int Id { get; set; }
    /// <summary>true vitória, false derrota, null o mestre encerrou.</summary>
    public bool? Vitoria { get; set; }
    public int Rodadas { get; set; }
    public DateTime Fim { get; set; } = DateTime.UtcNow;
    public List<LinhaResumo> Linhas { get; set; } = new();
    public string Destaque { get; set; } = "";
    public List<string> Saques { get; set; } = new();
}

public class LinhaResumo
{
    public int PersonagemId { get; set; }
    public string Nome { get; set; } = "";
    public string Cor { get; set; } = "";
    public bool Npc { get; set; }
    public bool Caiu { get; set; }
    public int Dano { get; set; }
    public int Recebido { get; set; }
    public int Cura { get; set; }
    public int Abates { get; set; }
    public int Xp { get; set; }
}

/// <summary>Saquinho no chão: o que um inimigo derrubado tinha na mochila.</summary>
public class Saque
{
    public int Id { get; set; }
    public int X { get; set; }
    public int Y { get; set; }
    public int Ouro { get; set; }
    public List<ItemInventario> Itens { get; set; } = new();
    public string De { get; set; } = "";
}

public class ItemInventario
{
    public int Id { get; set; }
    /// <summary>equipamento ou consumivel</summary>
    public string Tipo { get; set; } = "consumivel";
    public int RefId { get; set; }
    public int Quantidade { get; set; } = 1;
}

public class PedidoTeste
{
    public int Id { get; set; }
    public Atributo Atributo { get; set; }
    public int Dificuldade { get; set; } = 12;
    public string Motivo { get; set; } = "";
    public List<int> Pendentes { get; set; } = new();
    /// <summary>Condição que pega em quem falha (ex.: atordoado). Só no combate.</summary>
    public string? CondicaoFalha { get; set; }
    /// <summary>Por quantos turnos a condição dura (0 = a duração de sempre dela).</summary>
    public int TurnosCondicao { get; set; }
}

// ------------------------- MESTRE E MESA -------------------------

public class Encontro
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public Mapa Mapa { get; set; } = new();
    public List<Personagem> Inimigos { get; set; } = new();
}

public class Votacao
{
    public int Id { get; set; }
    public string Pergunta { get; set; } = "";
    public List<string> Opcoes { get; set; } = new();
    public Dictionary<int, int> Votos { get; set; } = new(); // jogadorId -> índice da opção
    public bool Aberta { get; set; } = true;
}

public class Agenda
{
    public DateTime? Quando { get; set; }
    public string Observacao { get; set; } = "";
    public Dictionary<int, string> Presencas { get; set; } = new(); // jogadorId -> vou / talvez / nao
}

/// <summary>
/// Arquétipo do D&D: uma referência opcional para montar personagens (Combatente, Conjurador...).
/// Não é dono do personagem nem das skills: aplicar só preenche o formulário, e o mestre muda o que quiser depois.
/// </summary>
public class Arquetipo
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    /// <summary>Estilo de combate e ideia geral, em texto livre.</summary>
    public string Descricao { get; set; } = "";
    public int DadoVida { get; set; } = 8;
    /// <summary>As duas resistências em que costuma ser proficiente.</summary>
    public List<Atributo> Resistencias { get; set; } = new();
    /// <summary>Os seis atributos do mais importante para o menos (a matriz padrão vai nessa ordem).</summary>
    public List<Atributo> Prioridade { get; set; } = new();
    public Atributo AtributoMagia { get; set; } = Atributo.Int;
    /// <summary>"completo", "meio", "nenhum" ou "manual".</summary>
    public string Conjurador { get; set; } = "nenhum";
    public int AtaquesExtras { get; set; }
    public int Deslocamento { get; set; } = 6;
    /// <summary>Equipamento sugerido (da própria mesa). Vazio = não mexe.</summary>
    public int? ArmaId { get; set; }
    public int? ArmaduraId { get; set; }
    public int? SecundariaId { get; set; }
    /// <summary>Estilo montado por um jogador na criação do herói, esperando o mestre aprovar.</summary>
    public bool Proposta { get; set; }
    public int? PropostaPor { get; set; }
    /// <summary>Herói que recebe o estilo quando o mestre aprovar.</summary>
    public int? PropostaPara { get; set; }
}

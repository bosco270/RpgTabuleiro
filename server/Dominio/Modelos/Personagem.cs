namespace RpgTabuleiro.Dominio;

// Personagens (heróis, NPCs e monstros), a ficha D&D, o inventário e os arquétipos.
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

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
    /// <summary>
    /// Como o personagem é (raça, corpo, cabelo, roupa...), para montar o texto da imagem e para a ficha.
    /// Chaves em Aparencia.Campos; valores livres (sandbox). Vazio = ainda não preenchida.
    /// </summary>
    public Dictionary<string, string> Aparencia { get; set; } = new();
    /// <summary>Personalidade e origem (traços, ideal, vínculo, defeito, antecedente, idiomas). Chaves em Aparencia.CamposDetalhes.</summary>
    public Dictionary<string, string> Detalhes { get; set; } = new();
    /// <summary>Anotações do jogador (objetivos, segredos, contatos): só o dono e o mestre veem.</summary>
    public string Anotacoes { get; set; } = "";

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

public class ItemInventario
{
    public int Id { get; set; }
    /// <summary>equipamento ou consumivel</summary>
    public string Tipo { get; set; } = "consumivel";
    public int RefId { get; set; }
    public int Quantidade { get; set; } = 1;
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

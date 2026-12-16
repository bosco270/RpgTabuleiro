namespace RpgTabuleiro.Dominio;

// Equipamentos, consumíveis e a loja.
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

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

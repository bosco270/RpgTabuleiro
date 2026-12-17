namespace RpgTabuleiro.Dominio;

// Skills: o que fazem, o formato da área e o limite de uso.
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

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
    /// <summary>Exige concentração (5e): quem usa mantém uma por vez, e dano pode quebrar (teste de CON).</summary>
    public bool Concentracao { get; set; }
    /// <summary>
    /// Buff: o que ele mexe. "" = um atributo (Atributo); "ca"; "acerto" (ataques); "dano" (extra nos golpes com arma
    /// e nos golpes que somam o atributo: Quantidade d Faces, Faces 1 = valor fixo). Quantidade é o valor nos outros.
    /// </summary>
    public string BuffEm { get; set; } = "";
}

// ------------------------- COMBATE -------------------------

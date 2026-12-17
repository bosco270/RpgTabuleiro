namespace RpgTabuleiro.Dominio;

// O combate: ordem, estado de cada combatente, condições, buffs, animação, resumo, testes e encontros.
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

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
    /// <summary>Quem está concentrado e tomou dano nesta ação (id, dano): o teste de CON roda no fim dela.</summary>
    [System.Text.Json.Serialization.JsonIgnore] public List<(int Id, int Dano)> DanoNaConcentracao { get; set; } = new();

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
    /// <summary>A skill de concentração que ele mantém (só uma por vez, como no 5e). Null = nenhuma.</summary>
    public Concentracao? Concentrando { get; set; }
}

public class Concentracao
{
    public int SkillId { get; set; }
    public string Nome { get; set; } = "";
}

public class Condicao
{
    public string Tipo { get; set; } = "";
    public int Turnos { get; set; }
    /// <summary>Benefício ganho no próprio turno: o fim deste turno não conta (senão "1 turno" acabava na hora).</summary>
    public bool NovoNoTurno { get; set; }
    /// <summary>Quem causou (provocado: só pode atacar ele).</summary>
    public int? De { get; set; }
    /// <summary>Veio da concentração deste personagem: some quando ela acabar.</summary>
    public int? Concentracao { get; set; }
}

public class Buff
{
    public string Nome { get; set; } = "";
    public Atributo Atributo { get; set; }
    public int Valor { get; set; }
    public int TurnosRestantes { get; set; }
    public string AplicadoPor { get; set; } = "";
    /// <summary>
    /// Ganho fora da vez de quem recebeu: o próximo começo de turno dele não conta, para "2 turnos" valer
    /// 2 turnos inteiros dele. Ganho na própria vez, o turno de agora já é o primeiro.
    /// </summary>
    public bool ForaDaVez { get; set; }
    /// <summary>O que mexe: "" (Atributo), "ca", "acerto" ou "dano" (Valor d Faces; Faces 1 = fixo). Veja Skill.BuffEm.</summary>
    public string Em { get; set; } = "";
    public int Faces { get; set; } = 1;
    /// <summary>Veio da concentração deste personagem: some quando ela acabar.</summary>
    public int? Concentracao { get; set; }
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

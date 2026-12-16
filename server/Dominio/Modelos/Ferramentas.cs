namespace RpgTabuleiro.Dominio;

// Ferramentas do mestre: diário, notas, wiki, revelar, baú de eventos, votação e agenda.
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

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

namespace RpgTabuleiro.Dominio;

// Uma linha da crônica (o log da mesa).
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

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

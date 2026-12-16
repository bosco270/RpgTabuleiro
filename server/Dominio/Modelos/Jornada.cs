namespace RpgTabuleiro.Dominio;

// A jornada: o mapa de viagem, os lugares dentro dele e os marcadores.
// Tudo isso é salvo dentro do documento da mesa (jsonb), veja Infra/Banco.cs.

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

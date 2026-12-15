namespace RpgTabuleiro.Dominio;

/// <summary>
/// ===========================================================
///  REGRAS — todos os números do jogo moram aqui.
///  Quer balancear algo? Mexa neste arquivo e veja os testes.
///  (Explicação em português no REGRAS.md)
/// ===========================================================
/// </summary>
public static class Regras
{
    /// <summary>Arma, armadura e amuleto equipados.</summary>
    public static IEnumerable<Equipamento> Equipados(Personagem p, Mesa m)
    {
        foreach (var id in new[] { p.ArmaId, p.ArmaduraId, p.AmuletoId })
            if (m.Equipamento(id) is { } e) yield return e;
    }

    // ---------------- Derivados ----------------

    public static int VidaMax(Personagem p, Mesa m) => Math.Max(1, p.Dnd.VidaMax);

    /// <summary>Casas que anda de graça a cada turno.</summary>
    public static int Movimento(Personagem p, Mesa m) => Math.Max(0, p.Dnd.Deslocamento);

    // ---------------- Limites (balanceamento) ----------------

    public const int NivelMaximo = 20;

    /// <summary>Máximo de criaturas que uma skill de invocação chama de uma vez.</summary>
    public const int InvocacaoMax = 3;

    /// <summary>Quantas skills um personagem pode saber (uma para cada tecla de 1 a 9).</summary>
    public const int SkillsConhecidasMax = 9;

    /// <summary>Hitbox desenhada: no máximo tantas casas, até tantas casas de quem usa.</summary>
    public const int HitboxCasasMax = 25;
    public const int HitboxRaioMax = 5;

    /// <summary>Máximo de rodadas que uma superfície deixada por skill pode durar.</summary>
    public const int SuperficieDuracaoMax = 10;
    public const int CondicaoDuracaoMax = 10;

    // Limites de itens: um item ajuda, não decide a luta sozinho.
    public const int ItemBonusMax = 3;          // por atributo
    public const int ItemBonusTotalMax = 4;     // somando os bônus positivos
    public const int ArmaduraMax = 6;
    public const int ArmaDadosMax = 4, ArmaFacesMax = 12, ArmaAlcanceMax = 8;

    // Limites de skills (dados, alcance e área do D&D estão no RegrasDnd)
    public const int SkillFacesMax = 12;
    public const int BuffValorMax = 4, BuffDuracaoMax = 5;

    // ---------------- XP ----------------

    /// <summary>XP para passar do nível n para o n+1.</summary>
    public static int XpParaSubir(int nivel) => 100 * nivel;

    /// <summary>XP que cada herói ganha quando um NPC cai: cresce com o nível dele (nível 1 = 25, nível 4 = 70).</summary>
    public static int XpDe(Personagem npc) => 10 + 15 * Math.Max(1, npc.Level);

    // ---------------- Lados ----------------
    public static bool Aliados(Personagem a, Personagem b) => Lados.De(a) == Lados.De(b);

    public static string Sigla(Atributo a) => a switch
    {
        Atributo.For => "FOR", Atributo.Des => "DES", Atributo.Con => "CON", Atributo.Sab => "SAB", Atributo.Car => "CAR", _ => "INT"
    };
}

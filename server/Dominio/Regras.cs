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
    // ---------------- Constantes ----------------
    public const int CustoAtaque = 2;          // PA do ataque com a arma
    public const int CasasPorPa = 2;           // 1 PA extra compra 2 casas de movimento
    public const double MultiplicadorCritico = 1.5;
    public const int DanoMinimo = 1;           // todo golpe que acerta tira pelo menos 1

    // ---------------- Atributos ----------------

    /// <summary>Atributo base + equipamentos (sem buffs). Usado para vida, PA, etc.</summary>
    public static int AtributoBase(Personagem p, Atributo a, Mesa m)
    {
        int v = a switch { Atributo.For => p.For, Atributo.Des => p.Des, Atributo.Con => p.Con, _ => p.Int };
        foreach (var e in Equipados(p, m))
            v += a switch { Atributo.For => e.BonusFor, Atributo.Des => e.BonusDes, Atributo.Con => e.BonusCon, _ => e.BonusInt };
        return Math.Max(0, v);
    }

    /// <summary>Atributo com equipamentos e buffs ativos. Usado nas rolagens.</summary>
    public static int AtributoEfetivo(Personagem p, Atributo a, Mesa m)
    {
        int v = AtributoBase(p, a, m);
        var est = m.Combate?.Ativo == true && m.Combate.Estados.TryGetValue(p.Id, out var e) ? e : null;
        if (est != null) v += est.Buffs.Where(b => b.Atributo == a).Sum(b => b.Valor);
        return Math.Max(0, v);
    }

    public static IEnumerable<Equipamento> Equipados(Personagem p, Mesa m)
    {
        foreach (var id in new[] { p.ArmaId, p.ArmaduraId, p.AmuletoId })
            if (m.Equipamento(id) is { } e) yield return e;
    }

    // ---------------- Derivados ----------------

    public static int VidaMax(Personagem p, Mesa m) => m.EhDnd ? Math.Max(1, p.Dnd.VidaMax) :
        18 + AtributoBase(p, Atributo.Con, m) * 3 + AtributoBase(p, Atributo.For, m) + (int)(1.5 * p.Level);

    public static int PaMax(Personagem p, Mesa m) =>
        1 + Teto(AtributoBase(p, Atributo.Con, m), 2) + Teto(AtributoBase(p, Atributo.Int, m), 3);

    public static int PaRegen(Personagem p, Mesa m) =>
        Teto(AtributoBase(p, Atributo.Des, m), 2) + Teto(AtributoBase(p, Atributo.Int, m), 3);

    /// <summary>Casas que anda de graça a cada turno.</summary>
    public static int Movimento(Personagem p, Mesa m) => m.EhDnd ? Math.Max(0, p.Dnd.Deslocamento) : 3 + AtributoBase(p, Atributo.Des, m) / 3;

    public static int LimiteSkills(Personagem p, Mesa m) =>
        1 + AtributoBase(p, Atributo.Int, m) / 6 + AtributoBase(p, Atributo.Des, m) / 6;

    /// <summary>Iniciativa = 1d6 + DES (rolada uma vez no começo do combate).</summary>
    public static int BonusIniciativa(Personagem p, Mesa m) => AtributoEfetivo(p, Atributo.Des, m);

    // ---------------- Dano e defesa ----------------

    /// <summary>
    /// Quanto o atributo soma no golpe. Até 7 soma inteiro; depois disso
    /// cada ponto vale 0,6 (a curva suavizada do projeto antigo).
    /// </summary>
    public static int ModAtributo(int valor) => valor <= 7 ? valor : 7 + (int)((valor - 7) * 0.6);

    /// <summary>
    /// PISO DO DADO: o atributo garante um valor mínimo em cada dado.
    /// 1 + atributo/4, nunca passando da metade do dado.
    /// Ex.: FOR 8 num d6 → nenhum dado vale menos que 3.
    /// </summary>
    public static int PisoDado(int atributo, int faces) =>
        Math.Clamp(1 + atributo / 4, 1, Math.Max(1, (int)Math.Ceiling(faces / 2.0)));

    /// <summary>Armadura fixa: 2/3 da CON + armadura equipada. Não rola dado.</summary>
    public static int Armadura(Personagem p, Mesa m)
    {
        int con = AtributoEfetivo(p, Atributo.Con, m);
        int equip = m.Equipamento(p.ArmaduraId)?.Armadura ?? 0;
        return con * 2 / 3 + equip;
    }

    /// <summary>
    /// APARO (o "momento do tanque" do projeto antigo).
    /// CON ≥ 6 dá chance de aparar: 35% + 5% por ponto acima de 6, máx. 80%.
    /// Aparo parcial: +1d4 de defesa. CON ≥ 10: aparo perfeito, +1d4 + 40% da CON.
    /// </summary>
    public static int ChanceAparo(int con) => con < 6 ? 0 : Math.Min(80, 35 + (con - 6) * 5);

    // ---------------- Custo das skills ----------------

    /// <summary>Custo em PA calculado sozinho, para o mestre não precisar balancear na mão.</summary>
    public static int CustoSkill(Skill s)
    {
        int custo;
        int max = s.Quantidade * s.Faces;
        switch (s.Categoria)
        {
            case CategoriaSkill.Cura:
                custo = max <= 10 ? 3 : max <= 15 ? 4 : max <= 25 ? 5 : 6;
                break;
            case CategoriaSkill.Buff:
                custo = 4;
                if (s.Quantidade > 3) custo += s.Quantidade - 3;              // valor do buff acima de +3
                if (s.DuracaoBuff > 3) custo += (s.DuracaoBuff - 2) / 2;      // duração longa
                break;
            case CategoriaSkill.Teleporte:
                custo = 2 + s.Alcance / 3;
                break;
            case CategoriaSkill.Invocacao:
                // 1 criatura = 3 PA, cada uma a mais +2; ficar muito tempo +1
                custo = 3 + 2 * (Math.Clamp(s.Quantidade, 1, InvocacaoMax) - 1) + (s.DuracaoBuff > 3 ? 1 : 0);
                break;
            default: // Dano
                custo = max <= 12 ? 2 : max <= 18 ? 3 : max <= 22 ? 4 : max <= 26 ? 5 :
                        max <= 30 ? 6 : max <= 36 ? 7 : max <= 45 ? 8 : 9;
                break;
        }

        if (s.Categoria is not (CategoriaSkill.Teleporte or CategoriaSkill.Invocacao))
        {
            custo += s.Formato switch
            {
                FormatoArea.Raio => Math.Max(1, s.TamanhoArea),
                FormatoArea.Cone => 1 + (s.TamanhoArea > 3 ? 1 : 0),
                FormatoArea.Linha => 1,
                FormatoArea.Livre => s.Hitbox.Count <= 1 ? 0 : s.Hitbox.Count <= 5 ? 1 : s.Hitbox.Count <= 12 ? 2 : 3,
                _ => 0
            };
            if (s.Alcance >= 7) custo += 1; // muito longe custa mais
        }

        // Recarga longa deixa a skill um pouco mais barata
        if (s.Recarga >= 3) custo -= 1;

        return Math.Clamp(custo, 1, 12);
    }

    // ---------------- Limites (balanceamento) ----------------

    public const int NivelMaximo = 20;

    /// <summary>Máximo de criaturas que uma skill de invocação chama de uma vez.</summary>
    public const int InvocacaoMax = 3;

    /// <summary>Ficar em alerta (ataque de oportunidade) custa 1 PA e encerra o turno.</summary>
    public const int CustoAlerta = 1;

    /// <summary>Quantas skills um personagem pode saber (uma para cada tecla de 1 a 9).</summary>
    public const int SkillsConhecidasMax = 9;

    /// <summary>Hitbox desenhada: no máximo tantas casas, até tantas casas de quem usa.</summary>
    public const int HitboxCasasMax = 25;
    public const int HitboxRaioMax = 5;

    /// <summary>Máximo de rodadas que uma superfície deixada por skill pode durar.</summary>
    public const int SuperficieDuracaoMax = 10;

    /// <summary>
    /// Pontos de atributo que um herói pode ter no total.
    /// Nível 1: 16. Cada nível dá +1, e a cada 2 níveis mais +1
    /// (a mesma ideia do ptslv1 + (Level-1) + Level/2 do projeto antigo).
    /// </summary>
    public static int PontosDeAtributo(int nivel) => 16 + (nivel - 1) + nivel / 2;

    /// <summary>Máximo em um atributo só (sem itens): 7 no nível 1, +1 a cada 2 níveis.</summary>
    public static int TetoAtributo(int nivel) => 7 + (nivel - 1) / 2;

    /// <summary>NPC pode passar do orçamento (é o chefão!), mas tem um teto absoluto.</summary>
    public const int TetoAtributoNpc = 20;

    public static int PontosUsados(Personagem p) => p.For + p.Des + p.Con + p.Int;

    /// <summary>Retorna o motivo se a ficha não respeita os limites; null se está tudo certo.</summary>
    public static string? ValidarFicha(Personagem p)
    {
        if (p.Level < 1 || p.Level > NivelMaximo) return $"O nível vai de 1 a {NivelMaximo}.";
        int teto = p.Npc ? TetoAtributoNpc : TetoAtributo(p.Level);
        foreach (var (nome, v) in new[] { ("FOR", p.For), ("DES", p.Des), ("CON", p.Con), ("INT", p.Int) })
        {
            if (v < 0) return $"{nome} não pode ser negativo.";
            if (v > teto) return $"{nome} {v} passa do máximo de {teto}" + (p.Npc ? "." : $" para o nível {p.Level}.");
        }
        if (!p.Npc && PontosUsados(p) > PontosDeAtributo(p.Level))
            return $"São {PontosUsados(p)} pontos, mas um herói de nível {p.Level} tem {PontosDeAtributo(p.Level)}.";
        return null;
    }

    /// <summary>Nível de herói que teria esses pontos (para o mestre ter noção do perigo de um NPC).</summary>
    public static int NivelEquivalente(Personagem p)
    {
        for (int n = 1; n <= NivelMaximo; n++)
            if (PontosDeAtributo(n) >= PontosUsados(p) && TetoAtributo(n) >= new[] { p.For, p.Des, p.Con, p.Int }.Max()) return n;
        return NivelMaximo + 1;
    }

    // Limites de itens: um item ajuda, não decide a luta sozinho.
    public const int ItemBonusMax = 3;          // por atributo
    public const int ItemBonusTotalMax = 4;     // somando os bônus positivos
    public const int ArmaduraMax = 6;
    public const int ArmaDadosMax = 4, ArmaFacesMax = 12, ArmaAlcanceMax = 8;

    // Limites de skills
    public const int SkillDadosMax = 6, SkillFacesMax = 12, SkillAlcanceMax = 10;
    public const int SkillRaioMax = 3, SkillConeMax = 5, SkillRecargaMax = 6;
    public const int BuffValorMax = 4, BuffDuracaoMax = 5;

    // ---------------- XP ----------------

    /// <summary>XP para passar do nível n para o n+1.</summary>
    public static int XpParaSubir(int nivel) => 100 * nivel;

    /// <summary>XP que cada herói ganha quando um NPC cai: depende de quão forte ele é.</summary>
    public static int XpDe(Personagem npc) => 15 + 10 * Math.Min(NivelEquivalente(npc), NivelMaximo + 1) + 5 * (npc.Level - 1);

    // ---------------- Teste de atributo ----------------
    // 2d6 + atributo contra a dificuldade. Duplo 6 sempre passa, duplo 1 sempre falha.
    public const int DificuldadeFacil = 10, DificuldadeMedia = 13, DificuldadeDificil = 16;

    // ---------------- Lados ----------------
    public static bool Aliados(Personagem a, Personagem b) => a.Npc == b.Npc;

    private static int Teto(int v, int d) => (int)Math.Ceiling(v / (double)d);

    public static string Sigla(Atributo a) => a switch
    {
        Atributo.For => "FOR", Atributo.Des => "DES", Atributo.Con => "CON", Atributo.Sab => "SAB", Atributo.Car => "CAR", _ => "INT"
    };
}

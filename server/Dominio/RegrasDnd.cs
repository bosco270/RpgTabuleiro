namespace RpgTabuleiro.Dominio;

/// <summary>
/// ===========================================================
///  REGRAS DO SISTEMA D&D (só a mecânica, inspirada no SRD 5e).
///  Nenhum conteúdo pronto: magias, itens e monstros são da mesa.
///  O SRD 5e é publicado pela Wizards of the Coast em CC-BY 4.0.
/// ===========================================================
/// </summary>
public static class RegrasDnd
{
    public const int AtributoMin = 1, AtributoMax = 30;
    public const int CdItem = 13;            // resistência contra consumíveis de dano
    // Limites das magias (uma bola de fogo tem 8d6 e vai longe)
    public const int SkillDadosMax = 20, SkillAlcanceMax = 30, SkillRaioMax = 6, SkillConeMax = 8;
    /// <summary>Usos por descanso de uma skill (golpes de guerreiro e afins).</summary>
    public const int UsosPorDescansoMax = 10;

    /// <summary>Quantos usos sobram até o descanso (int.MaxValue = sem esse limite).</summary>
    public static int UsosLivres(Personagem p, Skill s) =>
        s.UsosPorDescanso <= 0 ? int.MaxValue : Math.Max(0, s.UsosPorDescanso - p.Dnd.UsosGastos.GetValueOrDefault(s.Id));

    /// <summary>Devolve os usos: no descanso curto só os "curto"; no longo, todos.</summary>
    public static void RecuperarUsos(Personagem p, Mesa m, bool longo)
    {
        foreach (var id in p.Dnd.UsosGastos.Keys.ToList())
            if (longo || m.Skill(id)?.VoltaNoDescanso != "longo") p.Dnd.UsosGastos.Remove(id);
    }

    /// <summary>
    /// Tamanho do mapa no D&D. Cada um anda 6 casas (12 com a Disparada). Os grupos começam a uns
    /// 2 turnos de distância (~12 casas) com 2–3 casas de folga atrás de cada lado: 18 de largura.
    /// A altura precisa de pelo menos 2 movimentos (12) para dar a volta e flanquear.
    /// Bom para jogar: 24×16 (dá para manobrar sem que tudo fique a um passo).
    /// </summary>
    public const int MapaLarguraMin = 18, MapaAlturaMin = 12, MapaLarguraBoa = 24, MapaAlturaBoa = 16;

    /// <summary>Modificador: (valor − 10) ÷ 2, arredondando para baixo. 10 = +0, 14 = +2, 8 = −1.</summary>
    public static int Mod(int valor) => (int)Math.Floor((valor - 10) / 2.0);

    /// <summary>Bônus de proficiência: +2 nos níveis 1–4, +3 nos 5–8 ... +6 nos 17–20.</summary>
    public static int Proficiencia(int nivel) => 2 + (Math.Clamp(nivel, 1, 20) - 1) / 4;

    public static int Base(Personagem p, Atributo a) => a switch
    {
        Atributo.For => p.Dnd.For, Atributo.Des => p.Dnd.Des, Atributo.Con => p.Dnd.Con,
        Atributo.Int => p.Dnd.Int, Atributo.Sab => p.Dnd.Sab, _ => p.Dnd.Car
    };

    /// <summary>Valor com os buffs do combate (um buff de +2 FOR sobe o valor em 2, ou seja, +1 no modificador).</summary>
    /// <summary>O que o personagem tem equipado no D&D (armadura, mãos e itens mágicos em uso).</summary>
    public static IEnumerable<Equipamento> Equipados(Personagem p, Mesa m)
    {
        foreach (var id in new[] { p.ArmaId, p.SecundariaId, p.ArmaduraId, p.AmuletoId }.Concat(p.MagicosIds.Select(x => (int?)x)).Distinct())
            if (m.Equipamento(id) is { } e) yield return e;
    }

    public static IEnumerable<Equipamento> Magicos(Personagem p, Mesa m) =>
        Equipados(p, m).Where(e => e.Tipo == TipoEquipamento.Amuleto);

    public const int SintonizacaoMax = 3;
    public static int Sintonizados(Personagem p, Mesa m) => Magicos(p, m).Count(e => e.Sintonizacao);

    private static int BonusDeItem(Equipamento e, Atributo a) => a switch
    {
        Atributo.For => e.BonusFor, Atributo.Des => e.BonusDes, Atributo.Con => e.BonusCon,
        Atributo.Int => e.BonusInt, Atributo.Sab => e.BonusSab, _ => e.BonusCar
    };

    public static int Valor(Personagem p, Atributo a, Mesa m)
    {
        int v = Base(p, a) + Equipados(p, m).Sum(e => BonusDeItem(e, a));
        if (m.Combate?.Ativo == true && m.Combate.Estados.TryGetValue(p.Id, out var e))
            v += e.Buffs.Where(b => b.Em == "" && b.Atributo == a).Sum(b => b.Valor);
        return Math.Clamp(v, AtributoMin, AtributoMax);
    }

    public static int ModDe(Personagem p, Atributo a, Mesa m) => Mod(Valor(p, a, m));

    public static int Prof(Personagem p) => Proficiencia(p.Level);

    /// <summary>
    /// CA. Com armadura do D&D: leve = base + DES; média = base + DES (até +2); pesada = só a base.
    /// Sem armadura: a CA da ficha (a natural, que já conta a DES). Escudo +2 (ou o valor dele) e itens mágicos somam.
    /// </summary>
    public static int Ca(Personagem p, Mesa m)
    {
        var arm = m.Equipamento(p.ArmaduraId);
        int des = ModDe(p, Atributo.Des, m);
        int ca = arm is { TipoArmadura: not "" }
            ? arm.CaBase + arm.BonusMagico + arm.TipoArmadura switch { "leve" => des, "media" => Math.Min(2, des), _ => 0 }
            : p.Dnd.Ca + (arm?.Armadura ?? 0);
        if (m.Equipamento(p.SecundariaId) is { Tipo: TipoEquipamento.Escudo } esc) ca += (esc.Armadura > 0 ? esc.Armadura : 2) + esc.BonusMagico;
        ca += Magicos(p, m).Sum(e => e.BonusCa) + BuffFixo(p, m, "ca");
        return ca;
    }

    /// <summary>Dificuldade para resistir às magias: 8 + proficiência + modificador do atributo de magia.</summary>
    public static int Cd(Personagem p, Mesa m) => 8 + Prof(p) + ModDe(p, p.Dnd.AtributoMagia, m);

    /// <summary>Acerto de magia: proficiência + modificador do atributo de magia.</summary>
    public static int AcertoMagia(Personagem p, Mesa m) => Prof(p) + ModDe(p, p.Dnd.AtributoMagia, m) + BuffFixo(p, m, "acerto");

    /// <summary>Arma: usa FOR ou DES (o que a arma pedir). Proficiência sempre (sem classes por enquanto).</summary>
    public static Atributo AtributoArma(Equipamento? arma) => arma?.Atributo == Atributo.Des ? Atributo.Des : Atributo.For;
    /// <summary>Acuidade: usa o melhor entre FOR e DES. Arma de distância usa DES; o resto, FOR.</summary>
    public static Atributo AtributoArma(Personagem p, Equipamento? arma, Mesa m) =>
        arma != null && arma.Tem("acuidade") ? (ModDe(p, Atributo.Des, m) > ModDe(p, Atributo.For, m) ? Atributo.Des : Atributo.For) : AtributoArma(arma);
    public static int AcertoArma(Personagem p, Equipamento? arma, Mesa m) => Prof(p) + ModDe(p, AtributoArma(p, arma, m), m) + (arma?.BonusMagico ?? 0) + BuffFixo(p, m, "acerto");

    /// <summary>Buffs ativos de um tipo (ca, acerto) somados. Fora do combate não há buff.</summary>
    public static int BuffFixo(Personagem p, Mesa m, string em) =>
        m.Combate?.Ativo == true && m.Combate.Estados.TryGetValue(p.Id, out var e) ? e.Buffs.Where(b => b.Em == em).Sum(b => b.Valor) : 0;

    /// <summary>"+2 FOR", "+2 na CA", "+1 no acerto", "+1d4 de dano": o efeito do buff em palavras curtas.</summary>
    public static string TextoBuff(string em, int valor, int faces, Atributo atributo)
    {
        string s = valor > 0 ? "+" : "";
        return em switch
        {
            "ca" => $"{s}{valor} na CA",
            "acerto" => $"{s}{valor} no acerto",
            "dano" => faces > 1 ? $"+{valor}d{faces} de dano nos golpes" : $"+{valor} de dano nos golpes",
            _ => $"{s}{valor} {Regras.Sigla(atributo)}",
        };
    }

    public static int Resistencia(Personagem p, Atributo a, Mesa m) =>
        ModDe(p, a, m) + (p.Dnd.Resistencias.Contains(a) ? Prof(p) : 0) + Magicos(p, m).Sum(e => e.BonusResistencia);

    /// <summary>A segunda arma pode atacar (ação bônus) se as duas forem leves.</summary>
    public static bool PodeDuasArmas(Personagem p, Mesa m) =>
        m.Equipamento(p.ArmaId) is { Tipo: TipoEquipamento.Arma } a && a.Tem("leve")
        && m.Equipamento(p.SecundariaId) is { Tipo: TipoEquipamento.Arma } b && b.Tem("leve");

    public static int Iniciativa(Personagem p, Mesa m) => ModDe(p, Atributo.Des, m);

    /// <summary>Níveis em que se ganha +2 para distribuir nos atributos (no máximo 20 em cada).</summary>
    public static readonly int[] NiveisDeMelhoria = { 4, 8, 12, 16, 19 };
    public const int AtributoMaxPorPontos = 20;
    public static int PontosAtributo(int nivel) => 2 * NiveisDeMelhoria.Count(n => n <= nivel);
    public static int PontosLivres(Personagem p) => p.Npc ? 0 : Math.Max(0, PontosAtributo(p.Level) - p.Dnd.PontosAtributoUsados);

    /// <summary>
    /// Subiu de nível no D&D: a vida máxima cresce a média do dado de vida + CON (mínimo 1), e a vida atual junto.
    /// Devolve o texto para a crônica.
    /// </summary>
    public static string SubirNivel(Personagem p)
    {
        int ganho = Math.Max(1, p.Dnd.DadoVida / 2 + 1 + Mod(p.Dnd.Con));
        p.Dnd.VidaMax += ganho;
        p.VidaAtual += ganho;
        int livres = PontosLivres(p);
        var antes = p.Dnd.Espacos.ToList();
        AplicarConjurador(p);
        bool espacosNovos = !antes.SequenceEqual(p.Dnd.Espacos);
        int ataques = AtaquesPorAcao(p), ataquesAntes = AtaquesPorAcao(p, p.Level - 1);
        return $" Vida máxima +{ganho} ({p.Dnd.VidaMax})." +
               (espacosNovos ? $" Espaços de magia agora {string.Join("/", p.Dnd.Espacos.Where(n => n > 0))}." : "") +
               (ataques > ataquesAntes ? $" Ataque extra: {ataques} ataques por ação." : "") +
               (NiveisDeMelhoria.Contains(p.Level) && !p.Npc ? $" Ganhou 2 pontos de atributo ({livres} para distribuir na ficha)." : "") +
               (p.Level is 5 or 9 or 13 or 17 ? $" Proficiência agora {Sinal(Proficiencia(p.Level))}." : "");
    }

    /// <summary>Espaços de magia de um conjurador completo por nível de personagem (mecânica do SRD 5.1).</summary>
    private static readonly int[][] EspacosCompleto =
    {
        new[] { 2 }, new[] { 3 }, new[] { 4, 2 }, new[] { 4, 3 }, new[] { 4, 3, 2 }, new[] { 4, 3, 3 }, new[] { 4, 3, 3, 1 }, new[] { 4, 3, 3, 2 },
        new[] { 4, 3, 3, 3, 1 }, new[] { 4, 3, 3, 3, 2 }, new[] { 4, 3, 3, 3, 2, 1 }, new[] { 4, 3, 3, 3, 2, 1 }, new[] { 4, 3, 3, 3, 2, 1, 1 },
        new[] { 4, 3, 3, 3, 2, 1, 1 }, new[] { 4, 3, 3, 3, 2, 1, 1, 1 }, new[] { 4, 3, 3, 3, 2, 1, 1, 1 }, new[] { 4, 3, 3, 3, 2, 1, 1, 1, 1 },
        new[] { 4, 3, 3, 3, 3, 1, 1, 1, 1 }, new[] { 4, 3, 3, 3, 3, 2, 1, 1, 1 }, new[] { 4, 3, 3, 3, 3, 2, 2, 1, 1 },
    };
    public static readonly string[] TiposConjurador = { "manual", "completo", "meio", "nenhum" };

    /// <summary>Espaços de magia para o tipo de conjurador e o nível (meio conjurador começa no nível 2).</summary>
    public static List<int> EspacosPara(string tipo, int nivel)
    {
        int n = Math.Clamp(nivel, 1, 20);
        int[] linha = tipo switch
        {
            "completo" => EspacosCompleto[n - 1],
            "meio" when n >= 2 => EspacosCompleto[(n + 1) / 2 - 1],
            _ => Array.Empty<int>(),
        };
        return Enumerable.Range(0, 9).Select(i => i < linha.Length ? linha[i] : 0).ToList();
    }

    /// <summary>Fora do "manual", os espaços seguem a tabela do nível (os gastos não passam do novo total).</summary>
    public static void AplicarConjurador(Personagem p)
    {
        if (p.Dnd.Conjurador is not ("completo" or "meio" or "nenhum")) return;
        p.Dnd.Espacos = EspacosPara(p.Dnd.Conjurador, p.Level);
        for (int i = 0; i < 9; i++) p.Dnd.EspacosUsados[i] = Math.Min(p.Dnd.EspacosUsados[i], p.Dnd.Espacos[i]);
    }

    /// <summary>Ataques com arma por ação: 1, mais o ataque extra nos níveis 5, 11 e 20 (até onde a ficha manda).</summary>
    public static int AtaquesPorAcao(Personagem p, int? nivel = null)
    {
        int n = nivel ?? p.Level;
        return 1 + new[] { 5, 11, 20 }.Take(Math.Clamp(p.Dnd.AtaquesExtras, 0, 3)).Count(x => n >= x);
    }

    public static int EspacosLivres(Personagem p, int nivel) =>
        nivel < 1 || nivel > 9 ? 0 : Math.Max(0, p.Dnd.Espacos[nivel - 1] - p.Dnd.EspacosUsados[nivel - 1]);

    /// <summary>Herói no chão que ainda pode voltar (rola testes contra a morte).</summary>
    public static bool Caido(Personagem p, Mesa m) => !p.Npc && p.VidaAtual <= 0 && !p.Dnd.Morto && p.NoTabuleiro;

    public static readonly Atributo[] Seis = { Atributo.For, Atributo.Des, Atributo.Con, Atributo.Int, Atributo.Sab, Atributo.Car };

    public static string Sinal(int v) => v >= 0 ? $"+{v}" : $"{v}";

    /// <summary>Confere a ficha D&D; devolve o motivo do problema ou null.</summary>
    public static string? Validar(FichaDnd f)
    {
        foreach (var a in Seis)
        {
            int v = a switch { Atributo.For => f.For, Atributo.Des => f.Des, Atributo.Con => f.Con, Atributo.Int => f.Int, Atributo.Sab => f.Sab, _ => f.Car };
            if (v < AtributoMin || v > AtributoMax) return $"{Regras.Sigla(a)} vai de {AtributoMin} a {AtributoMax}.";
        }
        if (f.VidaMax < 1 || f.VidaMax > 999) return "A vida máxima vai de 1 a 999.";
        if (f.Ca < 1 || f.Ca > 30) return "A CA vai de 1 a 30.";
        if (f.Deslocamento < 0 || f.Deslocamento > 20) return "O deslocamento vai de 0 a 20 casas.";
        if (f.Espacos.Count != 9 || f.Espacos.Any(e => e < 0 || e > 9)) return "Os espaços de magia vão de 0 a 9 por nível.";
        if (f.DadoVida is not (6 or 8 or 10 or 12)) return "O dado de vida é d6, d8, d10 ou d12.";
        return null;
    }

    /// <summary>
    /// Mesa antiga ainda no Legado (descontinuado e removido): passa para o D&amp;D ao carregar.
    /// Encerra um combate pela metade, enche a vida pela ficha D&amp;D e cresce o mapa até o mínimo.
    /// Retorna true se converteu.
    /// </summary>
    public static bool ConverterLegado(Mesa m)
    {
        if (m.Sistema == Sistemas.Dnd) return false;
        m.Sistema = Sistemas.Dnd;
        if (m.Combate != null) m.Combate.Ativo = false;
        foreach (var p in m.Personagens) p.VidaAtual = Regras.VidaMax(p, m);
        m.Mapa.Largura = Math.Max(m.Mapa.Largura, MapaLarguraMin);
        m.Mapa.Altura = Math.Max(m.Mapa.Altura, MapaAlturaMin);
        MotorCombate.Registrar(m, "sistema", "📘 O sistema Legado saiu do jogo: esta mesa agora joga com as regras atuais (d20 contra a CA, ação, ação bônus e reação). " +
            "As skills antigas ficam guardadas; crie as novas em Preparar → Skills.");
        return true;
    }
}

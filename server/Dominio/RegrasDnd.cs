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
    // Limites das magias no D&D (maiores que no Legado: uma bola de fogo tem 8d6 e vai longe)
    public const int SkillDadosMax = 20, SkillAlcanceMax = 30, SkillRaioMax = 6, SkillConeMax = 8;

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
    public static int Valor(Personagem p, Atributo a, Mesa m)
    {
        int v = Base(p, a);
        if (m.Combate?.Ativo == true && m.Combate.Estados.TryGetValue(p.Id, out var e))
            v += e.Buffs.Where(b => b.Atributo == a).Sum(b => b.Valor);
        return Math.Clamp(v, AtributoMin, AtributoMax);
    }

    public static int ModDe(Personagem p, Atributo a, Mesa m) => Mod(Valor(p, a, m));

    public static int Prof(Personagem p) => Proficiencia(p.Level);

    /// <summary>CA = a da ficha + armadura equipada.</summary>
    public static int Ca(Personagem p, Mesa m) => p.Dnd.Ca + (m.Equipamento(p.ArmaduraId)?.Armadura ?? 0);

    /// <summary>Dificuldade para resistir às magias: 8 + proficiência + modificador do atributo de magia.</summary>
    public static int Cd(Personagem p, Mesa m) => 8 + Prof(p) + ModDe(p, p.Dnd.AtributoMagia, m);

    /// <summary>Acerto de magia: proficiência + modificador do atributo de magia.</summary>
    public static int AcertoMagia(Personagem p, Mesa m) => Prof(p) + ModDe(p, p.Dnd.AtributoMagia, m);

    /// <summary>Arma: usa FOR ou DES (o que a arma pedir). Proficiência sempre (sem classes por enquanto).</summary>
    public static Atributo AtributoArma(Equipamento? arma) => arma?.Atributo == Atributo.Des ? Atributo.Des : Atributo.For;
    public static int AcertoArma(Personagem p, Equipamento? arma, Mesa m) => Prof(p) + ModDe(p, AtributoArma(arma), m);

    public static int Resistencia(Personagem p, Atributo a, Mesa m) =>
        ModDe(p, a, m) + (p.Dnd.Resistencias.Contains(a) ? Prof(p) : 0);

    public static int Iniciativa(Personagem p, Mesa m) => ModDe(p, Atributo.Des, m);

    public static int EspacosLivres(Personagem p, int nivel) =>
        nivel < 1 || nivel > 9 ? 0 : Math.Max(0, p.Dnd.Espacos[nivel - 1] - p.Dnd.EspacosUsados[nivel - 1]);

    /// <summary>Herói no chão que ainda pode voltar (rola testes contra a morte).</summary>
    public static bool Caido(Personagem p, Mesa m) => m.EhDnd && !p.Npc && p.VidaAtual <= 0 && !p.Dnd.Morto && p.NoTabuleiro;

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
}

namespace RpgTabuleiro.Dominio;

/// <summary>
/// ===========================================================
///  NARRADOR — o log de combate.
///
///  Este arquivo é só texto: aqui não tem regra nenhuma, só a
///  forma de contar o que aconteceu. Pode mexer à vontade, mudar
///  emoji, frase, moldura... o resto do jogo não depende disso.
///  (Mesmo estilo do GerarLog* do RpgCombatLog antigo.)
/// ===========================================================
/// </summary>
public static class Narrador
{
    public const string Separador = "━━━━━━━━━━━━━━━━━━━━━━━━━━━━";

    /// <summary>O que aconteceu com um alvo atingido.</summary>
    public class Impacto
    {
        public string Alvo { get; set; } = "";
        public int Dano { get; set; }
        public int VidaAtual { get; set; }
        public int VidaMax { get; set; }
        public bool Morreu { get; set; }
        public string Buffs { get; set; } = "";
    }

    // ---------------------------------------------------------- buff

    public static string Buff(string conjurador, Skill skill, List<(string alvo, string buffs)> alvos)
    {
        string sinal = skill.Quantidade < 0 ? "" : "+";
        string efeito = skill.Quantidade < 0 ? "Enfraquecimento" : "Fortalecimento";
        var linhas = new List<string>
        {
            $"✨ {conjurador} conjurou [{skill.Nome}]!",
            skill.Quantidade == 0 ? $"╰─ Efeito por {skill.DuracaoBuff} turno{(skill.DuracaoBuff == 1 ? "" : "s")}:"
                : $"╰─ {efeito}: {sinal}{skill.Quantidade} {Regras.Sigla(skill.Atributo)} por {skill.DuracaoBuff} turnos",
            "",
            Separador
        };
        if (alvos.Count == 0) linhas.Add("💨 ...ninguém foi afetado.");
        foreach (var a in alvos) linhas.Add($"✨ {a.alvo}{a.buffs}");
        return string.Join("\n", linhas);
    }

    // ---------------------------------------------------------- outros

    public static string Teleporte(string quem, Skill skill, Pos de, Pos para) =>
        $"🌀 {quem} usou [{skill.Nome}] e sumiu num estalo!\n" +
        $"╰─ Reapareceu {Grade.Distancia(de, para)} casas adiante.";

    public static string Invocacao(string quem, Skill skill, string criatura, int qtd, int turnos) =>
        $"🐾 {quem} usou [{skill.Nome}]!\n" +
        $"╰─ {(qtd == 1 ? $"Um {criatura} apareceu" : $"{qtd}× {criatura} apareceram")} " +
        (turnos > 0 ? $"e fica{(qtd == 1 ? "" : "m")} {turnos} turno{(turnos == 1 ? "" : "s")}." : "e luta até o fim do combate.");

    public static string Movimento(string quem, int casas) =>
        $"👣 {quem} avançou {casas} casa{(casas == 1 ? "" : "s")}.";

    public static string InicioCombate(int participantes) =>
        $"⚔️  COMBATE INICIADO!\n{Separador}\n{participantes} combatentes rolam iniciativa (1d6 + DES):";

    public static string Iniciativa(List<(string nome, int valor)> ordem) =>
        string.Join("\n", ordem.Select((o, i) => $"{(i == ordem.Count - 1 ? "╰─" : "├─")} {i + 1}º {o.nome} — {o.valor}"));

    public static string NovaRodada(int rodada) => $"══════════  RODADA {rodada}  ══════════";

    public static string FimTurno(string quem, string buffsAtivos, List<string> expirados)
    {
        var linhas = new List<string> { $"⏳ Fim de turno de {quem}" };
        if (!string.IsNullOrEmpty(buffsAtivos)) linhas.Add($"   Buffs ativos{buffsAtivos}");
        foreach (var e in expirados) linhas.Add($"   💨 {e} perdeu o efeito.");
        return string.Join("\n", linhas);
    }

    public static string Morte(string quem) => $"☠️ {quem} caiu!";

    public static string Vitoria(bool jogadoresVenceram) => jogadoresVenceram
        ? $"🏆 VITÓRIA! Os heróis venceram o combate.\n{Separador}"
        : $"💀 DERROTA... Os heróis tombaram.\n{Separador}";

    public static string FimCombate() => $"🏳️ O mestre encerrou o combate.\n{Separador}";

    public static string RolagemLivre(string quem, Rolagem r, string? motivo) =>
        $"🎲 {quem} rolou {r.Notacao()}{(string.IsNullOrWhiteSpace(motivo) ? "" : $" — {motivo}")}\n" +
        $"╰─ {r.Formatado()}{(r.Bonus != 0 ? $" {(r.Bonus > 0 ? "+" : "")}{r.Bonus}" : "")} → {r.Total}" +
        (r.Critico ? "  ⚡ MÁXIMO!" : "");

    // ---------------------------------------------------------- pedaços

    /// <summary>"FOR 5" ou "FOR 3 (💪+2) = 5", igual ao projeto antigo.</summary>
    public static string Buffs(EstadoCombatente? e)
    {
        if (e == null || e.Buffs.Count == 0) return "";
        return $" [{string.Join(" ", e.Buffs.Select(b => $"{b.Nome}({b.TurnosRestantes}t)"))}]";
    }

    /// <summary>Condições no formato " ⟨🤢Envenenado 2t · 🔥Queimando 1t⟩".</summary>
    public static string Condicoes(EstadoCombatente? e)
    {
        if (e == null || e.Condicoes.Count == 0) return "";
        return $" ⟨{string.Join(" · ", e.Condicoes.Select(c => $"{Efeitos.Emoji(c.Tipo)}{Efeitos.Nome(c.Tipo)} {c.Turnos}t"))}⟩";
    }

    private static string Estado(Impacto imp) =>
        $"🛡️  {imp.Alvo}: {imp.VidaAtual}/{imp.VidaMax} HP{imp.Buffs}" + (imp.Morreu ? " ☠️ CAIU!" : "");

    private static string Forma(Skill s) => s.Formato switch
    {
        FormatoArea.Raio => $"explosão de raio {s.TamanhoArea}",
        FormatoArea.Linha => $"linha de {s.Alcance} casas",
        FormatoArea.Cone => $"cone de {s.TamanhoArea} casas",
        _ => ""
    };
}

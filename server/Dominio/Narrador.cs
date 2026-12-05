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
        public int Armadura { get; set; }
        public int AparoExtra { get; set; }
        public string? TipoAparo { get; set; }
        public int Dano { get; set; }
        public int VidaAtual { get; set; }
        public int VidaMax { get; set; }
        public bool Morreu { get; set; }
        public string Buffs { get; set; } = "";
    }

    // ---------------------------------------------------------- ataque

    public static string Ataque(string atacante, string arma, Rolagem rolagem, string atributoInfo,
        int bonusAtributo, bool critico, Impacto imp, string buffsAtacante)
    {
        int total = rolagem.SomaDados + bonusAtributo;
        var critTxt = critico ? $" × {Regras.MultiplicadorCritico} ⚡ CRÍTICO = {(int)(total * Regras.MultiplicadorCritico)}" : "";
        return
            $"⚔️ {atacante} atacou {imp.Alvo} com [{arma}]!\n" +
            $"╭─ Ataque: {rolagem.Formatado()} + {atributoInfo} = {total}{critTxt}\n" +
            $"╰─ Defesa: {DefesaTexto(imp)}\n" +
            $"\n" +
            $"💥 Dano final: {imp.Dano}{(imp.Dano == Regras.DanoMinimo ? " (de raspão)" : "")}\n" +
            $"{Separador}\n" +
            $"🗡️  {atacante}{buffsAtacante}\n" +
            Estado(imp);
    }

    // ---------------------------------------------------------- skill de dano

    public static string SkillDano(string conjurador, Skill skill, Rolagem rolagem, string atributoInfo,
        int bonusAtributo, bool critico, List<Impacto> impactos, string buffsConjurador)
    {
        int total = rolagem.SomaDados + bonusAtributo;
        int bruto = critico ? (int)(total * Regras.MultiplicadorCritico) : total;
        var critTxt = critico ? $" × {Regras.MultiplicadorCritico} ⚡ CRÍTICO = {bruto}" : "";

        var area = skill.Formato == FormatoArea.Alvo ? "" : $" ({Forma(skill)})";
        var linhas = new List<string>
        {
            $"🔥 {conjurador} conjurou [{skill.Nome}]{area}!",
            $"╭─ Ataque: {rolagem.Formatado()} + {atributoInfo} = {total}{critTxt}"
        };

        if (impactos.Count == 0)
        {
            linhas.Add("╰─ ...mas não atingiu ninguém.");
        }
        else if (impactos.Count == 1)
        {
            var imp = impactos[0];
            linhas.Add($"╰─ Defesa de {imp.Alvo}: {DefesaTexto(imp)}");
            linhas.Add("");
            linhas.Add($"💥 Dano final: {imp.Dano}{(imp.Dano == Regras.DanoMinimo ? " (de raspão)" : "")}");
            linhas.Add(Separador);
            linhas.Add($"🔮 {conjurador}{buffsConjurador}");
            linhas.Add(Estado(imp));
        }
        else
        {
            for (int i = 0; i < impactos.Count; i++)
            {
                var imp = impactos[i];
                var canto = i == impactos.Count - 1 ? "╰─" : "├─";
                linhas.Add($"{canto} {imp.Alvo}: defesa {DefesaTexto(imp)} → 💥 {imp.Dano}");
            }
            linhas.Add(Separador);
            linhas.Add($"🔮 {conjurador}{buffsConjurador}");
            foreach (var imp in impactos) linhas.Add(Estado(imp));
        }
        return string.Join("\n", linhas);
    }

    // ---------------------------------------------------------- cura

    public static string Cura(string curador, Skill skill, Rolagem rolagem, string atributoInfo, int bonus,
        List<(string alvo, int curado, int vida, int vidaMax)> curados, string buffsCurador)
    {
        int total = rolagem.SomaDados + bonus;
        var linhas = new List<string>
        {
            $"✨ {curador} conjurou [{skill.Nome}]{(skill.Formato == FormatoArea.Alvo ? "" : $" ({Forma(skill)})")}!",
            $"╰─ Cura: {rolagem.Formatado()} + {atributoInfo} = {total}",
            ""
        };
        if (curados.Count == 0) linhas.Add("💨 A luz se espalhou, mas não havia ninguém para curar.");
        foreach (var c in curados) linhas.Add($"💚 {c.alvo}: +{c.curado} HP");
        linhas.Add(Separador);
        linhas.Add($"🔮 {curador}{buffsCurador}");
        foreach (var c in curados) linhas.Add($"❤️  {c.alvo}: {c.vida}/{c.vidaMax} HP");
        return string.Join("\n", linhas);
    }

    // ---------------------------------------------------------- buff

    public static string Buff(string conjurador, Skill skill, List<(string alvo, string buffs)> alvos)
    {
        string sinal = skill.Quantidade < 0 ? "" : "+";
        string efeito = skill.Quantidade < 0 ? "Enfraquecimento" : "Fortalecimento";
        var linhas = new List<string>
        {
            $"✨ {conjurador} conjurou [{skill.Nome}]!",
            $"╰─ {efeito}: {sinal}{skill.Quantidade} {Regras.Sigla(skill.Atributo)} por {skill.DuracaoBuff} turnos",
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

    public static string Movimento(string quem, int casas, int paGasto) =>
        paGasto > 0
            ? $"👣 {quem} avançou {casas} casa{(casas == 1 ? "" : "s")} (gastou {paGasto} PA no fôlego extra)."
            : $"👣 {quem} avançou {casas} casa{(casas == 1 ? "" : "s")}.";

    public static string InicioCombate(int participantes) =>
        $"⚔️  COMBATE INICIADO!\n{Separador}\n{participantes} combatentes rolam iniciativa (1d6 + DES):";

    public static string Iniciativa(List<(string nome, int valor)> ordem) =>
        string.Join("\n", ordem.Select((o, i) => $"{(i == ordem.Count - 1 ? "╰─" : "├─")} {i + 1}º {o.nome} — {o.valor}"));

    public static string NovaRodada(int rodada) => $"══════════  RODADA {rodada}  ══════════";

    public static string InicioTurno(string quem, int pa, int paMax, int movimento) =>
        $"▶ Vez de {quem} — PA {pa}/{paMax} · Movimento {movimento} casas";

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
    public static string AtributoInfo(Atributo a, int baseValor, int efetivo, int bonusUsado)
    {
        var sigla = Regras.Sigla(a);
        if (efetivo != baseValor)
        {
            int buff = efetivo - baseValor;
            return $"{sigla} {baseValor} (💪{(buff > 0 ? "+" : "")}{buff}) → {bonusUsado}";
        }
        // acima de 7 o atributo soma menos (curva suavizada): mostra os dois
        return efetivo != bonusUsado ? $"{sigla} {efetivo} → {bonusUsado}" : $"{sigla} {bonusUsado}";
    }

    /// <summary>Lista de buffs no formato " [Bênção(2t) Fúria(1t)]".</summary>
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

    private static string DefesaTexto(Impacto imp)
    {
        var txt = $"Armadura {imp.Armadura}";
        if (imp.TipoAparo != null) txt += $" {imp.TipoAparo} +{imp.AparoExtra}";
        return txt + $" = {imp.Armadura + imp.AparoExtra}";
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

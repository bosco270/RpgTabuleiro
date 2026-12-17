namespace RpgTabuleiro.Dominio;

// =====================================================================
//  As regras do D&D: o turno (ação, ação bônus, movimento, reação), o acerto
//  (d20 contra a CA), as resistências, os espaços de magia e a morte.
//  O resto do motor (tabuleiro, linha de visão, condições, superfícies,
//  saque, crônica, animação) fica nos outros arquivos do MotorCombate.
//  Ataque com arma, magias e consumíveis ficam em MotorCombate.Dnd.*.cs.
// =====================================================================
public partial class MotorCombate
{
    // ------------------------------------------------------------ rolagens

    /// <summary>
    /// Rola o d20 do acerto (ou de uma resistência) com vantagem ou desvantagem.
    /// Devolve o dado que vale primeiro na lista; o descartado vai junto para aparecer na tela.
    /// </summary>
    private (Rolagem vale, List<Rolagem> todas, string modo) RolarD20(Mesa m, Personagem quem, int bonus, string rotulo, int vantagens, int desvantagens)
    {
        // o mestre pode ter dado vantagem/desvantagem para a próxima rolagem
        if (m.Combate?.Ativo == true && m.Combate.Estados.TryGetValue(quem.Id, out var est) && est.ProximaRolagem != "")
        {
            if (est.ProximaRolagem == "vantagem") vantagens++; else desvantagens++;
            est.ProximaRolagem = "";
        }
        string modo = vantagens > 0 && desvantagens == 0 ? "vantagem" : desvantagens > 0 && vantagens == 0 ? "desvantagem" : "";
        // abençoado soma 1d4, amaldiçoado tira 1d4 (vale nos dois d20 da vantagem)
        if (m.Combate?.Ativo == true && m.Combate.Estados.TryGetValue(quem.Id, out var eb))
        {
            bool bencao = eb.Condicoes.Any(c => c.Tipo == "abencoado"), maldicao = eb.Condicoes.Any(c => c.Tipo == "amaldicoado");
            if (bencao != maldicao)
            {
                int d4 = dados.Rolar(1, 4).Total;
                bonus += bencao ? d4 : -d4;
                rotulo += bencao ? $" (bênção +{d4})" : $" (maldição −{d4})";
            }
        }
        var a = dados.Rolar(1, 20, bonus, rotulo: rotulo, skin: SkinDe(m, quem));
        if (modo == "") return (a, new() { a }, modo);
        var b = dados.Rolar(1, 20, bonus, rotulo: rotulo, skin: SkinDe(m, quem));
        bool ficaA = modo == "vantagem" ? a.Naturais[0] >= b.Naturais[0] : a.Naturais[0] <= b.Naturais[0];
        var (vale, fora) = ficaA ? (a, b) : (b, a);
        fora.Rotulo += " (descartado)";
        vale.Rotulo += modo == "vantagem" ? " (vantagem)" : " (desvantagem)";
        return (vale, new() { vale, fora }, modo);
    }

    /// <summary>Vantagem e desvantagem que vêm da situação no tabuleiro.</summary>
    private static (int vant, int desv, List<string> porque) Situacao(Mesa m, Personagem atacante, Personagem alvo, bool aDistancia)
    {
        int v = 0, d = 0;
        var porque = new List<string>();
        var ea = m.Combate!.Estado(alvo.Id);
        if (ea.Condicoes.Any(c => c.Tipo is "atordoado" or "congelado")) { v++; porque.Add($"{alvo.Nome} não consegue se defender"); }
        if (RegrasDnd.Caido(alvo, m)) { v++; porque.Add($"{alvo.Nome} está caído"); }
        if (ea.Condicoes.Any(c => c.Tipo == "derrubado"))
        {
            if (aDistancia) { d++; porque.Add($"{alvo.Nome} está no chão (difícil de acertar de longe)"); }
            else { v++; porque.Add($"{alvo.Nome} está no chão"); }
        }
        var eat = m.Combate.Estado(atacante.Id);
        if (eat.Condicoes.Any(c => c.Tipo == "derrubado")) { d++; porque.Add($"{atacante.Nome} ataca do chão"); }
        if (ea.Condicoes.Any(c => c.Tipo == "invisivel")) { d++; porque.Add($"não dá para ver {alvo.Nome}"); }
        if (eat.Condicoes.Any(c => c.Tipo == "invisivel")) { v++; porque.Add($"{atacante.Nome} ataca sem ser visto"); }
        if (eat.Condicoes.Any(c => c.Tipo == "cego")) { d++; porque.Add($"{atacante.Nome} está cego"); }
        if (ea.Condicoes.Any(c => c.Tipo == "cego")) { v++; porque.Add($"{alvo.Nome} está cego"); }
        if (ea.Condicoes.Any(c => c.Tipo == "preso")) { v++; porque.Add($"{alvo.Nome} está preso"); }
        if (eat.Condicoes.Any(c => c.Tipo == "amedrontado")) { d++; porque.Add($"{atacante.Nome} está com medo"); }
        if (aDistancia && atacante.NoTabuleiro)
        {
            bool colado = m.Personagens.Any(o => o.Vivo && o.NoTabuleiro && !Regras.Aliados(o, atacante)
                && Grade.DistanciaCorpos(atacante.Ancora, atacante.Tam, o.Ancora, o.Tam) <= 1);
            if (colado) { d++; porque.Add("atirando com inimigo colado"); }
        }
        return (v, d, porque);
    }

    /// <summary>Rola o dano (no crítico, os dados dobram).</summary>
    private Rolagem RolarDano(Mesa m, Personagem quem, int qtd, int faces, int bonus, bool critico, string rotulo)
        => dados.Rolar(critico ? qtd * 2 : qtd, faces, bonus, piso: PisoSorte(m, quem, faces), rotulo: rotulo + (critico ? " (crítico)" : ""), skin: SkinDe(m, quem));

    /// <summary>Sorte suave: o dado de dano ou de cura não rola menos que a metade (d8 → no mínimo 4).</summary>
    public static int PisoSorte(Mesa m, Personagem? quem, int faces)
    {
        bool vale = m.SorteSuave == "todos" || (m.SorteSuave == "herois" && quem != null && !quem.Npc && (quem.InvocadoPor == null || m.Personagem(quem.InvocadoPor.Value)?.Npc == false));
        return vale ? Math.Max(1, (faces + 1) / 2) : 1;
    }

    /// <summary>Tira vida no sistema D&D (sem armadura fixa nem aparo: a CA já decidiu se acertou).</summary>
    private Narrador.Impacto Ferir(Mesa m, Personagem alvo, int dano)
    {
        dano = Math.Max(0, dano);
        MarcarDanoConcentracao(m, alvo, dano); // no 5e o teste vale mesmo se a vida temporária segurar tudo
        // a vida temporária apanha primeiro
        if (alvo.VidaTemp > 0 && dano > 0)
        {
            int absorve = Math.Min(alvo.VidaTemp, dano);
            alvo.VidaTemp -= absorve;
            dano -= absorve;
        }
        bool jaCaido = alvo.VidaAtual <= 0; // herói caído: o dano vira falha no teste contra a morte (FalhaCaido)
        var imp = new Narrador.Impacto { Alvo = alvo.Nome, Dano = dano };
        Contar(m, alvo, Math.Min(dano, alvo.VidaAtual), 0);
        alvo.VidaAtual = Math.Max(0, alvo.VidaAtual - dano);
        imp.VidaAtual = alvo.VidaAtual;
        imp.VidaMax = Regras.VidaMax(alvo, m);
        imp.Morreu = !alvo.Vivo && !jaCaido;
        // NPC no D&D morre direto; herói cai e vai rolar testes contra a morte
        if (imp.Morreu && alvo.Npc) alvo.Dnd.Morto = true;
        return imp;
    }

    private static string LinhaVida(Personagem a, Mesa m) => $"🛡️  {a.Nome}: {a.VidaAtual}/{Regras.VidaMax(a, m)} HP" + (a.VidaTemp > 0 ? $" (+{a.VidaTemp} de escudo)" : "");

    private static string Acerto(Rolagem r, int ca, bool acertou, bool critico, string modo) =>
        $"d20 [{r.Naturais[0]}] {RegrasDnd.Sinal(r.Bonus)} = {r.Total} contra CA {ca}" +
        (modo != "" ? $" ({modo})" : "") +
        (critico ? " → ✦ CRÍTICO!" : r.Naturais[0] == 1 ? " → 1 natural, errou" : acertou ? " → acertou" : " → errou");

    // ------------------------------------------------------------ turno

    private void DndComecarTurno(Personagem p, EstadoCombatente e, Mesa m)
    {
        e.AcaoUsada = e.BonusUsada = e.ReacaoUsada = e.Atacou = false;
        e.Trespassou = e.CorteDuplo = false;
        e.AtaquesFeitos = 0;
        e.MovimentoRestante = Regras.Movimento(p, m);
        if (e.Condicoes.Any(x => x.Tipo is "congelado" or "preso")) e.MovimentoRestante = 0;
        else if (e.Condicoes.Any(x => x.Tipo == "acelerado") && !e.Condicoes.Any(x => x.Tipo == "lento")) e.MovimentoRestante *= 2;
        else if (e.Condicoes.Any(x => x.Tipo == "lento")) e.MovimentoRestante /= 2;
        if (e.Condicoes.Any(x => x.Tipo == "atrasado")) e.MovimentoRestante = Math.Max(0, e.MovimentoRestante - 2);
        // derrubado: levanta gastando metade do movimento
        if (e.Condicoes.RemoveAll(x => x.Tipo == "derrubado") > 0) e.MovimentoRestante /= 2;
    }

    private static string InicioTurnoDnd(Personagem p, EstadoCombatente e) =>
        $"▶ Vez de {p.Nome} — Ação · Ação bônus · Movimento {e.MovimentoRestante} casas";

    private static void GastarAcao(EstadoCombatente est, string uso, string nome)
    {
        if (uso == "bonus")
        {
            if (est.BonusUsada) throw new RegraException($"A ação bônus deste turno já foi usada ({nome} precisa dela).");
            est.BonusUsada = true;
        }
        else
        {
            if (est.AcaoUsada) throw new RegraException($"A ação deste turno já foi usada ({nome} precisa dela).");
            est.AcaoUsada = true;
        }
    }

    /// <summary>Disparada: gasta a ação para andar o deslocamento de novo.</summary>
    public void Disparada(Mesa m, int personagemId)
    {
        var (p, est) = VezDe(m, personagemId);
        GastarAcao(est, "acao", "a Disparada");
        int mais = Regras.Movimento(p, m);
        if (est.Condicoes.Any(x => x.Tipo == "congelado")) mais = 0;
        est.MovimentoRestante += mais;
        Registrar(m, "acao", $"💨 {p.Nome} usou a ação para correr: +{mais} casas de movimento.", autor: p).Som = "passos";
    }

    /// <summary>O mestre dá vantagem ou desvantagem na próxima rolagem de alguém ("" tira).</summary>
    public static void DarVantagem(Mesa m, Personagem p, string tipo)
    {
        if (m.Combate?.Ativo != true) throw new RegraException("Só durante o combate.");
        if (tipo is not ("" or "vantagem" or "desvantagem")) throw new RegraException("Use vantagem ou desvantagem.");
        m.Combate.Estado(p.Id).ProximaRolagem = tipo;
        if (tipo != "") Registrar(m, "sistema", $"🎲 O mestre deu {tipo} para a próxima rolagem de {p.Nome}.", autor: p);
    }

    // ------------------------------------------------------------ morte

    /// <summary>Na vez de um herói caído: rola o teste contra a morte. Devolve true se ele levantou e joga.</summary>
    private bool TesteContraMorte(Mesa m, Personagem p)
    {
        var f = p.Dnd;
        var r = dados.Rolar(1, 20, rotulo: $"Teste contra a morte · {p.Nome}", skin: SkinDe(m, p));
        int n = r.Naturais[0];
        string texto;
        if (n == 20)
        {
            p.VidaAtual = 1; f.Sucessos = f.Falhas = 0; f.Estabilizado = false;
            texto = $"✨ {p.Nome} tirou 20 no teste contra a morte e levanta com 1 de vida!";
        }
        else
        {
            if (n >= 10) f.Sucessos++; else f.Falhas += n == 1 ? 2 : 1;
            texto = $"💀 Teste contra a morte de {p.Nome}: {n} → {(n >= 10 ? "sucesso" : n == 1 ? "1 natural, duas falhas" : "falha")}" +
                    $"\n╰─ Sucessos {Math.Min(3, f.Sucessos)}/3 · Falhas {Math.Min(3, f.Falhas)}/3";
            if (f.Falhas >= 3) { f.Morto = true; texto += $"\n☠️ {p.Nome} morreu."; }
            else if (f.Sucessos >= 3) { f.Estabilizado = true; texto += $"\n🩹 {p.Nome} se estabilizou: continua caído, mas fora de perigo."; }
        }
        Registrar(m, f.Morto ? "morte" : "efeito", texto, new() { r }, p).Som = f.Morto ? "morte" : n == 20 ? "cura" : "vez";
        if (f.Morto) VerificarVitoria(m);
        return p.Vivo;
    }

    /// <summary>Dano em herói caído: uma falha no teste contra a morte (duas no crítico). Três falhas, morre.</summary>
    private static string FalhaCaido(Personagem alvo, bool critico)
    {
        var f = alvo.Dnd;
        f.Estabilizado = false;
        f.Falhas += critico ? 2 : 1;
        var t = $"\n💀 {alvo.Nome} estava caído: {(critico ? "duas falhas" : "uma falha")} no teste contra a morte (falhas {Math.Min(3, f.Falhas)}/3).";
        if (f.Falhas >= 3) { f.Morto = true; t += $"\n☠️ {alvo.Nome} morreu."; }
        return t;
    }

    /// <summary>Quem leva cura sai do chão e zera os testes contra a morte.</summary>
    private static void Levantar(Personagem a) { a.Dnd.Sucessos = a.Dnd.Falhas = 0; a.Dnd.Estabilizado = false; }
}

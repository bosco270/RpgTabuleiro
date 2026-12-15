namespace RpgTabuleiro.Dominio;

// =====================================================================
//  As regras do D&D: o turno (ação, ação bônus, movimento, reação), o acerto
//  (d20 contra a CA), as resistências, os espaços de magia e a morte.
//  O resto do motor (tabuleiro, linha de visão, condições, superfícies,
//  saque, crônica, animação) fica nos outros arquivos do MotorCombate.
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
        if (m.Combate.Estado(atacante.Id).Condicoes.Any(c => c.Tipo == "derrubado")) { d++; porque.Add($"{atacante.Nome} ataca do chão"); }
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

    private static string LinhaVida(Personagem a, Mesa m) => $"🛡️  {a.Nome}: {a.VidaAtual}/{Regras.VidaMax(a, m)} HP";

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
        if (e.Condicoes.Any(x => x.Tipo == "congelado")) e.MovimentoRestante = 0;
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

    // ------------------------------------------------------------ ataque com arma

    private void DndAtacar(Mesa m, int personagemId, Pos alvoPos, bool secundaria = false)
    {
        var (p, est) = VezDe(m, personagemId);
        if (secundaria)
        {
            if (!RegrasDnd.PodeDuasArmas(p, m)) throw new RegraException("Para atacar com a outra mão, as duas armas precisam ser leves.");
            if (!est.Atacou) throw new RegraException("Primeiro ataque com a ação; depois a mão secundária ataca como ação bônus.");
        }
        var alvo = PersonagemEm(m, alvoPos) ?? CaidoEm(m, alvoPos) ?? throw new RegraException("Não há ninguém nessa casa.");
        if (alvo.Id == p.Id) throw new RegraException("Atacar a si mesmo? Melhor não.");
        if (Regras.Aliados(p, alvo)) throw new RegraException($"{alvo.Nome} é um aliado.");

        var arma = m.Equipamento(secundaria ? p.SecundariaId : p.ArmaId);
        string nomeArma = arma?.Nome ?? "Punhos";
        int alcance = arma?.Alcance ?? 1;
        // corpos grandes: conta da casa mais perto de um até a do outro
        var (_, _, dist, visao) = Grade.MelhorPar(m.Mapa, p.Ancora, p.Tam, alvo.Ancora, alvo.Tam);
        if (dist > alcance) throw new RegraException($"Fora do alcance de {nomeArma} ({dist}/{alcance} casas).");
        if (!visao) throw new RegraException("Algo bloqueia a visão.");
        // ataque extra: a mesma ação ainda tem golpes sobrando (dá para andar entre eles)
        int porAcao = RegrasDnd.AtaquesPorAcao(p);
        bool continuacao = !secundaria && est.Atacou && est.AtaquesFeitos < porAcao;
        // maestria corte duplo: a segunda arma leve ataca sem gastar a ação bônus (1× por turno)
        bool corteDuplo = secundaria && !est.CorteDuplo &&
            (Maestria.De(m, arma) == "corteDuplo" || Maestria.De(m, m.Equipamento(p.ArmaId)) == "corteDuplo");
        if (corteDuplo) est.CorteDuplo = true;
        else if (!continuacao) GastarAcao(est, secundaria ? "bonus" : "acao", secundaria ? "o ataque da mão secundária" : "o ataque");
        if (!secundaria) { est.Atacou = true; est.AtaquesFeitos++; }
        string qual = !secundaria && porAcao > 1 ? $" (ataque {est.AtaquesFeitos} de {porAcao})" : "";

        var linhas = GolpeDeArma(m, p, alvo, arma, alcance > 1, out var rolagens, out var imp, out var acertou, secundaria);
        Registrar(m, "acao", $"⚔️ {p.Nome} atacou {alvo.Nome} com [{nomeArma}]{(secundaria ? corteDuplo ? " (corte duplo, sem gastar a ação bônus)" : " (mão secundária)" : qual)}!\n" + linhas, rolagens, p).Som =
            alcance > 1 ? "flecha" : (arma?.Faces ?? 4) >= 8 ? "impacto" : "corte";
        if (imp != null) DepoisDoDano(m, new[] { (alvo, imp) });

        // maestria trespassar: acertou de perto, ataca de graça outro inimigo colado no primeiro (1× por turno)
        if (acertou && alcance <= 1 && !est.Trespassou && Maestria.De(m, arma) == "trespassar" && m.Combate?.Ativo == true && p.Vivo)
        {
            var outro = m.Personagens
                .Where(o => o.Id != alvo.Id && o.Id != p.Id && o.Vivo && o.NoTabuleiro && !Regras.Aliados(p, o)
                    && Grade.DistanciaCorpos(o.Ancora, o.Tam, alvo.Ancora, alvo.Tam) <= 1
                    && Grade.MelhorPar(m.Mapa, p.Ancora, p.Tam, o.Ancora, o.Tam) is var (_, _, d2, v2) && d2 <= alcance && v2)
                .OrderBy(o => o.VidaAtual).FirstOrDefault();
            if (outro != null)
            {
                est.Trespassou = true;
                var l2 = GolpeDeArma(m, p, outro, arma, false, out var r2, out var imp2, out _, semAtributo: true);
                Registrar(m, "acao", $"🪓 Trespassar! {p.Nome} emenda o golpe em {outro.Nome}!\n" + l2, r2, p).Som = "corte";
                if (imp2 != null) DepoisDoDano(m, new[] { (outro, imp2) });
            }
        }
    }

    /// <summary>Rola acerto e dano de uma arma. imp = null se errou.</summary>
    /// <param name="semAtributo">Trespassar: o dano não soma o atributo (a não ser que seja negativo).</param>
    private string GolpeDeArma(Mesa m, Personagem p, Personagem alvo, Equipamento? arma, bool aDistancia, out List<Rolagem> rolagens, out Narrador.Impacto? imp,
        out bool acertou, bool secundaria = false, bool semAtributo = false)
    {
        var maestria = Maestria.De(m, arma);
        var atr = RegrasDnd.AtributoArma(p, arma, m);
        int acerto = RegrasDnd.AcertoArma(p, arma, m);
        int ca = RegrasDnd.Ca(alvo, m);
        var (v, d, porque) = Situacao(m, p, alvo, aDistancia);
        var (r, todas, modo) = RolarD20(m, p, acerto, $"Acerto · {p.Nome}", v, d);
        rolagens = todas;
        int nat = r.Naturais[0];
        bool caido = RegrasDnd.Caido(alvo, m);
        // caído: golpe de perto que acerta é sempre crítico
        bool dePerto = caido && Grade.DistanciaCorpos(p.Ancora, p.Tam, alvo.Ancora, alvo.Tam) <= 1;
        acertou = nat != 1 && (nat == 20 || r.Total >= ca);
        bool critico = acertou && (nat == 20 || dePerto);
        if (critico && nat != 20) porque.Add("golpe de perto em quem está caído é crítico");
        var txt = $"╭─ Acerto: {Acerto(r, ca, acertou, critico, modo)}" + (porque.Count > 0 ? $" — {string.Join(", ", porque)}" : "");
        imp = null;
        if (!acertou)
        {
            // maestria raspão: mesmo errando, causa dano igual ao modificador do atributo
            int modR = RegrasDnd.ModDe(p, atr, m);
            if (maestria == "raspao" && modR > 0 && alvo.Vivo)
            {
                imp = Ferir(m, alvo, modR);
                return txt + $"\n╰─ ❌ Errou… mas 🩹 de raspão: 💥 {modR}" +
                       $"\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n{LinhaVida(alvo, m)}";
            }
            m.Combate!.Erros.Add(alvo.Id);
            return txt + $"\n╰─ ❌ Errou!\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n{LinhaVida(alvo, m)}";
        }
        // mão secundária (e o trespassar) não soma o atributo no dano (a não ser que seja negativo)
        int mod = RegrasDnd.ModDe(p, atr, m);
        if (secundaria || semAtributo) mod = Math.Min(0, mod);
        mod += arma?.BonusMagico ?? 0;
        var dano = RolarDano(m, p, arma?.Quantidade ?? 1, arma?.Faces ?? 1, mod, critico, $"Dano · {p.Nome}");
        rolagens.Add(dano);
        imp = Ferir(m, alvo, dano.Total);
        return txt + $"\n╰─ Dano: {dano.Formatado()} {RegrasDnd.Sinal(mod)} {Regras.Sigla(atr)}{(arma?.BonusMagico > 0 ? " (com a magia da arma)" : "")} → 💥 {dano.Total}" +
               (caido ? FalhaCaido(alvo, critico) : "") +
               EfeitoMaestria(m, p, alvo, maestria, atr, rolagens) +
               $"\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n{LinhaVida(alvo, m)}";
    }

    /// <summary>O efeito da maestria depois de um acerto (derrubar, empurrar, atrasar, enfraquecer, atormentar).</summary>
    private string EfeitoMaestria(Mesa m, Personagem p, Personagem alvo, string? maestria, Atributo atr, List<Rolagem> rolagens)
    {
        if (maestria == null || !alvo.Vivo || m.Combate?.Ativo != true) return "";
        var def = Maestria.Todas[maestria];
        switch (maestria)
        {
            case "derrubar":
            {
                int cd = 8 + RegrasDnd.ModDe(p, atr, m) + RegrasDnd.Prof(p);
                var (r, todas, _) = RolarD20(m, alvo, RegrasDnd.Resistencia(alvo, Atributo.Con, m), $"Resistência (CON) · {alvo.Nome}", 0, 0);
                rolagens.AddRange(todas);
                bool passou = r.Naturais[0] == 20 || (r.Naturais[0] != 1 && r.Total >= cd);
                if (passou) return $"\n{def.Emoji} {def.Nome}: {alvo.Nome} resistiu ({r.Total} contra CD {cd}) e continua de pé.";
                AplicarCondicao(m, alvo, "derrubado");
                return $"\n{def.Emoji} {def.Nome}: {alvo.Nome} falhou ({r.Total} contra CD {cd}) e foi ao chão!";
            }
            case "empurrar":
            {
                int n = Maestria.Empurrar(m, p, alvo, 2);
                return n > 0 ? $"\n{def.Emoji} {def.Nome}: {alvo.Nome} foi empurrado {n} casa{(n > 1 ? "s" : "")}." : alvo.Tam > 2
                    ? $"\n{def.Emoji} {alvo.Nome} é grande demais para ser empurrado." : $"\n{def.Emoji} Não tinha para onde empurrar {alvo.Nome}.";
            }
            case "atrasar":
                AplicarCondicao(m, alvo, "atrasado");
                return $"\n{def.Emoji} {def.Nome}: {alvo.Nome} anda 2 casas a menos na próxima vez.";
            case "enfraquecer":
                if (m.Combate.Estado(alvo.Id).ProximaRolagem == "") m.Combate.Estado(alvo.Id).ProximaRolagem = "desvantagem";
                return $"\n{def.Emoji} {def.Nome}: o próximo ataque de {alvo.Nome} tem desvantagem.";
            case "atormentar":
                if (m.Combate.Estado(p.Id).ProximaRolagem == "") m.Combate.Estado(p.Id).ProximaRolagem = "vantagem";
                return $"\n{def.Emoji} {def.Nome}: o próximo ataque de {p.Nome} tem vantagem.";
            default: return "";
        }
    }

    /// <summary>Ataque de oportunidade do D&D: gasta a reação de quem estava do lado.</summary>
    private bool ReacoesDnd(Mesa m, Personagem p, Pos de, Pos para, out Pos ficou)
    {
        ficou = para;
        var c = m.Combate!;
        foreach (var g in c.Ordem.Select(id => m.Personagem(id)).ToList())
        {
            if (g == null || g.Id == p.Id || !g.Vivo || !g.NoTabuleiro || Regras.Aliados(g, p)) continue;
            var eg = c.Estado(g.Id);
            if (eg.ReacaoUsada || eg.Condicoes.Any(x => x.Tipo is "atordoado" or "congelado")) continue;
            var arma = m.Equipamento(g.ArmaId);
            if ((arma?.Alcance ?? 1) > 1) continue; // só corpo a corpo
            var pg = new Pos(g.X!.Value, g.Y!.Value);
            if (Grade.DistanciaCorpos(pg, g.Tam, de, p.Tam) > 1 || Grade.DistanciaCorpos(pg, g.Tam, para, p.Tam) <= 1) continue; // saiu de perto
            eg.ReacaoUsada = true;
            p.X = de.X; p.Y = de.Y;
            c.AutorForcado = g.Id;
            try
            {
                var antes = Antes(m);
                var linhas = GolpeDeArma(m, g, p, arma, false, out var rolagens, out var imp, out _);
                Registrar(m, "acao", $"⚡ Ataque de oportunidade! {g.Nome} ataca {p.Nome} com [{arma?.Nome ?? "Punhos"}] (reação)\n" + linhas,
                    rolagens, g).Som = (arma?.Faces ?? 4) >= 8 ? "impacto" : "corte";
                if (imp != null) DepoisDoDano(m, new[] { (p, imp) });
                Animar(m, antes, "oportunidade", g, new() { de }, "golpe");
            }
            finally { c.AutorForcado = null; }
            if (!p.Vivo || !c.Ativo) { ficou = de; return false; }
        }
        return true;
    }

    // ------------------------------------------------------------ magias e ataques especiais

    /// <param name="pergaminho">Lida de um pergaminho: não precisa conhecer a magia nem gastar espaço.</param>
    private void DndUsarSkill(Mesa m, int personagemId, int skillId, Pos alvoPos, Consumivel? pergaminho = null)
    {
        var (p, est) = VezDe(m, personagemId);
        var skill = m.Skill(skillId);
        if (skill == null || skill.Sistema != Sistemas.Dnd || (pergaminho == null && !p.SkillIds.Contains(skillId)))
            throw new RegraException($"{p.Nome} não conhece essa magia.");
        if (pergaminho == null && skill.NivelMagia > 0 && RegrasDnd.EspacosLivres(p, skill.NivelMagia) == 0)
            throw new RegraException($"{p.Nome} não tem espaço de magia de nível {skill.NivelMagia} sobrando.");
        if (pergaminho == null && RegrasDnd.UsosLivres(p, skill) == 0)
            throw new RegraException($"{p.Nome} já usou [{skill.Nome}] {skill.UsosPorDescanso}× — volta no descanso {(skill.VoltaNoDescanso == "longo" ? "longo" : "curto")}.");

        // golpe com a arma equipada: dado, atributo e alcance vêm da arma de agora
        if (skill.UsaArma && skill.Categoria == CategoriaSkill.Dano) skill = ComArma(m, p, skill);

        // corpo grande: a skill sai da casa do corpo mais perto da mira
        var origem = Grade.MaisPerto(p.Ancora, p.Tam, alvoPos);
        var formato = skill.Categoria is CategoriaSkill.Teleporte or CategoriaSkill.Invocacao ? FormatoArea.Alvo : skill.Formato;
        var skillMira = formato == skill.Formato ? skill : Clonar(skill, formato);
        if (Grade.ValidarMira(m.Mapa, skillMira, origem, alvoPos) is { } erro) throw new RegraException(erro);
        if (skill.Categoria == CategoriaSkill.Teleporte && !CabeAli(m, alvoPos, p.Tam, p.Id))
            throw new RegraException(p.Tam > 1 ? $"{p.Nome} não cabe ali ({p.Tam}×{p.Tam} casas)." : "Essa casa está ocupada.");
        if (skill.Categoria == CategoriaSkill.Invocacao && (m.Mapa.Bloqueado(alvoPos.X, alvoPos.Y) || PersonagemEm(m, alvoPos) != null))
            throw new RegraException("Essa casa está ocupada.");
        Personagem? modelo = null;
        if (skill.Categoria == CategoriaSkill.Invocacao)
            modelo = m.Modelos.FirstOrDefault(x => x.Id == skill.ModeloId)
                ?? throw new RegraException($"A criatura de [{skill.Nome}] não está mais no bestiário.");

        GastarAcao(est, pergaminho?.Uso ?? skill.Uso, $"[{pergaminho?.Nome ?? skill.Nome}]");
        if (pergaminho == null && skill.NivelMagia > 0) p.Dnd.EspacosUsados[skill.NivelMagia - 1]++;
        if (pergaminho == null && skill.UsosPorDescanso > 0) p.Dnd.UsosGastos[skill.Id] = p.Dnd.UsosGastos.GetValueOrDefault(skill.Id) + 1;
        string espaco = pergaminho != null ? $" (lida do pergaminho [{pergaminho.Nome}])"
            : skill.UsosPorDescanso > 0 ? $" (sobram {RegrasDnd.UsosLivres(p, skill)} de {skill.UsosPorDescanso} até o descanso {(skill.VoltaNoDescanso == "longo" ? "longo" : "curto")})"
            : skill.NivelMagia > 0 ? $" (espaço de nível {skill.NivelMagia}: sobram {RegrasDnd.EspacosLivres(p, skill.NivelMagia)})" : "";

        var area = Grade.Area(m.Mapa, skillMira, origem, alvoPos);
        // cura também alcança herói caído (é assim que ele levanta)
        // cura levanta herói caído; dano também pega nele (vira falha no teste contra a morte)
        var atingidos = area.Select(c => PersonagemEm(m, c) ?? (skill.Categoria is CategoriaSkill.Cura or CategoriaSkill.Dano ? CaidoEm(m, c) : null))
            .Where(x => x != null).Select(x => x!).Where(x => Afeta(skill, p, x)).Distinct().ToList();

        switch (skill.Categoria)
        {
            case CategoriaSkill.Dano:
            {
                var alvos = atingidos.Where(a => a.Id != p.Id).ToList();
                var falharam = DndSkillDano(m, p, skill, alvos, espaco);
                EfeitosDeArea(m, skill.Som, skill.Condicao, skill.Superficie, area, falharam, skill.DuracaoSuperficie, TurnosDaCondicao(skill));
                return;
            }
            case CategoriaSkill.Cura:
                DndSkillCura(m, p, skill, atingidos, espaco);
                EfeitosDeArea(m, skill.Som, skill.Condicao, skill.Superficie, area, atingidos, skill.DuracaoSuperficie, TurnosDaCondicao(skill));
                return;
            case CategoriaSkill.Buff:
                SkillBuff(m, p, skill, atingidos);
                // a condição e a superfície do buff valem também (ex.: Postura de Ferro deixa regenerando);
                // a condição dura o mesmo que o buff, não o padrão dela
                EfeitosDeArea(m, skill.Som, skill.Condicao, skill.Superficie, area, atingidos, skill.DuracaoSuperficie, Math.Max(1, skill.DuracaoBuff));
                return;
            case CategoriaSkill.Teleporte:
                p.X = alvoPos.X; p.Y = alvoPos.Y;
                var texto = Narrador.Teleporte(p.Nome, skill, origem, alvoPos) + espaco;
                if (EntrarNaCasa(m, p) is { } efeito) texto += "\n" + efeito;
                Registrar(m, "movimento", texto, autor: p).Som = "teleporte";
                return;
            case CategoriaSkill.Invocacao:
                Invocar(m, p, skill, modelo!, alvoPos);
                return;
        }
    }

    private static Personagem? CaidoEm(Mesa m, Pos pos) =>
        m.Personagens.FirstOrDefault(p => RegrasDnd.Caido(p, m) && p.Ocupa(pos));

    /// <summary>Dano de magia: ataque contra a CA de cada alvo, ou cada alvo rola resistência. Devolve quem levou o efeito cheio.</summary>
    /// <summary>Cópia da skill com o dado, o atributo e (no formato "um alvo") o alcance da arma equipada. Sem arma: punhos (1).</summary>
    private static Skill ComArma(Mesa m, Personagem p, Skill s)
    {
        var c = System.Text.Json.JsonSerializer.Deserialize<Skill>(System.Text.Json.JsonSerializer.Serialize(s))!;
        var arma = m.Equipamento(p.ArmaId) is { Tipo: TipoEquipamento.Arma } a ? a : null;
        c.Quantidade = arma?.Quantidade ?? 1;
        c.Faces = arma?.Faces ?? 1;
        c.Atributo = RegrasDnd.AtributoArma(p, arma, m);
        c.SomaModificador = true;
        if (c.Formato == FormatoArea.Alvo) c.Alcance = arma?.Alcance ?? 1;
        return c;
    }

    private List<Personagem> DndSkillDano(Mesa m, Personagem p, Skill s, List<Personagem> alvos, string espaco)
    {
        var rolagens = new List<Rolagem>();
        var linhas = new List<string>();
        var impactos = new List<(Personagem, Narrador.Impacto)>();
        var cheios = new List<Personagem>();
        var arma = s.UsaArma && m.Equipamento(p.ArmaId) is { Tipo: TipoEquipamento.Arma } eq ? eq : null;
        // com a arma equipada, o bônus mágico dela soma no acerto e no dano, como num ataque normal
        int mod = (s.SomaModificador ? RegrasDnd.ModDe(p, s.Atributo, m) : 0) + (arma?.BonusMagico ?? 0);
        // o dano é rolado uma vez para todos (como no D&D); crítico rola os dados extras só para aquele alvo
        var dano = dados.Rolar(s.Quantidade, s.Faces, mod, piso: PisoSorte(m, p, s.Faces), rotulo: $"Dano · {s.Nome}", skin: SkinDe(m, p));
        // golpe (soma o modificador): acerto e CD usam o atributo da própria skill, como um ataque com arma
        int acertoSkill = s.SomaModificador ? RegrasDnd.Prof(p) + mod : RegrasDnd.AcertoMagia(p, m);
        int cdSkill = s.SomaModificador ? 8 + RegrasDnd.Prof(p) + mod : RegrasDnd.Cd(p, m);
        string comoTesta = s.Teste switch
        {
            "resistencia" => $"cada alvo testa {Regras.Sigla(s.Resistencia)} contra CD {cdSkill}",
            "nenhum" => "acerta sempre",
            _ => s.UsaArma ? $"ataque {RegrasDnd.Sinal(acertoSkill)} com [{arma?.Nome ?? "Punhos"}]"
                : s.SomaModificador ? $"ataque {RegrasDnd.Sinal(acertoSkill)} ({Regras.Sigla(s.Atributo)})" : $"ataque de magia {RegrasDnd.Sinal(acertoSkill)}"
        };
        foreach (var a in alvos)
        {
            int valor;
            string linha;
            bool caido = RegrasDnd.Caido(a, m), critou = false;
            if (s.Teste == "resistencia" && caido && s.Resistencia is Atributo.For or Atributo.Des)
            {
                // desacordado não se esquiva nem resiste com força: falha sozinho
                valor = dano.Total; cheios.Add(a);
                linha = $"{a.Nome}: está caído, falha sozinho em {Regras.Sigla(s.Resistencia)}: 💥 {valor}";
            }
            else if (s.Teste == "resistencia")
            {
                int cd = cdSkill;
                var (r, todas, modo) = RolarD20(m, a, RegrasDnd.Resistencia(a, s.Resistencia, m), $"Resistência · {a.Nome}", 0, 0);
                rolagens.AddRange(todas);
                bool passou = r.Total >= cd;
                valor = passou ? (s.MetadeSePassar ? dano.Total / 2 : 0) : dano.Total;
                if (passou) m.Combate!.Resistiram.Add(a.Id); else cheios.Add(a);
                linha = $"{a.Nome}: resistência d20 [{r.Naturais[0]}] {RegrasDnd.Sinal(r.Bonus)} = {r.Total} contra CD {cd}" +
                        (passou ? (s.MetadeSePassar ? $" → passou, metade: 💥 {valor}" : " → passou, nada") : $" → falhou: 💥 {valor}");
            }
            else if (s.Teste == "nenhum")
            {
                valor = dano.Total; cheios.Add(a);
                linha = $"{a.Nome}: 💥 {valor}";
            }
            else
            {
                int ca = RegrasDnd.Ca(a, m);
                var (v, d, porque) = Situacao(m, p, a, s.Alcance > 1);
                var (r, todas, modo) = RolarD20(m, p, acertoSkill, $"Acerto · {p.Nome}", v, d);
                rolagens.AddRange(todas);
                int nat = r.Naturais[0];
                bool dePerto = caido && Grade.DistanciaCorpos(p.Ancora, p.Tam, a.Ancora, a.Tam) <= 1;
                bool acertou = nat != 1 && (nat == 20 || r.Total >= ca), critico = acertou && (nat == 20 || dePerto);
                critou = critico;
                if (!acertou) { m.Combate!.Erros.Add(a.Id); valor = 0; }
                else
                {
                    valor = dano.Total;
                    if (critico)
                    {
                        var extra = dados.Rolar(s.Quantidade, s.Faces, piso: PisoSorte(m, p, s.Faces), rotulo: $"Crítico · {s.Nome}", skin: SkinDe(m, p));
                        rolagens.Add(extra);
                        valor += extra.Total;
                    }
                    cheios.Add(a);
                }
                linha = $"{a.Nome}: {Acerto(r, ca, acertou, critico, modo)}" + (porque.Count > 0 ? $" — {string.Join(", ", porque)}" : "") +
                        (acertou ? $": 💥 {valor}" : ": ❌");
            }
            if (valor > 0) impactos.Add((a, Ferir(m, a, valor)));
            if (valor > 0 && caido) linha += FalhaCaido(a, critou).Replace("\n", " ");
            linhas.Add(linha);
        }
        // na tela: no ataque, primeiro os acertos e depois o dano; na resistência, o dano antes
        if (s.Teste == "ataque") rolagens.Add(dano); else rolagens.Insert(0, dano);
        var texto = $"{(SomDaSkill(s) == "fogo" ? "🔥" : "✨")} {p.Nome} usou [{s.Nome}]!{espaco}\n" +
                    $"╭─ {comoTesta} · Dano: {dano.Formatado()}{(mod != 0 ? $" {RegrasDnd.Sinal(mod)} = {dano.Total}" : "")}\n" +
                    (linhas.Count == 0 ? "╰─ ...não atingiu ninguém." : string.Join("\n", linhas.Select((l, i) => (i == linhas.Count - 1 ? "╰─ " : "├─ ") + l))) +
                    "\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n" + string.Join("\n", alvos.Select(a => LinhaVida(a, m)));
        Registrar(m, "acao", texto, rolagens, p).Som = SomDaSkill(s);
        DepoisDoDano(m, impactos);
        return cheios;
    }

    private void DndSkillCura(Mesa m, Personagem p, Skill s, List<Personagem> alvos, string espaco)
    {
        int mod = RegrasDnd.ModDe(p, p.Dnd.AtributoMagia, m);
        var r = dados.Rolar(s.Quantidade, s.Faces, mod, piso: PisoSorte(m, p, s.Faces), rotulo: $"{s.Nome} · {p.Nome}", skin: SkinDe(m, p));
        var linhas = new List<string>();
        foreach (var a in alvos)
        {
            int max = Regras.VidaMax(a, m);
            bool estavaCaido = a.VidaAtual <= 0;
            int curado = Math.Min(Math.Max(0, r.Total), max - a.VidaAtual);
            a.VidaAtual += curado;
            Contar(m, a, 0, curado);
            if (estavaCaido && a.Vivo) Levantar(a);
            linhas.Add($"💚 {a.Nome}: +{curado} → {a.VidaAtual}/{max} HP" + (estavaCaido && a.Vivo ? " (levantou!)" : ""));
        }
        Registrar(m, "cura", $"✨ {p.Nome} usou [{s.Nome}]!{espaco}\n╰─ Cura: {r.Formatado()} {RegrasDnd.Sinal(mod)} → {r.Total}\n" +
            (linhas.Count == 0 ? "...ninguém para curar ali." : string.Join("\n", linhas)), new() { r }, p).Som = "cura";
    }

    // ------------------------------------------------------------ consumíveis

    /// <summary>Poção, bomba, frasco... no D&D: cura com bônus fixo; dano com teste de resistência (CD do item).</summary>
    private void DndUsarConsumivel(Mesa m, Personagem p, Consumivel c, List<Pos> area, List<Personagem> atingidos, bool emCombate)
    {
        var skin = SkinDe(m, p);
        if (c.Efeito == "Cura")
        {
            // cura também levanta herói caído que esteja na área
            var alvos = atingidos.Where(a => Regras.Aliados(a, p)).ToList();
            foreach (var cel in area) if (CaidoEm(m, cel) is { } caido && Regras.Aliados(caido, p) && !alvos.Contains(caido)) alvos.Add(caido);
            if (alvos.Count == 0) alvos.Add(p);
            var r = dados.Rolar(c.Quantidade, c.Faces, c.BonusFixo, piso: PisoSorte(m, p, c.Faces), rotulo: $"{c.Nome} · {p.Nome}", skin: skin);
            var linhas = new List<string>();
            foreach (var a in alvos)
            {
                int max = Regras.VidaMax(a, m);
                bool caido = a.VidaAtual <= 0;
                int curado = Math.Min(r.Total, max - a.VidaAtual);
                a.VidaAtual += curado;
                Contar(m, a, 0, curado);
                if (caido && a.Vivo) Levantar(a);
                linhas.Add($"💚 {a.Nome}: +{curado} → {a.VidaAtual}/{max} HP" + (caido && a.Vivo ? " (levantou!)" : ""));
            }
            Registrar(m, "cura", $"🧪 {p.Nome} usou [{c.Nome}]!\n╰─ Cura: {r.Formatado()}{(c.BonusFixo > 0 ? $" +{c.BonusFixo}" : "")} → {r.Total}\n" + string.Join("\n", linhas),
                new() { r }, p).Som = "cura";
        }
        else
        {
            var alvos = atingidos.Where(a => a.Id != p.Id).ToList();
            var dano = dados.Rolar(c.Quantidade, c.Faces, c.BonusFixo, piso: PisoSorte(m, p, c.Faces), rotulo: $"{c.Nome} · {p.Nome}", skin: skin);
            var rolagens = new List<Rolagem> { dano };
            var linhas = new List<string>();
            var impactos = new List<(Personagem, Narrador.Impacto)>();
            foreach (var a in alvos)
            {
                int valor = dano.Total;
                string linha;
                if (c.Cd > 0)
                {
                    var (r, todas, _) = RolarD20(m, a, RegrasDnd.Resistencia(a, c.Resistencia, m), $"Resistência · {a.Nome}", 0, 0);
                    rolagens.AddRange(todas);
                    bool passou = r.Total >= c.Cd;
                    if (passou) { valor = c.MetadeSePassar ? dano.Total / 2 : 0; m.Combate?.Resistiram.Add(a.Id); }
                    linha = $"{a.Nome}: resistência d20 [{r.Naturais[0]}] {RegrasDnd.Sinal(r.Bonus)} = {r.Total} contra CD {c.Cd}" +
                            (passou ? (c.MetadeSePassar ? $" → passou, metade: 💥 {valor}" : " → passou, nada") : $" → falhou: 💥 {valor}");
                }
                else linha = $"{a.Nome}: 💥 {valor}";
                linhas.Add(linha);
                if (valor > 0 && emCombate) impactos.Add((a, Ferir(m, a, valor)));
            }
            Registrar(m, "acao", $"🧪 {p.Nome} usou [{c.Nome}]!\n╭─ Dano: {dano.Formatado()}{(c.BonusFixo > 0 ? $" +{c.BonusFixo} = {dano.Total}" : "")}\n" +
                (linhas.Count == 0 ? "╰─ ...não atingiu ninguém." : string.Join("\n", linhas.Select((l, i) => (i == linhas.Count - 1 ? "╰─ " : "├─ ") + l))) +
                (alvos.Count > 0 ? "\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n" + string.Join("\n", alvos.Select(a => LinhaVida(a, m))) : ""),
                rolagens, p).Som = c.Superficie == "fogo" ? "fogo" : "impacto";
            DepoisDoDano(m, impactos);
        }
        if (emCombate && p.NoTabuleiro)
            EfeitosDeArea(m, c.Superficie == "fogo" ? "fogo" : "", c.Condicao, c.Superficie, area,
                c.Efeito == "Dano" ? atingidos.Where(a => a.Id != p.Id && !(m.Combate?.Resistiram.Contains(a.Id) ?? false)).ToList() : atingidos);
    }

    // ------------------------------------------------------------ descanso

    /// <summary>Descanso curto: cada herói gasta dados de vida até ficar quase cheio.</summary>
    public void DescansoCurto(Mesa m)
    {
        if (m.Combate?.Ativo == true) throw new RegraException("Não dá pra descansar no meio do combate.");
        var linhas = new List<string>();
        var rolagens = new List<Rolagem>();
        foreach (var p in m.Personagens.Where(x => !x.Dnd.Morto)) RegrasDnd.RecuperarUsos(p, m, longo: false);
        foreach (var p in m.Personagens.Where(x => !x.Npc && x.InvocadoPor == null && !x.Dnd.Morto && x.Vivo))
        {
            int max = Regras.VidaMax(p, m), ganhou = 0, usados = 0;
            int con = RegrasDnd.Mod(p.Dnd.Con);
            while (p.VidaAtual < max && p.Dnd.DadosVidaUsados < p.Level && max - p.VidaAtual >= p.Dnd.DadoVida / 2)
            {
                var r = dados.Rolar(1, p.Dnd.DadoVida, con, piso: PisoSorte(m, p, p.Dnd.DadoVida), rotulo: $"Dado de vida · {p.Nome}", skin: SkinDe(m, p));
                rolagens.Add(r);
                int cura = Math.Min(Math.Max(1, r.Total), max - p.VidaAtual);
                p.VidaAtual += cura; ganhou += cura; usados++;
                p.Dnd.DadosVidaUsados++;
            }
            if (usados > 0) linhas.Add($"💚 {p.Nome}: {usados} dado{(usados > 1 ? "s" : "")} de vida, +{ganhou} → {p.VidaAtual}/{max} HP");
        }
        Registrar(m, "narracao", "☕ Descanso curto: os usos de descanso curto voltaram para todos (inimigos também). Os heróis podem gastar dados de vida para se curar." + (linhas.Count > 0 ? "\n" + string.Join("\n", linhas) : "\nNinguém precisou (ou tinha) dados de vida."),
            rolagens.Count > 0 ? rolagens : null);
    }

    /// <summary>Descanso longo: vida cheia, espaços de magia de volta, metade dos dados de vida.</summary>
    /// <summary>
    /// Descanso longo: o tempo passa para todo mundo. Heróis, NPCs e inimigos vivos voltam com vida, espaços de magia e
    /// usos cheios; herói caído levanta. Quem morreu (inimigo a 0 de vida, ou herói com 3 falhas) continua morto.
    /// </summary>
    public static void DescansoLongo(Mesa m)
    {
        int inimigos = 0;
        foreach (var p in m.Personagens.Where(x => !x.Dnd.Morto && (x.VidaAtual > 0 || !x.Npc)))
        {
            if (p.Npc) inimigos++;
            p.VidaAtual = Regras.VidaMax(p, m);
            p.Dnd.EspacosUsados = Enumerable.Repeat(0, 9).ToList();
            RegrasDnd.RecuperarUsos(p, m, longo: true);
            p.Dnd.DadosVidaUsados = Math.Max(0, p.Dnd.DadosVidaUsados - Math.Max(1, p.Level / 2));
            Levantar(p);
        }
        Registrar(m, "narracao", "🔥 Descanso longo: o tempo passou para todo mundo. Vida cheia, espaços de magia e usos de volta" +
            (inimigos > 0 ? $" para o grupo e também para os {inimigos} NPCs e inimigos que estão vivos." : " para o grupo."));
    }

    /// <summary>Duração escolhida na skill para a condição (null = o padrão da condição).</summary>
    private static int? TurnosDaCondicao(Skill s) => s.DuracaoCondicao > 0 ? s.DuracaoCondicao : null;
}

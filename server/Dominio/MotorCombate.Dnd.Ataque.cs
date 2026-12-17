namespace RpgTabuleiro.Dominio;

// D&D: ataque com arma (acerto, dano, maestria) e reações de oportunidade.
public partial class MotorCombate
{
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
        ChecarProvocado(m, p, new[] { alvo });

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
        QuebrarInvisibilidade(m, p);
        Registrar(m, "acao", $"⚔️ {p.Nome} atacou {alvo.Nome} com [{nomeArma}]{(secundaria ? corteDuplo ? " (corte duplo, sem gastar a ação bônus)" : " (mão secundária)" : qual)}!\n" + linhas, rolagens, p).Som =
            alcance > 1 ? "flecha" : SomDaArma(arma);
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
        var (extra, txtExtra) = DanoDeBuff(m, p, rolagens);
        imp = Ferir(m, alvo, dano.Total + extra);
        return txt + $"\n╰─ Dano: {dano.Formatado()} {RegrasDnd.Sinal(mod)} {Regras.Sigla(atr)}{(arma?.BonusMagico > 0 ? " (com a magia da arma)" : "")}{txtExtra} → 💥 {dano.Total + extra}" +
               (caido ? FalhaCaido(alvo, critico) : "") +
               EfeitoMaestria(m, p, alvo, maestria, atr, rolagens) +
               $"\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n{LinhaVida(alvo, m)}";
    }

    /// <summary>Buffs de dano extra (Fúria, Grito de Guerra): somam em cada golpe que acerta. Devolve o total e o texto.</summary>
    private (int total, string texto) DanoDeBuff(Mesa m, Personagem p, List<Rolagem> rolagens)
    {
        if (m.Combate?.Ativo != true || !m.Combate.Estados.TryGetValue(p.Id, out var e)) return (0, "");
        int total = 0;
        var partes = new List<string>();
        foreach (var b in e.Buffs.Where(b => b.Em == "dano" && b.Valor > 0))
        {
            int v = b.Valor;
            if (b.Faces > 1)
            {
                var r = dados.Rolar(b.Valor, b.Faces, rotulo: $"{b.Nome} · {p.Nome}", skin: SkinDe(m, p));
                rolagens.Add(r);
                v = r.Total;
            }
            total += v;
            partes.Add($"{v} ({b.Nome})");
        }
        return (total, partes.Count > 0 ? " + " + string.Join(" + ", partes) : "");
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
                    rolagens, g).Som = SomDaArma(arma);
                if (imp != null) DepoisDoDano(m, new[] { (p, imp) });
                Animar(m, antes, "oportunidade", g, new() { de }, "golpe");
            }
            finally { c.AutorForcado = null; }
            if (!p.Vivo || !c.Ativo) { ficou = de; return false; }
        }
        return true;
    }

    /// <summary>
    /// O golpe que a arma faz na tela: corte (espada, machado), estocada (lança, adaga, rapieira) ou pancada
    /// (maça, martelo, clava, cajado). Pelo nome da arma, que é o que o mestre escreve; sem pista, pelo tamanho do dado.
    /// </summary>
    public static string SomDaArma(Equipamento? arma)
    {
        var n = (arma?.Nome ?? "punhos").ToLowerInvariant();
        string[] pancada = { "maça", "maca", "martelo", "clava", "cajado", "mangual", "marreta", "porrete", "bastão", "bastao", "punho", "soco", "malho" };
        string[] estocada = { "lança", "lanca", "adaga", "punhal", "rapieira", "florete", "tridente", "pique", "azagaia", "estoque", "chifre", "ferrão", "ferrao", "mordida" };
        string[] corte = { "espada", "machad", "cimitarra", "foice", "glaive", "alabarda", "sabre", "katana", "garra", "lâmina", "lamina", "chicote" };
        if (pancada.Any(n.Contains)) return "impacto";
        if (estocada.Any(n.Contains)) return "estocada";
        if (corte.Any(n.Contains)) return "corte";
        return (arma?.Faces ?? 4) >= 10 ? "impacto" : "corte";
    }
}

namespace RpgTabuleiro.Dominio;

// D&D: magias e ataques especiais (dano, cura, projéteis e o que vem depois do golpe).
public partial class MotorCombate
{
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

        if (pergaminho == null && !skill.UsaArma && est.Condicoes.Any(c => c.Tipo == "silenciado"))
            throw new RegraException($"{p.Nome} está silenciado: só dá para usar skills que batem com a arma.");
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

        if (skill.Categoria == CategoriaSkill.Dano)
            ChecarProvocado(m, p, Grade.Area(m.Mapa, skillMira, origem, alvoPos).Select(c => PersonagemEm(m, c)).Where(x => x != null && x.Id != p.Id && !Regras.Aliados(x, p)).Select(x => x!));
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
        // reviver: só quem morreu (e é do mesmo lado) volta
        if (skill.Categoria == CategoriaSkill.Cura && skill.ModoCura == "reviver")
            atingidos = area.Select(c => m.Personagens.FirstOrDefault(x => x.Dnd.Morto && x.NoTabuleiro && x.Ocupa(c) && Regras.Aliados(x, p)))
                .Where(x => x != null).Select(x => x!).Distinct().ToList();

        var conc = ComecarConcentracao(m, p, skill);
        switch (skill.Categoria)
        {
            case CategoriaSkill.Dano:
            {
                var alvos = atingidos.Where(a => a.Id != p.Id).ToList();
                var vidaAntes = alvos.ToDictionary(a => a.Id, a => a.VidaAtual + a.VidaTemp);
                List<Personagem> falharam;
                if (skill.Projeteis > 1) falharam = DndProjeteis(m, p, skill, alvos.FirstOrDefault(), alvoPos, espaco);
                else falharam = DndSkillDano(m, p, skill, alvos, espaco);
                DepoisDoGolpe(m, p, skill, falharam.Distinct().ToList(), vidaAntes);
                QuebrarInvisibilidade(m, p);
                EfeitosDeArea(m, skill.Som, skill.Condicao, skill.Superficie, area, falharam, skill.DuracaoSuperficie, TurnosDaCondicao(skill), p, conc);
                return;
            }
            case CategoriaSkill.Cura:
                DndSkillCura(m, p, skill, atingidos, espaco);
                EfeitosDeArea(m, skill.Som, skill.Condicao, skill.Superficie, area, atingidos, skill.DuracaoSuperficie, TurnosDaCondicao(skill), p, conc);
                return;
            case CategoriaSkill.Buff:
                atingidos = SkillBuff(m, p, skill, atingidos, conc);
                // a condição e a superfície do buff valem também (ex.: Postura de Ferro deixa regenerando);
                // a condição dura o mesmo que o buff, não o padrão dela
                EfeitosDeArea(m, skill.Som, skill.Condicao, skill.Superficie, area, atingidos, skill.DuracaoSuperficie, Math.Max(1, skill.DuracaoBuff), p, conc);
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

    /// <param name="dardos">Vários projéteis: alvos tem uma entrada por projétil (pode repetir) e cada um leva o seu grupo de dados.</param>
    private List<Personagem> DndSkillDano(Mesa m, Personagem p, Skill s, List<Personagem> alvos, string espaco, bool dardos = false)
    {
        var rolagens = new List<Rolagem>();
        var linhas = new List<string>();
        var impactos = new List<(Personagem, Narrador.Impacto)>();
        var cheios = new List<Personagem>();
        var arma = s.UsaArma && m.Equipamento(p.ArmaId) is { Tipo: TipoEquipamento.Arma } eq ? eq : null;
        // com a arma equipada, o bônus mágico dela soma no acerto e no dano, como num ataque normal
        int mod = (s.SomaModificador ? RegrasDnd.ModDe(p, s.Atributo, m) : 0) + (arma?.BonusMagico ?? 0);
        // o dano é rolado uma vez para todos (como no D&D); crítico rola os dados extras só para aquele alvo
        // vários projéteis: todos os dados rolam de uma vez (3 dardos de 1d4 = 3d4) e cada projétil fica com o seu
        var dano = dardos
            ? dados.Rolar(s.Quantidade * alvos.Count, s.Faces, 0, piso: PisoSorte(m, p, s.Faces), rotulo: $"Dano · {s.Nome} ({alvos.Count} projéteis)", skin: SkinDe(m, p))
            : dados.Rolar(s.Quantidade, s.Faces, mod, piso: PisoSorte(m, p, s.Faces), rotulo: $"Dano · {s.Nome}", skin: SkinDe(m, p));
        int Base(int k) => dardos ? dano.Finais.Skip(k * s.Quantidade).Take(s.Quantidade).Sum() + mod : dano.Total;
        // golpe (soma o modificador): acerto e CD usam o atributo da própria skill, como um ataque com arma
        int acertoSkill = s.SomaModificador ? RegrasDnd.Prof(p) + mod + RegrasDnd.BuffFixo(p, m, "acerto") : RegrasDnd.AcertoMagia(p, m);
        int cdSkill = s.SomaModificador ? 8 + RegrasDnd.Prof(p) + mod : RegrasDnd.Cd(p, m);
        string comoTesta = s.Teste switch
        {
            "resistencia" => $"cada alvo testa {Regras.Sigla(s.Resistencia)} contra CD {cdSkill}",
            "nenhum" => "acerta sempre",
            _ => s.UsaArma ? $"ataque {RegrasDnd.Sinal(acertoSkill)} com [{arma?.Nome ?? "Punhos"}]"
                : s.SomaModificador ? $"ataque {RegrasDnd.Sinal(acertoSkill)} ({Regras.Sigla(s.Atributo)})" : $"ataque de magia {RegrasDnd.Sinal(acertoSkill)}"
        };
        for (int k = 0; k < alvos.Count; k++)
        {
            var a = alvos[k];
            int valor;
            string linha;
            bool caido = RegrasDnd.Caido(a, m), critou = false;
            if (dardos && !a.Vivo && !caido) { linhas.Add($"projétil {k + 1}: {a.Nome} já caiu"); continue; }
            if (s.Teste == "resistencia" && caido && s.Resistencia is Atributo.For or Atributo.Des)
            {
                // desacordado não se esquiva nem resiste com força: falha sozinho
                valor = Base(k); cheios.Add(a);
                linha = $"{a.Nome}: está caído, falha sozinho em {Regras.Sigla(s.Resistencia)}: 💥 {valor}";
            }
            else if (s.Teste == "resistencia")
            {
                int cd = cdSkill;
                var (r, todas, modo) = RolarD20(m, a, RegrasDnd.Resistencia(a, s.Resistencia, m), $"Resistência · {a.Nome}", 0, 0);
                rolagens.AddRange(todas);
                bool passou = r.Total >= cd;
                valor = passou ? (s.MetadeSePassar ? Base(k) / 2 : 0) : Base(k);
                if (passou) m.Combate!.Resistiram.Add(a.Id); else cheios.Add(a);
                linha = $"{a.Nome}: resistência d20 [{r.Naturais[0]}] {RegrasDnd.Sinal(r.Bonus)} = {r.Total} contra CD {cd}" +
                        (passou ? (s.MetadeSePassar ? $" → passou, metade: 💥 {valor}" : " → passou, nada") : $" → falhou: 💥 {valor}");
            }
            else if (s.Teste == "nenhum")
            {
                valor = Base(k); cheios.Add(a);
                linha = $"{a.Nome}: 💥 {valor}";
            }
            else
            {
                int ca = RegrasDnd.Ca(a, m);
                var (v, d, porque) = Situacao(m, p, a, s.Alcance > 1);
                // a própria skill pode rolar com vantagem (golpe habilidoso) ou desvantagem (golpe imprudente)
                if (s.Rolagem == "vantagem") { v++; porque.Add($"[{s.Nome}] rola com vantagem"); }
                else if (s.Rolagem == "desvantagem") { d++; porque.Add($"[{s.Nome}] rola com desvantagem"); }
                var (r, todas, modo) = RolarD20(m, p, acertoSkill, $"Acerto · {p.Nome}", v, d);
                rolagens.AddRange(todas);
                int nat = r.Naturais[0];
                bool dePerto = caido && Grade.DistanciaCorpos(p.Ancora, p.Tam, a.Ancora, a.Tam) <= 1;
                bool acertou = nat != 1 && (nat == 20 || r.Total >= ca), critico = acertou && (nat == 20 || dePerto);
                critou = critico;
                if (!acertou) { m.Combate!.Erros.Add(a.Id); valor = 0; }
                else
                {
                    valor = Base(k);
                    if (critico)
                    {
                        var extra = dados.Rolar(s.Quantidade, s.Faces, piso: PisoSorte(m, p, s.Faces), rotulo: $"Crítico · {s.Nome}", skin: SkinDe(m, p));
                        rolagens.Add(extra);
                        valor += extra.Total;
                    }
                    // golpe (arma ou atributo): os buffs de dano extra somam, como num ataque com arma
                    if (s.UsaArma || s.SomaModificador) valor += DanoDeBuff(m, p, rolagens).total;
                    cheios.Add(a);
                }
                linha = $"{a.Nome}: {Acerto(r, ca, acertou, critico, modo)}" + (porque.Count > 0 ? $" — {string.Join(", ", porque)}" : "") +
                        (acertou ? $": 💥 {valor}" : ": ❌");
            }
            if (valor > 0) impactos.Add((a, Ferir(m, a, valor)));
            if (valor > 0 && caido) linha += FalhaCaido(a, critou).Replace("\n", " ");
            linhas.Add(dardos ? $"projétil {k + 1} → {linha}" : linha);
        }
        // na tela: no ataque, primeiro os acertos e depois o dano; na resistência, o dano antes
        if (s.Teste == "ataque") rolagens.Add(dano); else rolagens.Insert(0, dano);
        var texto = $"{(SomDaSkill(s) == "fogo" ? "🔥" : "✨")} {p.Nome} usou [{s.Nome}]!{espaco}\n" +
                    (dardos ? $"╭─ {comoTesta} · Dano: {dano.Formatado()} ({s.Quantidade}d{s.Faces}{(mod != 0 ? $" {RegrasDnd.Sinal(mod)}" : "")} por projétil)\n"
                        : $"╭─ {comoTesta} · Dano: {dano.Formatado()}{(mod != 0 ? $" {RegrasDnd.Sinal(mod)} = {dano.Total}" : "")}\n") +
                    (linhas.Count == 0 ? "╰─ ...não atingiu ninguém." : string.Join("\n", linhas.Select((l, i) => (i == linhas.Count - 1 ? "╰─ " : "├─ ") + l))) +
                    "\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n" + string.Join("\n", alvos.Distinct().Select(a => LinhaVida(a, m)));
        Registrar(m, "acao", texto, rolagens, p).Som = SomDaSkill(s);
        DepoisDoDano(m, impactos);
        return cheios;
    }

    private void DndSkillCura(Mesa m, Personagem p, Skill s, List<Personagem> alvos, string espaco)
    {
        int mod = RegrasDnd.ModDe(p, p.Dnd.AtributoMagia, m);
        var r = dados.Rolar(s.Quantidade, s.Faces, mod, piso: PisoSorte(m, p, s.Faces), rotulo: $"{s.Nome} · {p.Nome}", skin: SkinDe(m, p));
        var linhas = new List<string>();
        if (s.ModoCura is "escudo" or "limpar")
        {
            foreach (var a in alvos.Where(a => a.Vivo))
            {
                if (s.ModoCura == "escudo")
                {
                    // vida temporária não soma: fica a maior
                    a.VidaTemp = Math.Max(a.VidaTemp, Math.Max(0, r.Total));
                    linhas.Add($"🛡️ {a.Nome}: escudo de {a.VidaTemp} (apanha antes da vida até o fim da luta)");
                }
                else
                {
                    var tiradas = CurarCondicoes(m, a);
                    linhas.Add(tiradas.Count > 0 ? $"💖 {a.Nome}: livre de {string.Join(", ", tiradas)}" : $"💖 {a.Nome}: não tinha nada para tirar");
                }
            }
            Registrar(m, "cura", $"✨ {p.Nome} usou [{s.Nome}]!{espaco}\n" + (s.ModoCura == "escudo" ? $"╰─ Escudo: {r.Formatado()} {RegrasDnd.Sinal(mod)} → {r.Total}\n" : "") +
                (linhas.Count == 0 ? "...ninguém ali." : string.Join("\n", linhas)), s.ModoCura == "escudo" ? new() { r } : new(), p).Som = "cura";
            return;
        }
        foreach (var a in alvos)
        {
            if (a.Dnd.Morto) { a.Dnd.Morto = false; a.VidaAtual = 0; Levantar(a); } // reviver: volta e já recebe a cura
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

    /// <summary>Duração escolhida na skill para a condição (null = o padrão da condição).</summary>
    private static int? TurnosDaCondicao(Skill s) => s.DuracaoCondicao > 0 ? s.DuracaoCondicao : null;

    /// <summary>Provocado só ataca quem provocou (se ele ainda está de pé e no tabuleiro).</summary>
    private static void ChecarProvocado(Mesa m, Personagem p, IEnumerable<Personagem> alvos)
    {
        if (m.Combate?.Ativo != true) return;
        var c = m.Combate.Estado(p.Id).Condicoes.FirstOrDefault(x => x.Tipo == "provocado" && x.De != null);
        if (c == null || m.Personagem(c.De!.Value) is not { Vivo: true, NoTabuleiro: true } quem) return;
        var lista = alvos.ToList();
        if (lista.Count > 0 && !lista.Any(a => a.Id == quem.Id))
            throw new RegraException($"{p.Nome} está provocado por {quem.Nome}: só pode atacar {quem.Nome}.");
    }

    /// <summary>Invisível que ataca aparece (como na regra).</summary>
    private static void QuebrarInvisibilidade(Mesa m, Personagem p)
    {
        if (m.Combate?.Ativo == true && m.Combate.Estado(p.Id).Condicoes.RemoveAll(c => c.Tipo == "invisivel") > 0)
            Registrar(m, "efeito", $"👻 {p.Nome} atacou e ficou visível de novo.", autor: p);
    }

    /// <summary>
    /// Vários projéteis (Mísseis Mágicos, Raio Ardente): cada um rola o próprio acerto e os dados da skill.
    /// Espalhar: vão um por inimigo, começando pelo da mira e seguindo pelos mais perto dela, dentro do alcance.
    /// </summary>
    private List<Personagem> DndProjeteis(Mesa m, Personagem p, Skill s, Personagem? mirado, Pos alvoPos, string espaco)
    {
        var fila = new List<Personagem>();
        if (mirado != null) fila.Add(mirado);
        if (s.Espalhar)
            fila.AddRange(m.Personagens.Where(o => o.Vivo && o.NoTabuleiro && o.Id != p.Id && !Regras.Aliados(o, p) && !fila.Contains(o)
                    && Grade.DistanciaCorpos(p.Ancora, p.Tam, o.Ancora, o.Tam) <= s.Alcance
                    && Grade.MelhorPar(m.Mapa, p.Ancora, p.Tam, o.Ancora, o.Tam).visao)
                .OrderBy(o => Grade.DistanciaCorpos(alvoPos, 1, o.Ancora, o.Tam)));
        if (fila.Count == 0) { Registrar(m, "acao", $"✨ {p.Nome} usou [{s.Nome}]!{espaco}\n╰─ ...os projéteis não acharam ninguém.", autor: p); return new(); }
        // um alvo por projétil (o mirado primeiro); tudo numa jogada só, numa linha só da crônica
        var alvosDosDardos = Enumerable.Range(0, s.Projeteis).Select(i => fila[i % fila.Count]).ToList();
        foreach (var a in alvosDosDardos) m.Combate?.Projeteis.Add(new Pos(a.X!.Value, a.Y!.Value));
        return DndSkillDano(m, p, s, alvosDosDardos, espaco + $" · {s.Projeteis} projéteis", dardos: true);
    }

    /// <summary>Depois do dano: roubo de vida para quem usou e empurrão/puxão em quem levou.</summary>
    private void DepoisDoGolpe(Mesa m, Personagem p, Skill s, List<Personagem> atingidos, Dictionary<int, int> vidaAntes)
    {
        var linhas = new List<string>();
        if (s.RouboVida > 0 && p.Vivo)
        {
            int causado = atingidos.Sum(a => Math.Max(0, vidaAntes.GetValueOrDefault(a.Id) - (a.VidaAtual + a.VidaTemp)));
            int cura = Math.Min(causado * s.RouboVida / 100, Regras.VidaMax(p, m) - p.VidaAtual);
            if (cura > 0) { p.VidaAtual += cura; Contar(m, p, 0, cura); linhas.Add($"🩸 {p.Nome} roubou {cura} de vida → {p.VidaAtual}/{Regras.VidaMax(p, m)} HP"); }
        }
        if (s.Empurrar != 0)
            foreach (var a in atingidos.Where(a => a.Vivo && a.NoTabuleiro))
            {
                int casas = s.Empurrar > 0 ? Maestria.Empurrar(m, p, a, s.Empurrar) : Puxar(m, p, a, -s.Empurrar);
                if (casas > 0) linhas.Add(s.Empurrar > 0 ? $"💨 {a.Nome} foi empurrado {casas} casa{(casas > 1 ? "s" : "")}" : $"🪝 {a.Nome} foi puxado {casas} casa{(casas > 1 ? "s" : "")}");
                if (casas > 0 && EntrarNaCasa(m, a) is { } efeito) linhas.Add(efeito);
            }
        if (linhas.Count > 0) Registrar(m, "efeito", string.Join("\n", linhas), autor: p);
    }

    /// <summary>Puxa o alvo na direção de quem puxou, casa a casa, até encostar ou travar. Devolve quantas casas andou.</summary>
    private static int Puxar(Mesa m, Personagem de, Personagem alvo, int casas)
    {
        if (alvo.Tam > 2) return 0;
        int andou = 0;
        for (int i = 0; i < casas; i++)
        {
            if (Grade.DistanciaCorpos(de.Ancora, de.Tam, alvo.Ancora, alvo.Tam) <= 1) break;
            int dx = Math.Sign(de.X!.Value - alvo.X!.Value), dy = Math.Sign(de.Y!.Value - alvo.Y!.Value);
            var nova = new Pos(alvo.X.Value + dx, alvo.Y.Value + dy);
            if (!CabeAli(m, nova, alvo.Tam, alvo.Id)) break;
            alvo.X = nova.X; alvo.Y = nova.Y; andou++;
        }
        return andou;
    }
}

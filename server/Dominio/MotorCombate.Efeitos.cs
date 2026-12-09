namespace RpgTabuleiro.Dominio;

/// <summary>
/// ===========================================================
///  CONDIÇÕES E SUPERFÍCIES (no estilo Divinity)
///  Condição: fica no personagem por alguns turnos (veneno, fogo...).
///  Superfície: fica na casa do tabuleiro (óleo, água, fogo...).
///  Elementos das skills mexem nas superfícies:
///    fogo + óleo/veneno = explosão;  fogo + água = vapor;  fogo + gelo = água
///    gelo + água = gelo;  gelo + fogo = apaga
///    raio + água = todo mundo molhado fica atordoado
/// ===========================================================
/// </summary>
public static class Efeitos
{
    public record DefCondicao(string Nome, string Emoji, int Turnos, bool Ruim, int Qtd, int Faces, string Tipo, string Descricao);

    public static readonly Dictionary<string, DefCondicao> Condicoes = new()
    {
        ["envenenado"] = new("Envenenado", "🤢", 3, true, 1, 4, "dano", "Perde 1d4 de vida no começo de cada turno."),
        ["queimando"] = new("Queimando", "🔥", 2, true, 1, 6, "dano", "Perde 1d6 de vida no começo de cada turno."),
        ["sangrando"] = new("Sangrando", "🩸", 3, true, 1, 3, "dano", "Perde 1d3 de vida no começo de cada turno."),
        ["atordoado"] = new("Atordoado", "💫", 1, true, 0, 0, "perde", "Perde a vez."),
        ["lento"] = new("Lento", "🐌", 2, true, 0, 0, "lento", "Anda só metade do movimento grátis."),
        ["congelado"] = new("Congelado", "🧊", 1, true, 0, 0, "preso", "Não anda de graça neste turno."),
        ["regenerando"] = new("Regenerando", "🌿", 3, false, 1, 4, "cura", "Recupera 1d4 de vida no começo de cada turno."),
    };

    /// <param name="Dificil">Terreno difícil: cada casa custa o dobro de movimento.</param>
    public record DefSuperficie(string Nome, string Emoji, string? Condicao, int Rodadas, bool Dificil = false);

    public static readonly Dictionary<string, DefSuperficie> Superficies = new()
    {
        ["fogo"] = new("Fogo", "🔥", "queimando", 3),
        ["oleo"] = new("Óleo", "🛢️", "lento", -1),
        ["agua"] = new("Água", "💧", null, -1),
        ["gelo"] = new("Gelo", "❄️", "lento", -1),
        ["veneno"] = new("Veneno", "☠️", "envenenado", -1),
        ["lama"] = new("Lama", "🟫", null, -1, Dificil: true),
    };

    /// <summary>Tipos de superfície que são terreno difícil.</summary>
    public static bool Dificil(string tipo) => Superficies.TryGetValue(tipo, out var d) && d.Dificil;

    public static string Nome(string tipo) => Condicoes.TryGetValue(tipo, out var d) ? d.Nome : tipo;
    public static string Emoji(string tipo) => Condicoes.TryGetValue(tipo, out var d) ? d.Emoji : "•";
    public static bool CondicaoValida(string? t) => !string.IsNullOrEmpty(t) && Condicoes.ContainsKey(t);
    public static bool SuperficieValida(string? t) => !string.IsNullOrEmpty(t) && Superficies.ContainsKey(t);
}

public partial class MotorCombate
{
    // =============================================================== CONDIÇÕES

    /// <summary>Aplica (ou renova) uma condição. Só vale durante o combate.</summary>
    public string? AplicarCondicao(Mesa m, Personagem p, string tipo, int? turnos = null)
    {
        if (m.Combate?.Ativo != true || !p.Vivo || !Efeitos.Condicoes.TryGetValue(tipo, out var def)) return null;
        var e = m.Combate.Estado(p.Id);
        int t = turnos ?? def.Turnos;
        var atual = e.Condicoes.FirstOrDefault(c => c.Tipo == tipo);
        if (atual != null) atual.Turnos = Math.Max(atual.Turnos, t);
        else e.Condicoes.Add(new Condicao { Tipo = tipo, Turnos = t });
        // regenerar tira sangramento; queimar descongela
        if (tipo == "queimando") e.Condicoes.RemoveAll(c => c.Tipo == "congelado");
        return $"{def.Emoji} {p.Nome} está {def.Nome.ToLowerInvariant()} ({t}t).";
    }

    /// <summary>Remove as condições ruins (poção de remédio, por exemplo).</summary>
    public static List<string> CurarCondicoes(Mesa m, Personagem p)
    {
        if (m.Combate?.Ativo != true) return new();
        var e = m.Combate.Estado(p.Id);
        var ruins = e.Condicoes.Where(c => Efeitos.Condicoes.TryGetValue(c.Tipo, out var d) && d.Ruim).ToList();
        e.Condicoes.RemoveAll(ruins.Contains);
        return ruins.Select(c => Efeitos.Nome(c.Tipo)).ToList();
    }

    /// <summary>Superfície embaixo + condições que agem no começo do turno. Falso se o personagem caiu.</summary>
    private bool InicioDeTurnoEfeitos(Mesa m, Personagem p, EstadoCombatente e)
    {
        var linhas = new List<string>();
        foreach (var tipo in SuperficiesEm(m, Grade.Corpo(new Pos(p.X!.Value, p.Y!.Value), p.Tam)))
            if (Efeitos.Superficies[tipo].Condicao is { } cond && AplicarCondicao(m, p, cond) is { } l)
                linhas.Add($"{Efeitos.Superficies[tipo].Emoji} No {Efeitos.Superficies[tipo].Nome.ToLowerInvariant()}: {l}");

        var rolagens = new List<Rolagem>();
        foreach (var c in e.Condicoes.ToList())
        {
            var def = Efeitos.Condicoes[c.Tipo];
            if (def.Tipo is not ("dano" or "cura")) continue;
            var r = dados.Rolar(def.Qtd, def.Faces, rotulo: $"{def.Nome} · {p.Nome}", skin: SkinDe(m, p));
            rolagens.Add(r);
            int max = Regras.VidaMax(p, m);
            if (def.Tipo == "dano")
            {
                Contar(m, p, Math.Min(r.Total, p.VidaAtual), 0);
                p.VidaAtual = Math.Max(0, p.VidaAtual - r.Total);
                linhas.Add($"{def.Emoji} {def.Nome}: −{r.Total} → {p.VidaAtual}/{max} HP");
                if (!p.Vivo) break;
            }
            else
            {
                int curado = Math.Min(r.Total, max - p.VidaAtual);
                p.VidaAtual += curado;
                linhas.Add($"{def.Emoji} {def.Nome}: +{curado} → {p.VidaAtual}/{max} HP");
            }
        }
        if (linhas.Count > 0)
            Registrar(m, "efeito", $"⏳ Efeitos em {p.Nome}:\n" + string.Join("\n", linhas.Select(l => "   " + l)), rolagens, p).Som =
                linhas.Any(l => l.Contains("🔥")) ? "fogo" : linhas.Any(l => l.Contains("🤢")) ? "veneno" : "";
        if (!p.Vivo)
        {
            DepoisDoDano(m, new[] { p });
            return false;
        }
        return true;
    }

    // =============================================================== SUPERFÍCIES

    /// <summary>Tipos de superfície (sem repetir) nas casas dadas.</summary>
    private static List<string> SuperficiesEm(Mesa m, IEnumerable<Pos> casas) =>
        casas.Select(c => m.Mapa.SuperficieEm(c.X, c.Y)?.Tipo).Where(t => t != null && Efeitos.Superficies.ContainsKey(t))
             .Select(t => t!).Distinct().ToList();

    /// <summary>
    /// Personagem chegou numa casa: pega o saque e a superfície age nele.
    /// Como no D&amp;D, vale também para as casas por onde ele passou no caminho
    /// (cada tipo de superfície pega uma vez só por movimento).
    /// </summary>
    private string? EntrarNaCasa(Mesa m, Personagem p, IEnumerable<Pos>? passou = null)
    {
        var linhas = new List<string>();
        if (PegarSaque(m, p) is { } pegou) linhas.Add(pegou);
        var casas = (passou ?? Enumerable.Empty<Pos>()).Concat(new[] { new Pos(p.X!.Value, p.Y!.Value) })
            .SelectMany(c => Grade.Corpo(c, p.Tam));
        foreach (var tipo in SuperficiesEm(m, casas))
            if (Efeitos.Superficies[tipo].Condicao is { } cond && AplicarCondicao(m, p, cond) is { } l)
                linhas.Add($"{Efeitos.Superficies[tipo].Emoji} Pisou em {Efeitos.Superficies[tipo].Nome.ToLowerInvariant()}: {l}");
        return linhas.Count > 0 ? string.Join("\n", linhas) : null;
    }

    /// <summary>Elemento da skill mexendo nas superfícies, condição nos atingidos e superfície nova.</summary>
    /// <param name="rodadasSuperficie">Quanto a superfície nova dura (0 = o padrão dela).</param>
    public void EfeitosDeArea(Mesa m, string elemento, string condicao, string superficie, List<Pos> area, List<Personagem> atingidos, int rodadasSuperficie = 0)
    {
        var linhas = new List<string>();
        var rolagens = new List<Rolagem>();
        var mortos = new List<Personagem>();
        if (superficie == "fogo") elemento = "fogo";
        if (superficie == "gelo" && elemento != "fogo") elemento = "gelo";

        // o cenário também reage: fogo queima arbusto, gelo congela o lago
        foreach (var casa in area)
        {
            var obj = m.Mapa.ObjetoEm(casa.X, casa.Y);
            if (obj == null) continue;
            if (elemento == "fogo" && obj.Tipo == "arbusto")
            {
                m.Mapa.Obstaculos.Remove(obj);
                if (m.Mapa.SuperficieEm(casa.X, casa.Y) is { } velha) m.Mapa.Superficies.Remove(velha);
                m.Mapa.Superficies.Add(new Superficie { X = casa.X, Y = casa.Y, Tipo = "fogo", Rodadas = Efeitos.Superficies["fogo"].Rodadas });
                linhas.Add("🌿🔥 O arbusto pegou fogo.");
            }
            else if (elemento == "gelo" && obj.Tipo == "agua")
            {
                m.Mapa.Obstaculos.Remove(obj);
                if (m.Mapa.SuperficieEm(casa.X, casa.Y) is { } velha) m.Mapa.Superficies.Remove(velha);
                m.Mapa.Superficies.Add(new Superficie { X = casa.X, Y = casa.Y, Tipo = "gelo", Rodadas = -1 });
                linhas.Add("🌊❄️ O lago congelou: dá para andar por cima.");
            }
        }

        foreach (var casa in area)
        {
            var s = m.Mapa.SuperficieEm(casa.X, casa.Y);
            if (s == null) continue;
            var quem = PersonagemEm(m, casa);
            switch (elemento, s.Tipo)
            {
                case ("fogo", "oleo" or "veneno"):
                    var era = s.Tipo == "veneno" ? "veneno" : "óleo";
                    s.Tipo = "fogo"; s.Rodadas = Efeitos.Superficies["fogo"].Rodadas;
                    if (quem != null)
                    {
                        var r = dados.Rolar(1, 6, rotulo: $"Explosão · {quem.Nome}");
                        rolagens.Add(r);
                        Contar(m, quem, Math.Min(r.Total, quem.VidaAtual), 0);
                        quem.VidaAtual = Math.Max(0, quem.VidaAtual - r.Total);
                        linhas.Add($"💥 O {era} explodiu embaixo de {quem.Nome}: −{r.Total} → {quem.VidaAtual} HP");
                        if (!quem.Vivo) mortos.Add(quem);
                    }
                    else linhas.Add("💥 Uma poça explodiu em chamas!");
                    break;
                case ("fogo", "agua"):
                    m.Mapa.Superficies.Remove(s); linhas.Add("♨️ A água virou vapor."); break;
                case ("fogo", "gelo"):
                    s.Tipo = "agua"; s.Rodadas = -1; linhas.Add("💧 O gelo derreteu."); break;
                case ("gelo", "agua"):
                    s.Tipo = "gelo"; linhas.Add("❄️ A água congelou.");
                    if (quem != null && AplicarCondicao(m, quem, "congelado") is { } lc) linhas.Add(lc);
                    break;
                case ("gelo", "fogo"):
                    m.Mapa.Superficies.Remove(s); linhas.Add("🧊 O fogo se apagou."); break;
                case ("raio", "agua"):
                    if (quem != null && AplicarCondicao(m, quem, "atordoado") is { } la) linhas.Add($"⚡ Choque na água! {la}");
                    break;
            }
        }

        if (Efeitos.CondicaoValida(condicao))
            foreach (var a in atingidos.Where(a => a.Vivo))
                if (AplicarCondicao(m, a, condicao) is { } l) linhas.Add(l);

        if (Efeitos.SuperficieValida(superficie))
        {
            int criadas = 0;
            var jaPegou = new HashSet<int>();
            foreach (var casa in area)
            {
                if (!m.Mapa.Dentro(casa.X, casa.Y) || m.Mapa.Bloqueado(casa.X, casa.Y)) continue;
                if (m.Mapa.SuperficieEm(casa.X, casa.Y) is { } antiga) m.Mapa.Superficies.Remove(antiga);
                m.Mapa.Superficies.Add(new Superficie { X = casa.X, Y = casa.Y, Tipo = superficie,
                    Rodadas = rodadasSuperficie > 0 ? rodadasSuperficie : Efeitos.Superficies[superficie].Rodadas });
                criadas++;
                if (PersonagemEm(m, casa) is { } q && jaPegou.Add(q.Id) && Efeitos.Superficies[superficie].Condicao is { } c && AplicarCondicao(m, q, c) is { } lq) linhas.Add(lq);
            }
            if (criadas > 0) linhas.Insert(0, $"{Efeitos.Superficies[superficie].Emoji} O chão ficou coberto de {Efeitos.Superficies[superficie].Nome.ToLowerInvariant()} ({criadas} casa{(criadas > 1 ? "s" : "")}).");
        }

        if (linhas.Count > 0)
        {
            var e = Registrar(m, "efeito", string.Join("\n", linhas.Distinct()), rolagens);
            e.Som = linhas.Any(l => l.StartsWith("💥")) ? "fogo" : "";
        }
        if (mortos.Count > 0) DepoisDoDano(m, mortos);
    }

    /// <summary>A cada rodada nova o fogo vai se apagando.</summary>
    private void PassarRodadaSuperficies(Mesa m)
    {
        foreach (var s in m.Mapa.Superficies.Where(s => s.Rodadas > 0).ToList())
            if (--s.Rodadas == 0) m.Mapa.Superficies.Remove(s);
    }

    // =============================================================== XP

    private void DarXpPelaMorte(Mesa m, Personagem npc)
    {
        if (m.Combate == null) return;
        var herois = m.Combate.Ordem.Select(id => m.Personagem(id)).Where(p => p is { Npc: false, Vivo: true }).Select(p => p!).ToList();
        if (herois.Count == 0) return;
        int xp = Regras.XpDe(npc);
        Registrar(m, "sistema", $"✨ {string.Join(", ", herois.Select(h => h.Nome))} ganharam {xp} XP.");
        foreach (var h in herois) DarXp(m, h, xp);
    }

    /// <summary>
    /// D&D: quando um herói sobe de nível, uma nota só para o mestre. As skills não vêm de tabela: a nota lembra que é
    /// uma boa hora para uma skill nova (livro, treino, recompensa, criar junto) e aponta o que o nível costuma trazer.
    /// </summary>
    public static void DicaDeNivel(Mesa m, Personagem p)
    {
        if (!m.EhDnd || p.Npc || p.InvocadoPor != null) return;
        int n = p.Level;
        var dicas = new List<string>();
        int qtd = p.SkillIds.Count(id => m.Skill(id)?.Sistema == Sistemas.Dnd);
        dicas.Add($"Boa hora para uma skill nova: livro, treino, recompensa ou criar junto com quem joga. Hoje {(qtd == 0 ? "não tem nenhuma" : $"tem {qtd}")}.");
        if (RegrasDnd.NiveisDeMelhoria.Contains(n)) dicas.Add("Ganhou 2 pontos de atributo: quem joga distribui na ficha.");
        // primeira vez que alcança um nível de magia
        int maior = p.Dnd.Espacos.FindLastIndex(x => x > 0) + 1;
        if (maior > 0 && p.Dnd.Conjurador is "completo" or "meio" && RegrasDnd.EspacosPara(p.Dnd.Conjurador, n - 1).FindLastIndex(x => x > 0) + 1 < maior)
            dicas.Add($"Agora alcança magia de {maior}º nível: uma magia nova desse nível cai bem.");
        if (n == 5 && p.Dnd.AtaquesExtras == 0 && p.Dnd.Conjurador is "nenhum" or "manual" && p.Dnd.Espacos.Sum() == 0)
            dicas.Add("No nível 5, quem luta com arma costuma ganhar ataque extra (Editar → Progressão).");
        if (n is 3 or 6 or 10 or 14) dicas.Add("No D&D, este é um nível em que costuma chegar uma habilidade marcante: um golpe com usos por descanso, uma reação especial...");
        var e = Registrar(m, "sistema", $"📈 Só para o mestre: {p.Nome} chegou ao nível {n}.\n" + string.Join("\n", dicas.Select(d => "• " + d)), autor: p);
        e.Privado = true;
    }

    public void DarXp(Mesa m, Personagem p, int xp)
    {
        if (m.Combate?.Ativo == true && xp > 0) m.Combate.Stats(p.Id).Xp += xp;
        p.Xp = Math.Max(0, p.Xp + xp);
        while (p.Level < Regras.NivelMaximo && p.Xp >= Regras.XpParaSubir(p.Level))
        {
            p.Xp -= Regras.XpParaSubir(p.Level);
            int vidaAntes = Regras.VidaMax(p, m);
            p.Level++;
            if (m.EhDnd)
            {
                Registrar(m, "narracao", $"⭐ {p.Nome} subiu para o nível {p.Level}!" + RegrasDnd.SubirNivel(p), autor: p).Som = "buff";
                DicaDeNivel(m, p);
                continue;
            }
            p.VidaAtual += Regras.VidaMax(p, m) - vidaAntes;
            int livres = p.Npc ? 0 : Regras.PontosDeAtributo(p.Level) - Regras.PontosUsados(p);
            Registrar(m, "narracao", $"⭐ {p.Nome} subiu para o nível {p.Level}!" +
                (livres > 0 ? $" ({livres} ponto{(livres > 1 ? "s" : "")} para distribuir)" : ""), autor: p).Som = "buff";
        }
    }

    // =============================================================== TEMPO DE TURNO

    /// <summary>Passa a vez de quem estourou o tempo. Retorna verdadeiro se passou.</summary>
    public bool PassarPorTempo(Mesa m)
    {
        var c = m.Combate;
        if (c?.Ativo != true || m.TempoTurno <= 0 || c.AtualId is not int id) return false;
        if ((DateTime.UtcNow - c.TurnoComecouEm).TotalSeconds < m.TempoTurno + 1) return false;
        var p = m.Personagem(id);
        if (p == null) return false;
        Registrar(m, "sistema", $"⌛ O tempo de {p.Nome} acabou.", autor: p);
        Passar(m, id);
        return true;
    }

    // =============================================================== ITENS

    /// <summary>Usa um consumível do inventário. Em combate gasta PA e precisa ser a vez.</summary>
    /// <summary>Livro de habilidade: fora do combate, o personagem lê e aprende a skill (o livro some).</summary>
    private static void Estudar(Mesa m, Personagem p, ItemInventario item, Consumivel livro, bool emCombate)
    {
        if (emCombate) throw new RegraException("Não dá para estudar no meio da luta. Leia depois do combate.");
        var skill = m.Skill(livro.SkillId ?? 0) ?? throw new RegraException($"O livro [{livro.Nome}] está em branco: a skill dele não existe mais.");
        if (p.SkillIds.Contains(skill.Id)) throw new RegraException($"{p.Nome} já sabe [{skill.Nome}].");
        if (p.SkillIds.Count >= Regras.SkillsConhecidasMax)
            throw new RegraException($"{p.Nome} já sabe {Regras.SkillsConhecidasMax} skills, o máximo. Peça ao mestre para esquecer uma.");
        p.SkillIds.Add(skill.Id);
        if (--item.Quantidade <= 0) p.Inventario.Remove(item);
        Registrar(m, "narracao", $"📖 {p.Nome} estudou [{livro.Nome}] e aprendeu [{skill.Nome}]!", autor: p).Som = "pagina";
    }

    private void UsarItemSemAnimar(Mesa m, int personagemId, int itemId, Pos? alvoPos)
    {
        var p = m.Personagem(personagemId) ?? throw new RegraException("Personagem não encontrado.");
        if (!p.Vivo) throw new RegraException($"{p.Nome} está caído.");
        var item = p.Inventario.FirstOrDefault(i => i.Id == itemId) ?? throw new RegraException("Item não encontrado na mochila.");
        if (item.Tipo != "consumivel") throw new RegraException("Esse item não é de usar; equipe-o.");
        var c = m.Consumiveis.FirstOrDefault(x => x.Id == item.RefId) ?? throw new RegraException("Esse item não existe mais.");

        bool emCombate = m.Combate?.Ativo == true && m.Combate.Ordem.Contains(p.Id);
        if (c.Efeito == "Livro") { Estudar(m, p, item, c, emCombate); return; }
        EstadoCombatente? est = null;
        if (emCombate)
        {
            (p, est) = VezDe(m, personagemId);
            if (m.EhDnd) { if (c.Uso == "bonus" ? est.BonusUsada : est.AcaoUsada) throw new RegraException($"A {(c.Uso == "bonus" ? "ação bônus" : "ação")} deste turno já foi usada ({c.Nome} precisa dela)."); }
            else if (p.PaAtual < c.CustoPa) throw new RegraException($"PA insuficiente para usar {c.Nome} ({p.PaAtual}/{c.CustoPa}).");
        }

        var origem = p.NoTabuleiro ? new Pos(p.X!.Value, p.Y!.Value) : new Pos(0, 0);
        // D&D: pergaminho lança a magia escrita nele uma vez (sem gastar espaço)
        if (c.Efeito == "Pergaminho")
        {
            if (!m.EhDnd) throw new RegraException("Pergaminhos são do sistema D&D.");
            if (!emCombate) throw new RegraException("Leia o pergaminho durante o combate, na sua vez.");
            var magia = m.Skill(c.SkillId ?? 0) ?? throw new RegraException($"O pergaminho [{c.Nome}] está em branco: a magia dele não existe mais.");
            DndUsarSkill(m, p.Id, magia.Id, alvoPos ?? origem, c);
            if (--item.Quantidade <= 0) p.Inventario.Remove(item);
            return;
        }
        var alvo = c.Alcance == 0 || alvoPos == null || !p.NoTabuleiro ? origem : alvoPos;
        var forma = new Skill { Formato = c.Raio > 0 ? FormatoArea.Raio : FormatoArea.Alvo, Alcance = c.Alcance, TamanhoArea = c.Raio, Nome = c.Nome };
        if (emCombate && Grade.ValidarMira(m.Mapa, forma, origem, alvo) is { } erro) throw new RegraException(erro);

        if (emCombate) { if (m.EhDnd) GastarAcao(est!, c.Uso, c.Nome); else p.PaAtual -= c.CustoPa; }
        if (--item.Quantidade <= 0) p.Inventario.Remove(item);

        // fora do tabuleiro (ou fora de combate sem alvo) o efeito é só em quem usa
        var area = p.NoTabuleiro ? Grade.Area(m.Mapa, forma, origem, alvo) : new List<Pos>();
        var atingidos = p.NoTabuleiro
            ? area.Select(x => PersonagemEm(m, x)).Where(x => x != null).Select(x => x!).Distinct().ToList()
            : new List<Personagem> { p };
        if (atingidos.Count == 0 && c.Alcance == 0) atingidos.Add(p);

        var skin = SkinDe(m, p);
        if (m.EhDnd && c.Efeito is "Dano" or "Cura") { DndUsarConsumivel(m, p, c, area, atingidos, emCombate); return; }
        switch (c.Efeito)
        {
            case "Dano":
            {
                var r = dados.Rolar(c.Quantidade, c.Faces, rotulo: $"{c.Nome} · {p.Nome}", skin: skin);
                var rolagens = new List<Rolagem> { r };
                var alvos = atingidos.Where(a => a.Id != p.Id).ToList();
                var impactos = emCombate ? alvos.Select(a => (a, imp: Golpear(m, a, r, rolagens))).ToList() : new();
                Registrar(m, "acao", $"🧪 {p.Nome} usou [{c.Nome}]!\n╭─ Dano: {r.Formatado()}\n" +
                    (impactos.Count == 0 ? "╰─ ...não atingiu ninguém." :
                     string.Join("\n", impactos.Select((i, n) => $"{(n == impactos.Count - 1 ? "╰─" : "├─")} {i.a.Nome}: armadura {i.imp.Armadura}{(i.imp.TipoAparo != null ? $" {i.imp.TipoAparo} +{i.imp.AparoExtra}" : "")} → 💥 {i.imp.Dano} ({i.imp.VidaAtual}/{i.imp.VidaMax} HP)"))),
                    rolagens, p).Som = c.Superficie == "fogo" ? "fogo" : "impacto";
                DepoisDoDano(m, impactos);
                break;
            }
            case "Cura":
            {
                var r = dados.Rolar(c.Quantidade, c.Faces, rotulo: $"{c.Nome} · {p.Nome}", skin: skin);
                var linhas = new List<string>();
                foreach (var a in atingidos.Where(a => Regras.Aliados(a, p)))
                {
                    int max = Regras.VidaMax(a, m);
                    int curado = Math.Min(r.Total, max - a.VidaAtual);
                    a.VidaAtual += curado;
                    Contar(m, a, 0, curado);
                    linhas.Add($"💚 {a.Nome}: +{curado} → {a.VidaAtual}/{max} HP");
                }
                Registrar(m, "cura", $"🧪 {p.Nome} usou [{c.Nome}]!\n╰─ Cura: {r.Formatado()} = {r.Total}\n" + string.Join("\n", linhas), new() { r }, p).Som = "cura";
                break;
            }
            case "Buff":
            {
                var linhas = new List<string>();
                if (m.Combate?.Ativo == true)
                    foreach (var a in atingidos.Where(a => Regras.Aliados(a, p)))
                    {
                        var e = m.Combate.Estado(a.Id);
                        e.Buffs.RemoveAll(b => b.Nome == c.Nome);
                        e.Buffs.Add(new Buff { Nome = c.Nome, Atributo = c.Atributo, Valor = c.Valor, TurnosRestantes = c.Duracao, AplicadoPor = p.Nome });
                        linhas.Add($"✨ {a.Nome}{Narrador.Buffs(e)}");
                    }
                Registrar(m, "buff", $"🧪 {p.Nome} usou [{c.Nome}]! ({(c.Valor > 0 ? "+" : "")}{c.Valor} {Regras.Sigla(c.Atributo)} por {c.Duracao}t)\n" +
                    (linhas.Count > 0 ? string.Join("\n", linhas) : "💨 Fora do combate o efeito passa logo."), autor: p).Som = "buff";
                break;
            }
            default: // Remedio
            {
                var linhas = atingidos.Where(a => Regras.Aliados(a, p))
                    .Select(a => (a, tirou: CurarCondicoes(m, a)))
                    .Select(x => x.tirou.Count > 0 ? $"🌿 {x.a.Nome} se livrou de: {string.Join(", ", x.tirou)}" : $"🌿 {x.a.Nome} se sente melhor.");
                Registrar(m, "cura", $"🧪 {p.Nome} usou [{c.Nome}]!\n" + string.Join("\n", linhas), autor: p).Som = "cura";
                break;
            }
        }

        if (emCombate && p.NoTabuleiro)
        {
            var alvosCond = c.Efeito == "Dano" ? atingidos.Where(a => a.Id != p.Id).ToList() : atingidos;
            EfeitosDeArea(m, c.Superficie == "fogo" ? "fogo" : "", c.Condicao, c.Superficie, area, alvosCond);
        }
    }
}

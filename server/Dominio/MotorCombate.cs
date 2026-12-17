namespace RpgTabuleiro.Dominio;

/// <summary>Ação inválida (falta PA, fora de alcance...). Vira um aviso na tela, não entra no log.</summary>
public class RegraException(string mensagem) : Exception(mensagem);

/// <summary>
/// Motor de combate. Recebe a mesa, valida a ação, rola os dados,
/// aplica o resultado e escreve no log (pelo Narrador).
/// </summary>
public partial class MotorCombate(Dados dados)
{
    // =============================================================== INÍCIO / FIM

    public void Iniciar(Mesa m)
    {
        if (m.Combate?.Ativo == true) throw new RegraException("Já existe um combate em andamento.");
        LimparInvocacoes(m);

        var participantes = m.Personagens.Where(p => p.Vivo && p.NoTabuleiro).ToList();
        foreach (var p in participantes) { p.Dnd.Sucessos = p.Dnd.Falhas = 0; p.Dnd.Estabilizado = false; }
        if (participantes.Count < 2) throw new RegraException("Coloque pelo menos 2 personagens vivos no tabuleiro.");

        var c = new Combate();
        m.Combate = c;
        Registrar(m, "sistema", Narrador.InicioCombate(participantes.Count));

        var rolagens = new List<Rolagem>();
        var valores = new List<(Personagem p, int valor, int des)>();
        foreach (var p in participantes)
        {
            int bonus = RegrasDnd.Iniciativa(p, m);
            var r = dados.Rolar(1, 20, bonus, rotulo: $"Iniciativa · {p.Nome}", skin: SkinDe(m, p));
            rolagens.Add(r);
            valores.Add((p, r.Total, bonus));
            var e = c.Estado(p.Id);
            e.Iniciativa = r.Total;
            p.VidaAtual = Math.Min(p.VidaAtual, Regras.VidaMax(p, m));
        }

        // Empate: quem tem mais DES vai primeiro; persistindo, sorteio.
        var ordem = valores
            .Select(v => (v.p, v.valor, v.des, sorteio: dados.Um(1000)))
            .OrderByDescending(v => v.valor).ThenByDescending(v => v.des).ThenBy(v => v.sorteio)
            .ToList();
        c.Ordem = ordem.Select(o => o.p.Id).ToList();
        c.Indice = 0;

        Registrar(m, "sistema", Narrador.Iniciativa(ordem.Select(o => (o.p.Nome, o.valor)).ToList()), rolagens);
        Registrar(m, "rodada", Narrador.NovaRodada(1)).Som = "inicio";
        c.Indice = -1;
        AvancarTurno(m);
    }

    public void Encerrar(Mesa m)
    {
        if (m.Combate?.Ativo != true) throw new RegraException("Não há combate em andamento.");
        m.Combate.Ativo = false;
        Registrar(m, "sistema", Narrador.FimCombate());
        GerarResumo(m, null);
        LimparInvocacoes(m);
        foreach (var p in m.Personagens) p.VidaTemp = 0; // o escudo dura só a luta
    }

    // =============================================================== MOVIMENTO

    public void Mover(Mesa m, int personagemId, Pos destino)
    {
        var (p, est) = VezDe(m, personagemId);
        var origem = new Pos(p.X!.Value, p.Y!.Value);
        if (origem == destino) return;

        var (inimigos, ocupadas) = Ocupacao(m, p);
        var caminho = Grade.MenorCaminho(m.Mapa, origem, destino, inimigos, ocupadas, p.Tam)
                      ?? throw new RegraException("Não há caminho até lá.");

        if (caminho.Custo > est.MovimentoRestante)
            throw new RegraException($"Longe demais: precisa de {caminho.Custo} casas e sobram {est.MovimentoRestante}." +
                (est.AcaoUsada ? "" : " A Disparada (ação) dá mais movimento."));
        est.MovimentoRestante -= caminho.Custo;

        // anda casa por casa: quem está em alerta pode atacar no meio do caminho
        var passos = caminho.Passos.ToList();
        if (passos.Count == 0 || passos[0] != origem) passos.Insert(0, origem);
        var parou = destino;
        int andou = passos.Count;
        for (int i = 1; i < passos.Count; i++)
        {
            if (!ReacoesDnd(m, p, passos[i - 1], passos[i], out var ondeFicou)) { parou = ondeFicou; andou = ondeFicou == passos[i] ? i + 1 : i; break; }
        }

        p.X = parou.X; p.Y = parou.Y;
        if (!p.Vivo) return; // caiu no meio do caminho
        var texto = Narrador.Movimento(p.Nome, caminho.Custo);
        if (passos.Skip(1).Take(andou - 1).SelectMany(c => Grade.Corpo(c, p.Tam))
                .Any(c => m.Mapa.SuperficieEm(c.X, c.Y) is { } s && Efeitos.Dificil(s.Tipo)))
            texto += " 🟫 Terreno difícil: cada casa de lama custou o dobro.";
        if (EntrarNaCasa(m, p, passos.Skip(1).Take(andou - 1)) is { } efeito) texto += "\n" + efeito;
        var entrada = Registrar(m, "movimento", texto, autor: p);
        entrada.Som = "passos";
        entrada.Caminho = passos.Take(andou).ToList();
        entrada.PersonagemId = p.Id;
    }

    // =============================================================== ATAQUE

    private void AtacarSemAnimar(Mesa m, int personagemId, Pos alvoPos)
        => DndAtacar(m, personagemId, alvoPos);

    // =============================================================== SKILLS

    private void UsarSkillSemAnimar(Mesa m, int personagemId, int skillId, Pos alvoPos)
        => DndUsarSkill(m, personagemId, skillId, alvoPos);

    /// <summary>Aplica o buff (ou debuff) e devolve quem ficou com ele: com teste de resistência, o inimigo que passa escapa.</summary>
    private List<Personagem> SkillBuff(Mesa m, Personagem p, Skill s, List<Personagem> alvos, int? concentracao = null)
    {
        var c = m.Combate!;
        var resumo = new List<(string, string)>();
        var rolagens = new List<Rolagem>();
        var pegou = new List<Personagem>();
        int cd = RegrasDnd.Cd(p, m);
        foreach (var a in alvos)
        {
            // como no 5e (Perdição, Causar Medo): só quem é do outro lado testa; aliado aceita o efeito
            string teste = "";
            if (s.Teste == "resistencia" && !Regras.Aliados(a, p) && a.Id != p.Id)
            {
                var (r, todas, _) = RolarD20(m, a, RegrasDnd.Resistencia(a, s.Resistencia, m), $"Resistência · {a.Nome}", 0, 0);
                rolagens.AddRange(todas);
                bool passou = r.Total >= cd;
                teste = $": {Regras.Sigla(s.Resistencia)} d20 [{r.Naturais[0]}] {RegrasDnd.Sinal(r.Bonus)} = {r.Total} contra CD {cd}";
                if (passou)
                {
                    c.Resistiram.Add(a.Id);
                    resumo.Add(($"🛡️ {a.Nome}{teste} → passou, nada", ""));
                    continue;
                }
                teste += " → falhou";
            }
            pegou.Add(a);
            var e = c.Estado(a.Id);
            e.Buffs.RemoveAll(b => b.Nome == s.Nome); // mesmo buff não acumula: renova
            // valor 0 = a skill só deixa a condição (Bênção, Invisibilidade): não cria buff de atributo
            if (s.Quantidade != 0) e.Buffs.Add(new Buff { Nome = s.Nome, Atributo = s.Atributo, Valor = s.Quantidade, TurnosRestantes = s.DuracaoBuff, AplicadoPor = p.Nome,
                ForaDaVez = a.Id != c.AtualId, Concentracao = concentracao, Em = s.BuffEm, Faces = Math.Max(1, s.Faces) });
            resumo.Add(($"✨ {a.Nome}{teste}", Narrador.Buffs(e)));
        }
        bool debuff = s.Quantidade < 0 || s.Afeta == AlvoPermitido.Inimigos;
        Registrar(m, "buff", Narrador.Buff(p.Nome, s, resumo), rolagens.Count > 0 ? rolagens : null, p).Som = debuff ? "maldicao" : "buff";
        return pegou;
    }

    // =============================================================== TURNO

    public void Passar(Mesa m, int personagemId)
    {
        var (p, est) = VezDe(m, personagemId, passando: true);
        var c = m.Combate!;

        var expirados = TerminarTurno(est);
        Registrar(m, "turno", Narrador.FimTurno(p.Nome, Narrador.Buffs(est) + Narrador.Condicoes(est), expirados), autor: p);
        if (p.InvocadoPor != null && p.InvocacaoTurnos > 0 && --p.InvocacaoTurnos == 0)
        {
            p.X = p.Y = null; p.VidaAtual = 0;
            Registrar(m, "efeito", $"💨 O tempo de {p.Nome} acabou: some numa nuvem de fumaça.", autor: p).Som = "teleporte";
        }

        AvancarTurno(m);
    }

    /// <summary>
    /// Quem está na vez caiu (ataque de oportunidade, a própria área, uma superfície, o mestre zerou a vida)
    /// ou saiu do tabuleiro: a vez passa sozinha, para o combate não travar. Roda depois de toda ação na mesa.
    /// </summary>
    public void ConferirVez(Mesa m)
    {
        var c = m.Combate;
        if (c?.Ativo != true || c.Ordem.Count == 0) return;
        ConferirConcentracao(m);
        var p = m.Personagem(c.AtualId ?? 0);
        if (p is { Vivo: true, NoTabuleiro: true }) return;
        if (p != null)
        {
            TerminarTurno(c.Estado(p.Id));
            Registrar(m, "turno", p.NoTabuleiro ? $"⏭️ {p.Nome} caiu na própria vez. A vez passa." : $"⏭️ {p.Nome} saiu do tabuleiro. A vez passa.", autor: p);
        }
        AvancarTurno(m);
    }

    /// <summary>
    /// Buffs contam no começo do turno de quem recebeu: "2 turnos" usado na própria vez vale este turno e o
    /// próximo (use antes de atacar), e buff de defesa cobre a vez dos inimigos até o turno dele voltar.
    /// </summary>
    internal static List<string> ContarBuffs(EstadoCombatente est)
    {
        foreach (var b in est.Buffs) { if (b.ForaDaVez) b.ForaDaVez = false; else b.TurnosRestantes--; }
        var expirados = est.Buffs.Where(b => b.TurnosRestantes <= 0).Select(b => b.Nome).ToList();
        est.Buffs.RemoveAll(b => b.TurnosRestantes <= 0);
        return expirados;
    }

    /// <summary>Condições contam no fim do turno do personagem.</summary>
    private static List<string> TerminarTurno(EstadoCombatente est)
    {
        var expirados = new List<string>();
        foreach (var c in est.Condicoes) { if (c.NovoNoTurno) c.NovoNoTurno = false; else c.Turnos--; }
        expirados.AddRange(est.Condicoes.Where(c => c.Turnos <= 0).Select(c => Efeitos.Nome(c.Tipo)));
        est.Condicoes.RemoveAll(c => c.Turnos <= 0);
        return expirados;
    }

    private void AvancarTurno(Mesa m)
    {
        var c = m.Combate!;
        if (!c.Ativo) return;
        // quem perde a vez (atordoado) ou cai por veneno é pulado; o limite evita laço infinito
        for (int voltas = 0; voltas < c.Ordem.Count * 3 + 2 && c.Ativo; voltas++)
        {
            c.Indice++;
            if (c.Indice >= c.Ordem.Count)
            {
                c.Indice = 0;
                c.Rodada++;
                Registrar(m, "rodada", Narrador.NovaRodada(c.Rodada)).Som = "rodada";
                PassarRodadaSuperficies(m);
            }
            var prox = m.Personagem(c.Ordem[c.Indice]);
            // D&D: herói caído rola o teste contra a morte na vez dele (e só joga se tirar 20)
            if (prox != null && RegrasDnd.Caido(prox, m) && !prox.Dnd.Estabilizado)
            {
                c.TurnoComecouEm = DateTime.UtcNow;
                if (!TesteContraMorte(m, prox) || !c.Ativo) continue;
            }
            if (prox is { Vivo: true, NoTabuleiro: true } && ComecarTurno(m, prox)) return;
        }
    }

    /// <summary>Prepara o turno. Retorna falso se o personagem não pode jogar (caiu ou está atordoado).</summary>
    private bool ComecarTurno(Mesa m, Personagem p)
    {
        var c = m.Combate!;
        var e = c.Estado(p.Id);
        c.TurnoComecouEm = DateTime.UtcNow;
        var buffsAcabaram = ContarBuffs(e);
        var passou = buffsAcabaram.Count > 0 ? $"\n   💨 {string.Join(", ", buffsAcabaram)} passou." : "";

        // efeitos do começo do turno: superfície embaixo e condições (veneno, fogo...)
        if (InicioDeTurnoEfeitos(m, p, e) is false) return false;

        DndComecarTurno(p, e, m);
        if (e.Condicoes.Any(x => x.Tipo == "atordoado"))
        {
            var exp = buffsAcabaram.Concat(TerminarTurno(e)).ToList();
            Registrar(m, "turno", $"💫 {p.Nome} está atordoado e perde a vez." +
                (exp.Count > 0 ? $"\n   💨 {string.Join(", ", exp)} passou." : ""), autor: p).Som = "vez";
            return false;
        }
        Registrar(m, "turno", InicioTurnoDnd(p, e) + Narrador.Condicoes(e) + passou, autor: p).Som = "vez";
        return true;
    }

    // =============================================================== INVOCAÇÃO

    /// <summary>
    /// Criaturas do bestiário entram ao lado de quem chamou: mesmo lado, mesmo dono (o jogador
    /// controla), jogam logo depois dele e somem quando o tempo acaba, quando caem, quando quem
    /// chamou cai ou quando o combate termina.
    /// </summary>
    private void Invocar(Mesa m, Personagem p, Skill skill, Personagem modelo, Pos alvo)
    {
        var c = m.Combate!;
        int qtd = Math.Clamp(skill.Quantidade, 1, Regras.InvocacaoMax);
        int depois = c.Ordem.IndexOf(p.Id);
        int ja = m.Personagens.Count(x => x.InvocadoPor == p.Id);
        var casas = new List<Pos>();
        for (int i = 0; i < qtd; i++)
        {
            // uma por vez: a criatura grande precisa caber, e a próxima não pode ficar em cima da anterior
            var casa = CasasLivres(m, alvo).FirstOrDefault(x => CabeAli(m, x, modelo.Tam));
            if (casa == null) break;
            casas.Add(casa);
            var n = System.Text.Json.JsonSerializer.Deserialize<Personagem>(System.Text.Json.JsonSerializer.Serialize(modelo))!;
            n.Id = m.NovoId();
            n.Nome = qtd == 1 && ja == 0 ? $"{modelo.Nome} de {p.Nome}" : $"{modelo.Nome} {ja + i + 1} de {p.Nome}";
            n.Npc = p.Npc; n.Lado = p.Lado; n.JogadorId = p.JogadorId; n.Cor = p.Cor;
            n.InvocadoPor = p.Id; n.InvocacaoTurnos = Math.Max(0, skill.DuracaoBuff);
            n.Xp = 0; n.Ouro = 0; n.Inventario = new();
            n.X = casa.X; n.Y = casa.Y;
            n.Dnd.Morto = false; n.Dnd.Sucessos = n.Dnd.Falhas = 0;
            n.VidaAtual = Regras.VidaMax(n, m);
            m.Personagens.Add(n);
            c.Estado(n.Id).Iniciativa = c.Estado(p.Id).Iniciativa;
            c.Ordem.Insert(depois + 1 + i, n.Id); // joga logo depois de quem chamou
            if (depois + 1 + i <= c.Indice) c.Indice++;
        }
        if (casas.Count == 0) throw new RegraException(modelo.Tam > 1 ? $"Não há espaço para {modelo.Nome} ({modelo.Tam}×{modelo.Tam} casas) ali." : "Não há espaço livre ali.");
        Registrar(m, "acao", Narrador.Invocacao(p.Nome, skill, modelo.Nome, casas.Count, skill.DuracaoBuff), autor: p).Som = "sombra";
    }

    /// <summary>Casas livres começando pelo alvo e indo para os vizinhos.</summary>
    private static IEnumerable<Pos> CasasLivres(Mesa m, Pos inicio)
    {
        var vistas = new HashSet<Pos> { inicio };
        var fila = new Queue<Pos>(); fila.Enqueue(inicio);
        while (fila.Count > 0)
        {
            var c = fila.Dequeue();
            if (m.Mapa.Dentro(c.X, c.Y) && !m.Mapa.Bloqueado(c.X, c.Y) && PersonagemEm(m, c) == null) yield return c;
            if (Grade.Distancia(inicio, c) >= 3) continue;
            for (int dx = -1; dx <= 1; dx++) for (int dy = -1; dy <= 1; dy++)
            {
                var v = new Pos(c.X + dx, c.Y + dy);
                if (m.Mapa.Dentro(v.X, v.Y) && vistas.Add(v)) fila.Enqueue(v);
            }
        }
    }

    /// <summary>No fim do combate as criaturas invocadas vão embora de vez.</summary>
    private static void LimparInvocacoes(Mesa m)
    {
        var ids = m.Personagens.Where(x => x.InvocadoPor != null).Select(x => x.Id).ToHashSet();
        if (ids.Count == 0) return;
        m.Personagens.RemoveAll(x => ids.Contains(x.Id));
    }

    // =============================================================== AUXILIARES

    private void DepoisDoDano(Mesa m, IEnumerable<(Personagem alvo, Narrador.Impacto imp)> resultados)
        => DepoisDoDano(m, resultados.Where(r => r.imp.Morreu).Select(r => r.alvo));

    private void DepoisDoDano(Mesa m, IEnumerable<Personagem> mortos)
    {
        foreach (var alvo in mortos.ToList())
        {
            if (!alvo.Npc && alvo.InvocadoPor == null)
                Registrar(m, "morte", $"💫 {alvo.Nome} caiu! Na vez dele, rola testes contra a morte. Uma cura levanta.", autor: alvo).Som = "morte";
            else Registrar(m, "morte", Narrador.Morte(alvo.Nome), autor: alvo).Som = "morte";
            if (m.Combate?.Ativo == true && (m.Combate.AutorForcado ?? m.Combate.AtualId) is int atorId && m.Personagem(atorId) is { } ator && !Regras.Aliados(ator, alvo))
                m.Combate.Stats(ator.InvocadoPor ?? ator.Id).Abates++;
            if (alvo.InvocadoPor != null) { alvo.X = alvo.Y = null; continue; } // criatura some, sem XP
            if (alvo.Npc) { SoltarSaque(m, alvo); DarXpPelaMorte(m, alvo); }
            // quem invocou caiu: as criaturas dele vão embora
            foreach (var cria in m.Personagens.Where(x => x.InvocadoPor == alvo.Id && x.NoTabuleiro).ToList())
            {
                cria.X = cria.Y = null; cria.VidaAtual = 0;
                Registrar(m, "efeito", $"💨 {cria.Nome} se desfaz no ar.", autor: cria);
            }
        }
        VerificarVitoria(m);
        // quem estava jogando caiu no próprio turno (ataque de oportunidade, fogo no chão): a vez passa
        var c = m.Combate;
        if (c?.Ativo == true && c.AutorForcado == null && c.AtualId is int atual && mortos.Any(x => x.Id == atual))
        {
            Registrar(m, "turno", $"⏳ Fim de turno de {m.Personagem(atual)?.Nome}");
            AvancarTurno(m);
        }
    }

    public void VerificarVitoria(Mesa m)
    {
        var c = m.Combate!;
        var lutando = c.Ordem.Select(id => m.Personagem(id)).Where(p => p != null && p.InvocadoPor == null).Select(p => p!).ToList();
        // sem o lado dos heróis (só NPCs brigando entre si) o mestre encerra quando quiser
        if (!lutando.Any(p => Lados.De(p) == Lados.Herois)) return;
        if (lutando.Select(Lados.De).Distinct().Count() < 2) return;

        // acaba quando caiu o lado dos heróis inteiro, ou quando só ele ficou de pé
        bool heroisVivos = lutando.Any(p => Lados.De(p) == Lados.Herois && p.Vivo);
        bool outrosVivos = lutando.Any(p => Lados.De(p) != Lados.Herois && p.Vivo);
        if (heroisVivos && outrosVivos) return;

        c.Ativo = false;
        Registrar(m, "vitoria", Narrador.Vitoria(heroisVivos)).Som = heroisVivos ? "vitoria" : "derrota";
        GerarResumo(m, heroisVivos);
        LimparInvocacoes(m);
        foreach (var p in m.Personagens) p.VidaTemp = 0;
    }

    /// <param name="passando">Passar a vez vale mesmo caído ou fora do tabuleiro (senão o turno trava).</param>
    private (Personagem p, EstadoCombatente est) VezDe(Mesa m, int personagemId, bool passando = false)
    {
        var c = m.Combate;
        if (c?.Ativo != true) throw new RegraException("Não há combate em andamento.");
        var p = m.Personagem(personagemId) ?? throw new RegraException("Personagem não encontrado.");
        if (c.AtualId != p.Id) throw new RegraException($"Não é a vez de {p.Nome}.");
        if (!passando && !p.Vivo) throw new RegraException($"{p.Nome} está caído.");
        if (!passando && !p.NoTabuleiro) throw new RegraException($"{p.Nome} não está no tabuleiro.");
        return (p, c.Estado(p.Id));
    }

    /// <summary>Quem (vivo) está nessa casa. Criatura grande responde por todas as casas do corpo.</summary>
    public static Personagem? PersonagemEm(Mesa m, Pos pos) =>
        m.Personagens.FirstOrDefault(p => p.Vivo && p.Ocupa(pos));

    /// <summary>O corpo de tamanho t cabe com a ponta em a: dentro do mapa, sem obstáculo e sem ninguém vivo (fora quem está se mexendo).</summary>
    public static bool CabeAli(Mesa m, Pos a, int t, int? quemId = null) =>
        Grade.Cabe(m.Mapa, a, t) && Grade.Corpo(a, t).All(c => !m.Personagens.Any(o => o.Id != quemId && o.Vivo && o.Ocupa(c)));

    /// <summary>Inimigos vivos bloqueiam a passagem; qualquer vivo ocupa a casa.</summary>
    public static (HashSet<Pos> inimigos, HashSet<Pos> ocupadas) Ocupacao(Mesa m, Personagem quem)
    {
        var inimigos = new HashSet<Pos>();
        var ocupadas = new HashSet<Pos>();
        foreach (var o in m.Personagens.Where(o => o.Vivo && o.NoTabuleiro && o.Id != quem.Id))
        {
            foreach (var pos in Grade.Corpo(o.Ancora, o.Tam))
            {
                ocupadas.Add(pos);
                if (!Regras.Aliados(quem, o)) inimigos.Add(pos);
            }
        }
        return (inimigos, ocupadas);
    }

    private static bool Afeta(Skill s, Personagem conjurador, Personagem alvo) => s.Afeta switch
    {
        AlvoPermitido.Inimigos => !Regras.Aliados(conjurador, alvo),
        AlvoPermitido.Aliados => Regras.Aliados(conjurador, alvo),
        AlvoPermitido.Proprio => alvo.Id == conjurador.Id,
        _ => true
    };

    public static readonly string[] SonsDeSkill = { "fogo", "gelo", "raio", "flecha", "corte", "impacto", "sombra", "veneno", "luz" };

    /// <summary>Som escolhido pelo mestre; se não tiver, adivinha pelo atributo.</summary>
    private static string SomDaSkill(Skill s) =>
        !string.IsNullOrEmpty(s.Som) ? s.Som : s.Atributo switch
        {
            Atributo.Int => "raio",
            Atributo.Des => "flecha",
            _ => "impacto"
        };

    private static Skill Clonar(Skill s, FormatoArea f) => new()
    {
        Id = s.Id, Nome = s.Nome, Categoria = s.Categoria, Formato = f, Alcance = s.Alcance, TamanhoArea = s.TamanhoArea
    };

    public static string SkinDe(Mesa m, Personagem p) =>
        p.JogadorId is int jid && m.Jogadores.FirstOrDefault(j => j.Id == jid) is { } j ? j.Skin : m.SkinMestre;

    public static EntradaLog Registrar(Mesa m, string tipo, string texto, List<Rolagem>? rolagens = null, Personagem? autor = null)
    {
        var e = new EntradaLog
        {
            Id = m.NovoId(),
            Rodada = m.Combate?.Ativo == true ? m.Combate.Rodada : 0,
            Tipo = tipo,
            Texto = texto,
            Autor = autor?.Nome,
            Cor = autor?.Cor,
            Rolagens = rolagens ?? new()
        };
        m.Log.Add(e);
        if (m.Log.Count > 600) m.Log.RemoveRange(0, m.Log.Count - 600);
        return e;
    }
}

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
        if (m.EhDnd) foreach (var p in participantes) { p.Dnd.Sucessos = p.Dnd.Falhas = 0; p.Dnd.Estabilizado = false; }
        if (participantes.Count < 2) throw new RegraException("Coloque pelo menos 2 personagens vivos no tabuleiro.");

        var c = new Combate();
        m.Combate = c;
        Registrar(m, "sistema", Narrador.InicioCombate(participantes.Count));

        var rolagens = new List<Rolagem>();
        var valores = new List<(Personagem p, int valor, int des)>();
        foreach (var p in participantes)
        {
            int bonus = m.EhDnd ? RegrasDnd.Iniciativa(p, m) : Regras.BonusIniciativa(p, m);
            var r = dados.Rolar(1, m.EhDnd ? 20 : 6, bonus, rotulo: $"Iniciativa · {p.Nome}", skin: SkinDe(m, p));
            rolagens.Add(r);
            valores.Add((p, r.Total, bonus));
            var e = c.Estado(p.Id);
            e.Iniciativa = r.Total;
            p.PaAtual = Regras.PaMax(p, m);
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

        int extra = Math.Max(0, caminho.Custo - est.MovimentoRestante);
        int paNecessario = (int)Math.Ceiling(extra / (double)Regras.CasasPorPa);
        if (m.EhDnd && extra > 0)
            throw new RegraException($"Longe demais: precisa de {caminho.Custo} casas e sobram {est.MovimentoRestante}." +
                (est.AcaoUsada ? "" : " A Disparada (ação) dá mais movimento."));
        if (paNecessario > p.PaAtual)
            throw new RegraException($"Longe demais: precisa de {caminho.Custo} de movimento (tem {est.MovimentoRestante} + {p.PaAtual} PA).");

        if (paNecessario > 0)
        {
            p.PaAtual -= paNecessario;
            // sobra do PA comprado vira movimento
            est.MovimentoRestante = est.MovimentoRestante + paNecessario * Regras.CasasPorPa - caminho.Custo;
        }
        else est.MovimentoRestante -= caminho.Custo;

        // anda casa por casa: quem está em alerta pode atacar no meio do caminho
        var passos = caminho.Passos.ToList();
        if (passos.Count == 0 || passos[0] != origem) passos.Insert(0, origem);
        var parou = destino;
        int andou = passos.Count;
        for (int i = 1; i < passos.Count; i++)
        {
            if (!(m.EhDnd ? ReacoesDnd(m, p, passos[i - 1], passos[i], out var ondeFicou) : ReacoesDeAlerta(m, p, passos[i - 1], passos[i], out ondeFicou))) { parou = ondeFicou; andou = ondeFicou == passos[i] ? i + 1 : i; break; }
        }

        p.X = parou.X; p.Y = parou.Y;
        if (!p.Vivo) return; // caiu no meio do caminho
        var texto = Narrador.Movimento(p.Nome, caminho.Custo, paNecessario);
        if (passos.Skip(1).Take(andou - 1).SelectMany(c => Grade.Corpo(c, p.Tam))
                .Any(c => m.Mapa.SuperficieEm(c.X, c.Y) is { } s && Efeitos.Dificil(s.Tipo)))
            texto += " 🟫 Terreno difícil: cada casa de lama custou o dobro.";
        if (EntrarNaCasa(m, p, passos.Skip(1).Take(andou - 1)) is { } efeito) texto += "\n" + efeito;
        var entrada = Registrar(m, "movimento", texto, autor: p);
        entrada.Som = "passos";
        entrada.Caminho = passos.Take(andou).ToList();
        entrada.PersonagemId = p.Id;
    }

    // =============================================================== ALERTA (ataque de oportunidade)

    /// <summary>
    /// Gasta 1 PA e encerra o turno. Até o próximo turno, o personagem ataca com a arma
    /// o primeiro inimigo que: (corpo a corpo) sair de uma casa ao lado dele, ou
    /// (arma de alcance, inclusive cajado de mago) se mexer dentro do alcance e da visão.
    /// </summary>
    public void Alerta(Mesa m, int personagemId)
    {
        if (m.EhDnd) throw new RegraException("No D&D o ataque de oportunidade é automático: gasta a reação quando um inimigo sai de perto.");
        var (p, est) = VezDe(m, personagemId);
        if (p.PaAtual < Regras.CustoAlerta) throw new RegraException("Precisa de 1 PA sobrando para ficar em alerta.");
        p.PaAtual -= Regras.CustoAlerta;
        est.Alerta = true;
        var arma = m.Equipamento(p.ArmaId);
        int alcance = arma?.Alcance ?? 1;
        Registrar(m, "acao", $"🛡️ {p.Nome} fica em alerta com {arma?.Nome ?? "os punhos"}." +
            (alcance > 1 ? $"\n╰─ Ataca o primeiro inimigo que se mexer a até {alcance} casas." : "\n╰─ Ataca o primeiro inimigo que sair do lado dele."), autor: p).Som = "buff";
        Passar(m, personagemId);
    }

    /// <summary>
    /// O personagem p vai de "de" para "para". Dispara os alertas dos inimigos.
    /// Retorna false se ele caiu (ou o combate acabou); "ficou" diz onde.
    /// </summary>
    private bool ReacoesDeAlerta(Mesa m, Personagem p, Pos de, Pos para, out Pos ficou)
    {
        ficou = para;
        var c = m.Combate!;
        foreach (var g in c.Ordem.Select(id => m.Personagem(id)).ToList())
        {
            if (g == null || g.Id == p.Id || !g.Vivo || !g.NoTabuleiro || Regras.Aliados(g, p)) continue;
            var eg = c.Estado(g.Id);
            if (!eg.Alerta) continue;
            var arma = m.Equipamento(g.ArmaId);
            int alcance = arma?.Alcance ?? 1;
            var pg = new Pos(g.X!.Value, g.Y!.Value);
            Pos onde;
            if (alcance <= 1)
            {
                // corpo a corpo: sair de perto
                if (Grade.DistanciaCorpos(pg, g.Tam, de, p.Tam) > 1 || Grade.DistanciaCorpos(pg, g.Tam, para, p.Tam) <= 1) continue;
                onde = de;
            }
            else
            {
                // à distância: se mexer dentro do alcance, com visão
                var par = Grade.MelhorPar(m.Mapa, pg, g.Tam, para, p.Tam);
                if (par.dist > alcance || !par.visao) continue;
                onde = para;
            }
            eg.Alerta = false;
            p.X = onde.X; p.Y = onde.Y;
            AtaqueDeOportunidade(m, g, p);
            if (!p.Vivo || !c.Ativo) { ficou = onde; return false; }
        }
        return true;
    }

    private void AtaqueDeOportunidade(Mesa m, Personagem g, Personagem alvo)
    {
        var c = m.Combate!;
        var arma = m.Equipamento(g.ArmaId);
        string nomeArma = arma?.Nome ?? "Punhos";
        int qtd = arma?.Quantidade ?? 1, faces = arma?.Faces ?? 3, alcance = arma?.Alcance ?? 1;
        var atributo = arma?.Atributo ?? Atributo.For;
        int efetivo = Regras.AtributoEfetivo(g, atributo, m);
        int bonus = Regras.ModAtributo(efetivo);
        var rolagem = dados.Rolar(qtd, faces, bonus, Regras.PisoDado(efetivo, faces), $"Oportunidade · {g.Nome}", SkinDe(m, g));
        var rolagens = new List<Rolagem> { rolagem };
        c.AutorForcado = g.Id;
        try
        {
            var antes = Antes(m);
            var imp = Golpear(m, alvo, rolagem, rolagens);
            var info = Narrador.AtributoInfo(atributo, Regras.AtributoBase(g, atributo, m), efetivo, bonus);
            Registrar(m, "acao", "⚡ Ataque de oportunidade!\n" + Narrador.Ataque(g.Nome, nomeArma, rolagem, info, bonus, rolagem.Critico, imp,
                Narrador.Buffs(c.Estado(g.Id))), rolagens, g).Som = alcance > 1 ? "flecha" : faces >= 8 ? "impacto" : "corte";
            DepoisDoDano(m, new[] { (alvo, imp) });
            Animar(m, antes, "oportunidade", g, new() { new(alvo.X ?? 0, alvo.Y ?? 0) }, "golpe");
        }
        finally { c.AutorForcado = null; }
    }

    // =============================================================== ATAQUE

    private void AtacarSemAnimar(Mesa m, int personagemId, Pos alvoPos)
    {
        if (m.EhDnd) { DndAtacar(m, personagemId, alvoPos); return; }
        var (p, est) = VezDe(m, personagemId);
        var alvo = PersonagemEm(m, alvoPos) ?? throw new RegraException("Não há ninguém nessa casa.");
        if (alvo.Id == p.Id) throw new RegraException("Atacar a si mesmo? Melhor não.");
        if (Regras.Aliados(p, alvo)) throw new RegraException($"{alvo.Nome} é um aliado.");
        if (p.PaAtual < Regras.CustoAtaque) throw new RegraException($"PA insuficiente ({p.PaAtual}/{Regras.CustoAtaque}).");

        var arma = m.Equipamento(p.ArmaId);
        string nomeArma = arma?.Nome ?? "Punhos";
        int qtd = arma?.Quantidade ?? 1, faces = arma?.Faces ?? 3, alcance = arma?.Alcance ?? 1;
        var atributo = arma?.Atributo ?? Atributo.For;

        // corpos grandes: conta da casa mais perto de um até a do outro
        var (_, _, dist, visao) = Grade.MelhorPar(m.Mapa, p.Ancora, p.Tam, alvo.Ancora, alvo.Tam);
        if (dist > alcance) throw new RegraException($"Fora do alcance de {nomeArma} ({dist}/{alcance} casas).");
        if (!visao) throw new RegraException("Algo bloqueia a visão.");

        p.PaAtual -= Regras.CustoAtaque;

        int efetivo = Regras.AtributoEfetivo(p, atributo, m);
        int bonus = Regras.ModAtributo(efetivo);
        var rolagem = dados.Rolar(qtd, faces, bonus, Regras.PisoDado(efetivo, faces), $"{nomeArma} · {p.Nome}", SkinDe(m, p));
        var rolagens = new List<Rolagem> { rolagem };

        var imp = Golpear(m, alvo, rolagem, rolagens);
        var info = Narrador.AtributoInfo(atributo, Regras.AtributoBase(p, atributo, m), efetivo, bonus);
        Registrar(m, "acao", Narrador.Ataque(p.Nome, nomeArma, rolagem, info, bonus, rolagem.Critico, imp,
            Narrador.Buffs(est)), rolagens, p).Som = alcance > 1 ? "flecha" : faces >= 8 ? "impacto" : "corte";

        DepoisDoDano(m, new[] { (alvo, imp) });
    }

    // =============================================================== SKILLS

    private void UsarSkillSemAnimar(Mesa m, int personagemId, int skillId, Pos alvoPos)
    {
        if (m.EhDnd) { DndUsarSkill(m, personagemId, skillId, alvoPos); return; }
        var (p, est) = VezDe(m, personagemId);
        var skill = m.Skill(skillId);
        if (skill == null || !p.SkillIds.Contains(skillId) || skill.Sistema != Sistemas.Legado) throw new RegraException($"{p.Nome} não conhece essa skill.");

        int custo = Regras.CustoSkill(skill);
        if (p.PaAtual < custo) throw new RegraException($"PA insuficiente para [{skill.Nome}] ({p.PaAtual}/{custo}).");
        int limite = Regras.LimiteSkills(p, m);
        if (est.SkillsUsadas >= limite) throw new RegraException($"{p.Nome} já usou o limite de skills neste turno ({est.SkillsUsadas}/{limite}).");
        if (est.Recargas.TryGetValue(skillId, out var rec) && rec > 0)
            throw new RegraException($"[{skill.Nome}] ainda está recarregando ({rec} turno{(rec > 1 ? "s" : "")}).");

        // corpo grande: a skill sai da casa do corpo mais perto da mira
        var origem = Grade.MaisPerto(p.Ancora, p.Tam, alvoPos);
        var formato = skill.Categoria is CategoriaSkill.Teleporte or CategoriaSkill.Invocacao ? FormatoArea.Alvo : skill.Formato;
        var skillMira = formato == skill.Formato ? skill : Clonar(skill, formato);
        var erro = Grade.ValidarMira(m.Mapa, skillMira, origem, alvoPos);
        if (erro != null) throw new RegraException(erro);

        if (skill.Categoria == CategoriaSkill.Teleporte && !CabeAli(m, alvoPos, p.Tam, p.Id))
            throw new RegraException(p.Tam > 1 ? $"{p.Nome} não cabe ali ({p.Tam}×{p.Tam} casas)." : "Essa casa está ocupada.");
        if (skill.Categoria == CategoriaSkill.Invocacao && (m.Mapa.Bloqueado(alvoPos.X, alvoPos.Y) || PersonagemEm(m, alvoPos) != null))
            throw new RegraException("Essa casa está ocupada.");
        Personagem? modeloInvocacao = null;
        if (skill.Categoria == CategoriaSkill.Invocacao)
            modeloInvocacao = m.Modelos.FirstOrDefault(x => x.Id == skill.ModeloId)
                ?? throw new RegraException($"A criatura de [{skill.Nome}] não está mais no bestiário.");

        p.PaAtual -= custo;
        est.SkillsUsadas++;
        if (skill.Recarga > 0) est.Recargas[skillId] = skill.Recarga;

        var area = Grade.Area(m.Mapa, skillMira, origem, alvoPos);
        var atingidos = area.Select(c => PersonagemEm(m, c)).Where(x => x != null).Select(x => x!)
            .Where(x => Afeta(skill, p, x)).Distinct().ToList();

        switch (skill.Categoria)
        {
            case CategoriaSkill.Dano: SkillDano(m, p, est, skill, atingidos.Where(a => a.Id != p.Id).ToList()); break;
            case CategoriaSkill.Cura: SkillCura(m, p, est, skill, atingidos); break;
            case CategoriaSkill.Buff: SkillBuff(m, p, skill, atingidos); break;
            case CategoriaSkill.Teleporte:
                p.X = alvoPos.X; p.Y = alvoPos.Y;
                var texto = Narrador.Teleporte(p.Nome, skill, origem, alvoPos);
                if (EntrarNaCasa(m, p) is { } efeito) texto += "\n" + efeito;
                Registrar(m, "movimento", texto, autor: p).Som = "teleporte";
                return;
            case CategoriaSkill.Invocacao:
                Invocar(m, p, skill, modeloInvocacao!, alvoPos);
                return;
        }

        // condições, elementos e superfícies (no estilo Divinity)
        var alvosCondicao = skill.Categoria == CategoriaSkill.Dano ? atingidos.Where(a => a.Id != p.Id) : atingidos;
        EfeitosDeArea(m, skill.Som, skill.Condicao, skill.Superficie, area, alvosCondicao.ToList(), skill.DuracaoSuperficie);
    }

    private void SkillDano(Mesa m, Personagem p, EstadoCombatente est, Skill s, List<Personagem> alvos)
    {
        int efetivo = Regras.AtributoEfetivo(p, s.Atributo, m);
        int bonus = Regras.ModAtributo(efetivo);
        var rolagem = dados.Rolar(s.Quantidade, s.Faces, bonus, Regras.PisoDado(efetivo, s.Faces), $"{s.Nome} · {p.Nome}", SkinDe(m, p));
        var rolagens = new List<Rolagem> { rolagem };

        var impactos = alvos.Select(a => (a, imp: Golpear(m, a, rolagem, rolagens))).ToList();
        var info = Narrador.AtributoInfo(s.Atributo, Regras.AtributoBase(p, s.Atributo, m), efetivo, bonus);
        Registrar(m, "acao", Narrador.SkillDano(p.Nome, s, rolagem, info, bonus, rolagem.Critico,
            impactos.Select(i => i.imp).ToList(), Narrador.Buffs(est)), rolagens, p).Som = SomDaSkill(s);
        DepoisDoDano(m, impactos);
    }

    private void SkillCura(Mesa m, Personagem p, EstadoCombatente est, Skill s, List<Personagem> alvos)
    {
        int efetivo = Regras.AtributoEfetivo(p, s.Atributo, m);
        int bonus = Regras.ModAtributo(efetivo);
        var rolagem = dados.Rolar(s.Quantidade, s.Faces, bonus, Regras.PisoDado(efetivo, s.Faces), $"{s.Nome} · {p.Nome}", SkinDe(m, p));
        var curados = new List<(string, int, int, int)>();
        foreach (var a in alvos)
        {
            int max = Regras.VidaMax(a, m);
            int curado = Math.Min(rolagem.Total, max - a.VidaAtual);
            a.VidaAtual += curado;
            Contar(m, a, 0, curado);
            curados.Add((a.Nome, curado, a.VidaAtual, max));
        }
        var info = Narrador.AtributoInfo(s.Atributo, Regras.AtributoBase(p, s.Atributo, m), efetivo, bonus);
        Registrar(m, "cura", Narrador.Cura(p.Nome, s, rolagem, info, bonus, curados, Narrador.Buffs(est)),
            new() { rolagem }, p).Som = "cura";
    }

    private void SkillBuff(Mesa m, Personagem p, Skill s, List<Personagem> alvos)
    {
        var c = m.Combate!;
        var resumo = new List<(string, string)>();
        foreach (var a in alvos)
        {
            var e = c.Estado(a.Id);
            e.Buffs.RemoveAll(b => b.Nome == s.Nome); // mesmo buff não acumula: renova
            e.Buffs.Add(new Buff { Nome = s.Nome, Atributo = s.Atributo, Valor = s.Quantidade, TurnosRestantes = s.DuracaoBuff, AplicadoPor = p.Nome });
            resumo.Add((a.Nome, Narrador.Buffs(e)));
        }
        Registrar(m, "buff", Narrador.Buff(p.Nome, s, resumo), autor: p).Som = s.Quantidade < 0 ? "maldicao" : "buff";
    }

    // =============================================================== TURNO

    public void Passar(Mesa m, int personagemId)
    {
        var (p, est) = VezDe(m, personagemId);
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

    /// <summary>Buffs e condições do personagem contam no fim do turno dele.</summary>
    private static List<string> TerminarTurno(EstadoCombatente est)
    {
        var expirados = new List<string>();
        foreach (var b in est.Buffs) b.TurnosRestantes--;
        expirados.AddRange(est.Buffs.Where(b => b.TurnosRestantes <= 0).Select(b => b.Nome));
        est.Buffs.RemoveAll(b => b.TurnosRestantes <= 0);
        foreach (var c in est.Condicoes) c.Turnos--;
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
        e.Alerta = false; // o alerta vale até o próximo turno

        // efeitos do começo do turno: superfície embaixo e condições (veneno, fogo...)
        if (InicioDeTurnoEfeitos(m, p, e) is false) return false;

        if (m.EhDnd)
        {
            DndComecarTurno(p, e, m);
            if (e.Condicoes.Any(x => x.Tipo == "atordoado"))
            {
                var exp = TerminarTurno(e);
                Registrar(m, "turno", $"💫 {p.Nome} está atordoado e perde a vez." +
                    (exp.Count > 0 ? $"\n   💨 {string.Join(", ", exp)} passou." : ""), autor: p).Som = "vez";
                return false;
            }
            Registrar(m, "turno", InicioTurnoDnd(p, e) + Narrador.Condicoes(e), autor: p).Som = "vez";
            return true;
        }
        p.PaAtual = Math.Min(Regras.PaMax(p, m), p.PaAtual + Regras.PaRegen(p, m));
        e.MovimentoRestante = Regras.Movimento(p, m);
        if (e.Condicoes.Any(x => x.Tipo == "congelado")) e.MovimentoRestante = 0;
        else if (e.Condicoes.Any(x => x.Tipo == "lento")) e.MovimentoRestante /= 2;
        e.SkillsUsadas = 0;
        foreach (var k in e.Recargas.Keys.ToList())
            if (--e.Recargas[k] <= 0) e.Recargas.Remove(k);

        if (e.Condicoes.Any(x => x.Tipo == "atordoado"))
        {
            var expirados = TerminarTurno(e);
            Registrar(m, "turno", $"💫 {p.Nome} está atordoado e perde a vez." +
                (expirados.Count > 0 ? $"\n   💨 {string.Join(", ", expirados)} passou." : ""), autor: p).Som = "vez";
            return false;
        }

        Registrar(m, "turno", Narrador.InicioTurno(p.Nome, p.PaAtual, Regras.PaMax(p, m), e.MovimentoRestante) + Narrador.Condicoes(e), autor: p).Som = "vez";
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
            n.Npc = p.Npc; n.JogadorId = p.JogadorId; n.Cor = p.Cor;
            n.InvocadoPor = p.Id; n.InvocacaoTurnos = Math.Max(0, skill.DuracaoBuff);
            n.Xp = 0; n.Ouro = 0; n.Inventario = new();
            n.X = casa.X; n.Y = casa.Y;
            n.Dnd.Morto = false; n.Dnd.Sucessos = n.Dnd.Falhas = 0;
            n.VidaAtual = Regras.VidaMax(n, m); n.PaAtual = Regras.PaMax(n, m);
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

    /// <summary>Aplica o golpe no alvo: armadura fixa + chance de aparo.</summary>
    private Narrador.Impacto Golpear(Mesa m, Personagem alvo, Rolagem ataque, List<Rolagem> rolagens)
    {
        if (m.EhDnd) return Ferir(m, alvo, ataque.Total); // D&D: consumível acerta direto (sem armadura fixa nem aparo)
        int bruto = ataque.Total;
        if (ataque.Critico) bruto = (int)(bruto * Regras.MultiplicadorCritico);

        var imp = new Narrador.Impacto { Alvo = alvo.Nome, Armadura = Regras.Armadura(alvo, m) };
        int con = Regras.AtributoEfetivo(alvo, Atributo.Con, m);
        int chance = Regras.ChanceAparo(con);
        if (chance > 0 && dados.Um(100) <= chance)
        {
            bool perfeito = con >= 10;
            var r = dados.Rolar(1, 4, perfeito ? (int)(con * 0.4) : 0, rotulo: $"Aparo · {alvo.Nome}", skin: SkinDe(m, alvo));
            rolagens.Add(r);
            imp.AparoExtra = r.Total;
            imp.TipoAparo = perfeito ? "⛨ Aparo Perfeito!" : "◈ Aparo Parcial!";
            m.Combate?.Aparos.Add(alvo.Id);
        }

        imp.Dano = Math.Max(Regras.DanoMinimo, bruto - imp.Armadura - imp.AparoExtra);
        Contar(m, alvo, Math.Min(imp.Dano, alvo.VidaAtual), 0);
        alvo.VidaAtual = Math.Max(0, alvo.VidaAtual - imp.Dano);
        imp.VidaAtual = alvo.VidaAtual;
        imp.VidaMax = Regras.VidaMax(alvo, m);
        imp.Morreu = !alvo.Vivo;
        imp.Buffs = Narrador.Buffs(m.Combate!.Estados.GetValueOrDefault(alvo.Id));
        return imp;
    }

    private void DepoisDoDano(Mesa m, IEnumerable<(Personagem alvo, Narrador.Impacto imp)> resultados)
        => DepoisDoDano(m, resultados.Where(r => r.imp.Morreu).Select(r => r.alvo));

    private void DepoisDoDano(Mesa m, IEnumerable<Personagem> mortos)
    {
        foreach (var alvo in mortos.ToList())
        {
            if (m.EhDnd && !alvo.Npc && alvo.InvocadoPor == null)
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

    internal void VerificarVitoria(Mesa m)
    {
        var c = m.Combate!;
        var lutando = c.Ordem.Select(id => m.Personagem(id)).Where(p => p != null && p.InvocadoPor == null).Select(p => p!).ToList();
        bool tinhaNpc = lutando.Any(p => p.Npc), tinhaHeroi = lutando.Any(p => !p.Npc);
        if (!tinhaNpc || !tinhaHeroi) return;

        bool npcsVivos = lutando.Any(p => p.Npc && p.Vivo);
        bool heroisVivos = lutando.Any(p => !p.Npc && p.Vivo);
        if (npcsVivos && heroisVivos) return;

        c.Ativo = false;
        Registrar(m, "vitoria", Narrador.Vitoria(heroisVivos)).Som = heroisVivos ? "vitoria" : "derrota";
        GerarResumo(m, heroisVivos);
        LimparInvocacoes(m);
    }

    private (Personagem p, EstadoCombatente est) VezDe(Mesa m, int personagemId)
    {
        var c = m.Combate;
        if (c?.Ativo != true) throw new RegraException("Não há combate em andamento.");
        var p = m.Personagem(personagemId) ?? throw new RegraException("Personagem não encontrado.");
        if (c.AtualId != p.Id) throw new RegraException($"Não é a vez de {p.Nome}.");
        if (!p.Vivo) throw new RegraException($"{p.Nome} está caído.");
        if (!p.NoTabuleiro) throw new RegraException($"{p.Nome} não está no tabuleiro.");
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

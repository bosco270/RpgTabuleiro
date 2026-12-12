namespace RpgTabuleiro.Dominio;

/// <summary>
/// O jogador cria o próprio herói pelo convite: nome, visual, arquétipo e os atributos pela matriz padrão
/// (15, 14, 13, 12, 10, 8 na ordem que ele escolher). Nasce no nível 1, fora do tabuleiro; o mestre posiciona,
/// dá skills e ajusta o que quiser depois.
/// </summary>
public static class CriacaoHeroi
{
    public const int MaxPorJogador = 2;
    public const int MaxTruques = 2;
    public const int MaxHabilidades = 2;

    /// <summary>O que o jogador escolheu do que o mestre liberou. Nulo = o que o arquétipo sugere.</summary>
    public record Escolhas(int? ArmaId = null, int? ArmaduraId = null, int? EscudoId = null, List<int>? SkillIds = null);

    /// <summary>Truque: à vontade (sem espaço de magia e sem usos por descanso).</summary>
    public static bool Truque(Skill s) => s.NivelMagia == 0 && s.UsosPorDescanso == 0;

    /// <summary>Skills que o jogador pode pegar: liberadas pelo mestre, até o 1º círculo; quem não conjura não pega magia de espaço.</summary>
    public static bool PodePegar(Skill s, string conjurador) =>
        s.NaCriacao && !s.Proposta && s.Sistema == Sistemas.Dnd && s.NivelMagia <= 1 && (s.NivelMagia == 0 || conjurador is "completo");
    public static readonly int[] Matriz = { 15, 14, 13, 12, 10, 8 };
    public static readonly string[] Visuais = { "guerreiro", "mago", "arqueiro", "curandeiro", "ladino" };
    static readonly Atributo[] Seis = { Atributo.For, Atributo.Des, Atributo.Con, Atributo.Int, Atributo.Sab, Atributo.Car };

    /// <param name="proposta">Estilo que o próprio jogador montou: vai para o mestre aprovar; até lá o herói fica com o básico (d8, sem magia).</param>
    public static Personagem Criar(Mesa m, Jogador j, string nome, string? historia, string? visual, int? arquetipoId, List<Atributo>? ordem, Escolhas? esc = null,
        Arquetipo? proposta = null)
    {
        esc ??= new Escolhas();
        if (proposta != null) arquetipoId = null;
        if (!m.JogadoresCriam) throw new RegraException("O mestre não abriu a criação de personagens nesta mesa.");
        if (m.Personagens.Count(p => p.CriadoPor == j.Id) >= MaxPorJogador)
            throw new RegraException($"Cada jogador cria até {MaxPorJogador} personagens. Peça ao mestre se precisar de outro.");
        nome = (nome ?? "").Trim();
        if (nome.Length == 0) throw new RegraException("Dê um nome ao personagem.");
        if (nome.Length > 30) nome = nome[..30];
        if (m.Personagens.Any(p => string.Equals(p.Nome, nome, StringComparison.OrdinalIgnoreCase)))
            throw new RegraException($"Já existe um {nome} na mesa. Escolha outro nome.");

        var arq = arquetipoId is int aid ? m.Arquetipos.FirstOrDefault(a => a.Id == aid) ?? throw new RegraException("Arquétipo não encontrado.") : null;
        // a ordem dos atributos: a do jogador, senão a do arquétipo, senão a de sempre
        if (arq is { Proposta: true }) throw new RegraException("Esse estilo ainda não foi aprovado pelo mestre.");
        ordem ??= (arq ?? proposta)?.Prioridade.ToList();
        if (ordem == null || ordem.Count != 6 || ordem.Distinct().Count() != 6 || ordem.Any(a => !Seis.Contains(a)))
            ordem = Seis.ToList();

        var f = new FichaDnd();
        for (int i = 0; i < 6; i++) Definir(f, ordem[i], Matriz[i]);
        if (arq != null)
        {
            f.DadoVida = arq.DadoVida;
            f.Resistencias = arq.Resistencias.ToList();
            f.AtributoMagia = arq.AtributoMagia;
            f.Conjurador = arq.Conjurador == "manual" ? "nenhum" : arq.Conjurador;
            f.AtaquesExtras = arq.AtaquesExtras;
            f.Deslocamento = arq.Deslocamento;
        }
        else f.Conjurador = "nenhum";
        f.Espacos = RegrasDnd.EspacosPara(f.Conjurador, 1);
        f.Ca = 10 + RegrasDnd.Mod(f.Des);
        f.VidaMax = Math.Max(1, f.DadoVida + RegrasDnd.Mod(f.Con));

        var p = new Personagem
        {
            Id = m.NovoId(), Nome = nome, Historia = (historia ?? "").Trim() is var h && h.Length > 300 ? h[..300] : (historia ?? "").Trim(),
            Classe = Visuais.Contains(visual) ? visual! : "guerreiro", Npc = false, JogadorId = j.Id, CriadoPor = j.Id,
            Level = 1, Dnd = f,
        };
        if (arq != null)
        {
            bool existe(int? id) => id is int x && m.Equipamentos.Any(e => e.Id == x);
            if (existe(arq.ArmaId)) p.ArmaId = arq.ArmaId;
            if (existe(arq.ArmaduraId)) p.ArmaduraId = arq.ArmaduraId;
            if (existe(arq.SecundariaId)) p.SecundariaId = arq.SecundariaId;
        }
        // equipamento escolhido (só o que o mestre liberou na criação)
        Equipamento? Item(int? id, params TipoEquipamento[] tipos)
        {
            if (id is not int x) return null;
            var e = m.Equipamentos.FirstOrDefault(i => i.Id == x) ?? throw new RegraException("Item não encontrado.");
            if (!e.NaCriacao || !tipos.Contains(e.Tipo)) throw new RegraException($"{e.Nome} não está liberado para a criação.");
            return e;
        }
        if (Item(esc.ArmaId, TipoEquipamento.Arma) is { } arma) p.ArmaId = arma.Id;
        if (Item(esc.ArmaduraId, TipoEquipamento.Armadura) is { } armadura) p.ArmaduraId = armadura.Id;
        if (Item(esc.EscudoId, TipoEquipamento.Escudo) is { } escudo) p.SecundariaId = escudo.Id;
        if (p.SecundariaId is int sid && m.Equipamentos.FirstOrDefault(e => e.Id == sid)?.Tipo == TipoEquipamento.Escudo
            && m.Equipamento(p.ArmaId)?.Tem("duasMaos") == true)
            p.SecundariaId = null; // arma de duas mãos não deixa segurar escudo

        // skills iniciais: até 2 truques e 2 habilidades (1º círculo ou usos por descanso)
        var escolhidas = (esc.SkillIds ?? new()).Distinct().Select(id => m.Skills.FirstOrDefault(s => s.Id == id) ?? throw new RegraException("Skill não encontrada.")).ToList();
        foreach (var sk in escolhidas)
            if (!PodePegar(sk, f.Conjurador)) throw new RegraException(sk.NivelMagia >= 1 && sk.NaCriacao
                ? $"{sk.Nome} gasta espaço de magia: só conjurador pega na criação."
                : $"{sk.Nome} não está liberada para a criação.");
        if (escolhidas.Count(Truque) > MaxTruques) throw new RegraException($"Escolha até {MaxTruques} truques.");
        if (escolhidas.Count(s => !Truque(s)) > MaxHabilidades) throw new RegraException($"Escolha até {MaxHabilidades} habilidades.");
        p.SkillIds = escolhidas.Select(s => s.Id).ToList();

        p.VidaAtual = Regras.VidaMax(p, m);
        m.Personagens.Add(p);
        if (proposta != null)
        {
            proposta.Id = m.NovoId();
            proposta.Proposta = true; proposta.PropostaPor = j.Id; proposta.PropostaPara = p.Id;
            proposta.ArmaId = proposta.ArmaduraId = proposta.SecundariaId = null;
            m.Arquetipos.Add(proposta);
            MotorCombate.Registrar(m, "sistema", $"📝 {j.Nome} montou o estilo \"{proposta.Nome}\" para {p.Nome} e mandou para o mestre aprovar (Preparar → Arquétipos).");
        }
        MotorCombate.Registrar(m, "sistema", $"🎭 {j.Nome} criou {p.Nome}{(arq != null ? $" ({arq.Nome})" : "")}" +
            (escolhidas.Count > 0 ? $", com {string.Join(", ", escolhidas.Select(s => s.Nome))}" : "") + ". O mestre põe no tabuleiro.");
        return p;
    }

    static void Definir(FichaDnd f, Atributo a, int v)
    {
        switch (a)
        {
            case Atributo.For: f.For = v; break;
            case Atributo.Des: f.Des = v; break;
            case Atributo.Con: f.Con = v; break;
            case Atributo.Int: f.Int = v; break;
            case Atributo.Sab: f.Sab = v; break;
            case Atributo.Car: f.Car = v; break;
        }
    }

    /// <summary>O mestre aprovou o estilo do jogador: vira um arquétipo normal e o herói passa a usar.</summary>
    public static void AprovarEstilo(Mesa m, Arquetipo a)
    {
        if (!a.Proposta) throw new RegraException("Esse arquétipo não é uma proposta.");
        a.Proposta = false;
        var quem = m.Jogadores.FirstOrDefault(x => x.Id == a.PropostaPor)?.Nome ?? "o jogador";
        if (m.Personagem(a.PropostaPara ?? 0) is { } p)
        {
            var f = p.Dnd;
            f.DadoVida = a.DadoVida; f.Resistencias = a.Resistencias.ToList(); f.AtributoMagia = a.AtributoMagia;
            f.Conjurador = a.Conjurador == "manual" ? "nenhum" : a.Conjurador; f.AtaquesExtras = a.AtaquesExtras; f.Deslocamento = a.Deslocamento;
            f.Espacos = RegrasDnd.EspacosPara(f.Conjurador, p.Level);
            if (p.Level == 1) f.VidaMax = Math.Max(1, f.DadoVida + RegrasDnd.Mod(f.Con));
            bool cheio = p.VidaAtual >= Regras.VidaMax(p, m) || p.Level == 1;
            if (cheio) p.VidaAtual = Regras.VidaMax(p, m);
            MotorCombate.Registrar(m, "sistema", $"✅ O mestre aprovou o estilo \"{a.Nome}\" de {quem}. {p.Nome} agora tem d{f.DadoVida} de vida" +
                (f.Conjurador != "nenhum" ? $", magia ({f.Conjurador})" : "") + (f.AtaquesExtras > 0 ? ", ataque extra" : "") + ".", autor: p);
        }
        else MotorCombate.Registrar(m, "sistema", $"✅ O mestre aprovou o estilo \"{a.Nome}\" de {quem}.");
        a.PropostaPara = null;
    }
}

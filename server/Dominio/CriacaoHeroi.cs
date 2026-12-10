namespace RpgTabuleiro.Dominio;

/// <summary>
/// O jogador cria o próprio herói pelo convite: nome, visual, arquétipo e os atributos pela matriz padrão
/// (15, 14, 13, 12, 10, 8 na ordem que ele escolher). Nasce no nível 1, fora do tabuleiro; o mestre posiciona,
/// dá skills e ajusta o que quiser depois.
/// </summary>
public static class CriacaoHeroi
{
    public const int MaxPorJogador = 2;
    public static readonly int[] Matriz = { 15, 14, 13, 12, 10, 8 };
    public static readonly string[] Visuais = { "guerreiro", "mago", "arqueiro", "curandeiro", "ladino" };
    static readonly Atributo[] Seis = { Atributo.For, Atributo.Des, Atributo.Con, Atributo.Int, Atributo.Sab, Atributo.Car };

    public static Personagem Criar(Mesa m, Jogador j, string nome, string? historia, string? visual, int? arquetipoId, List<Atributo>? ordem)
    {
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
        ordem ??= arq?.Prioridade.ToList();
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
        p.VidaAtual = Regras.VidaMax(p, m);
        m.Personagens.Add(p);
        MotorCombate.Registrar(m, "sistema", $"🎭 {j.Nome} criou {p.Nome}{(arq != null ? $" ({arq.Nome})" : "")}. O mestre põe no tabuleiro e dá as skills.");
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
}

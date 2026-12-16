using RpgTabuleiro.Dominio;

/// <summary>
/// Ajudantes dos testes: Teste/Igual/Verdade (o mini-framework) e as mesas prontas para testar
/// (Duelo, Arena, DuploDnd...). Os arquivos em Testes/ usam tudo isso com "using static Ajuda".
/// </summary>
public static class Ajuda
{
    public static int ok = 0, falhas = 0;

    public static void Teste(string nome, Action corpo)
    {
        try { corpo(); ok++; Console.WriteLine($"  ✔ {nome}"); }
        catch (Exception ex) { falhas++; Console.WriteLine($"  ✘ {nome}\n      {ex.Message}"); }
    }

    public static void Igual<T>(T esperado, T obtido, string? msg = null)
    {
        if (!EqualityComparer<T>.Default.Equals(esperado, obtido))
            throw new Exception($"{msg} esperado {esperado}, veio {obtido}");
    }

    public static void Verdade(bool cond, string msg) { if (!cond) throw new Exception(msg); }

    public static Mapa MapaVazio(int l = 10, int a = 10) => new() { Largura = l, Altura = a };

    public static readonly HashSet<Pos> nada = new();

    // Herói (10) colado no Vilão (11, CA 1: só o 1 natural erra). A vez é do Herói.
    public static (Mesa m, MotorCombate motor) Duelo(int seed = 7)
    {
        var m = new Mesa { Mapa = MapaVazio(8, 3), Sistema = Sistemas.Dnd, ProximoId = 100 };
        m.Equipamentos.Add(new Equipamento { Id = 1, Nome = "Espada", Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 8, Alcance = 1 });
        m.Skills.Add(new Skill { Id = 2, Nome = "Fúria", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = Atributo.For, Quantidade = 3, DuracaoBuff = 2, Alcance = 0, Afeta = AlvoPermitido.Aliados, Teste = "nenhum" });
        m.Personagens.Add(new Personagem { Id = 10, Nome = "Herói", ArmaId = 1, X = 0, Y = 1, SkillIds = new() { 2 },
            Dnd = new FichaDnd { For = 16, Des = 14, VidaMax = 20, Ca = 14 } });
        m.Personagens.Add(new Personagem { Id = 11, Nome = "Vilão", Npc = true, X = 1, Y = 1, Dnd = new FichaDnd { Des = 1, VidaMax = 12, Ca = 1 } });
        foreach (var p in m.Personagens) p.VidaAtual = Regras.VidaMax(p, m);
        return (m, new MotorCombate(new Dados(new Random(seed))));
    }

    // Arruma a ordem dos turnos (a iniciativa é rolada) e dá a vez ao primeiro da lista.
    public static void Ordem(Mesa m, MotorCombate motor, params int[] ids)
    {
        var c = m.Combate!;
        c.Ordem = ids.ToList();
        c.Indice = 0;
        var e = c.Estado(ids[0]);
        e.AcaoUsada = e.BonusUsada = false;
        e.MovimentoRestante = Regras.Movimento(m.Personagem(ids[0])!, m);
    }

    // Ataque com vantagem (só dois 1 naturais erram) para o teste não depender da sorte.
    public static void Acertar(Mesa m, MotorCombate motor, int quem, Pos alvo)
    {
        m.Combate!.Estado(quem).ProximaRolagem = "vantagem";
        motor.Atacar(m, quem, alvo);
    }

    public static (Mesa m, MotorCombate motor) Arena(int seed = 5)
    {
        var m = new Mesa { Mapa = MapaVazio(8, 5), Sistema = Sistemas.Dnd, ProximoId = 100 };
        m.Equipamentos.Add(new Equipamento { Id = 1, Nome = "Espada", Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 8, Alcance = 1 });
        m.Personagens.Add(new Personagem { Id = 10, Nome = "Herói", ArmaId = 1, X = 0, Y = 2, Dnd = new FichaDnd { For = 16, Des = 14, VidaMax = 20, Ca = 14 } });
        m.Personagens.Add(new Personagem { Id = 11, Nome = "Vilão", Npc = true, X = 5, Y = 2, Dnd = new FichaDnd { VidaMax = 15, Ca = 1 } });
        m.Personagens.Add(new Personagem { Id = 12, Nome = "Vilão 2", Npc = true, X = 7, Y = 4, Dnd = new FichaDnd { VidaMax = 15, Ca = 1 } });
        foreach (var p in m.Personagens) p.VidaAtual = Regras.VidaMax(p, m);
        var motor = new MotorCombate(new Dados(new Random(seed)));
        motor.Iniciar(m); Ordem(m, motor, 10, 11, 12);
        return (m, motor);
    }

    public static Skill Chamar(int quantos, int turnos) => new()
    {
        Id = 60, Nome = "Chamar", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Invocacao, Formato = FormatoArea.Alvo, Alcance = 2,
        Quantidade = quantos, DuracaoBuff = turnos, ModeloId = 50, Teste = "nenhum"
    };

    public static Skill SkillTeste(int id, CategoriaSkill cat, int alcance = 6) => new() { Id = id, Nome = $"Teste {id}", Sistema = Sistemas.Dnd, Categoria = cat,
        Atributo = Atributo.Int, Formato = FormatoArea.Alvo, Alcance = alcance, Quantidade = 2, Faces = 1, Teste = "nenhum", Afeta = cat == CategoriaSkill.Dano ? AlvoPermitido.Inimigos : AlvoPermitido.Aliados };

    public static (Mesa m, Dados d) MesaDoBau(int seed = 4)
    {
        var m = new Mesa { Mapa = MapaVazio(6, 4), Sistema = Sistemas.Dnd, ProximoId = 100 };
        m.Jogadores.Add(new Jogador { Id = 1, Nome = "Ana" });
        m.Jogadores.Add(new Jogador { Id = 2, Nome = "Beto" });
        m.Personagens.Add(new Personagem { Id = 10, Nome = "Lira", JogadorId = 1, Dnd = new FichaDnd { Sab = 30, VidaMax = 10 } });
        m.Personagens.Add(new Personagem { Id = 11, Nome = "Bram", JogadorId = 2, Dnd = new FichaDnd { Sab = 1, VidaMax = 10 } });
        m.Personagens.Add(new Personagem { Id = 12, Nome = "Goblin", Npc = true, Dnd = new FichaDnd { VidaMax = 5 } });
        m.Bau.Add(new EventoBau { Id = 50, Titulo = "O taverneiro mente", Texto = "Terra fresca nas botas." });
        return (m, new Dados(new Random(seed)));
    }

    public static (Mesa m, MotorCombate motor) DuploDnd(int seed = 3)
    {
        var m = new Mesa { Mapa = MapaVazio(10, 5), Sistema = Sistemas.Dnd, ProximoId = 100 };
        m.Equipamentos.Add(new Equipamento { Id = 1, Nome = "Espada", Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 8, Alcance = 1 });
        m.Equipamentos.Add(new Equipamento { Id = 2, Nome = "Arco", Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 6, Alcance = 8, Atributo = Atributo.Des });
        m.Skills.Add(new Skill { Id = 5, Nome = "Bola", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Formato = FormatoArea.Raio, TamanhoArea = 1,
            Alcance = 6, Quantidade = 8, Faces = 6, NivelMagia = 3, Teste = "resistencia", Resistencia = Atributo.Des, Som = "fogo" });
        m.Skills.Add(new Skill { Id = 6, Nome = "Cura", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Cura, Alcance = 1, Quantidade = 1, Faces = 8,
            Afeta = AlvoPermitido.Aliados, NivelMagia = 1, Teste = "nenhum" });
        m.Personagens.Add(new Personagem { Id = 10, Nome = "Guerreira", ArmaId = 1, X = 0, Y = 2,
            Dnd = new FichaDnd { For = 16, Des = 18, VidaMax = 20, Ca = 16, Int = 14, Espacos = new() { 2, 0, 1, 0, 0, 0, 0, 0, 0 } }, SkillIds = new() { 5, 6 } });
        m.Personagens.Add(new Personagem { Id = 11, Nome = "Orc", Npc = true, ArmaId = 1, X = 1, Y = 2, Dnd = new FichaDnd { For = 16, Des = 6, VidaMax = 15, Ca = 13 } });
        foreach (var p in m.Personagens) p.VidaAtual = Regras.VidaMax(p, m);
        return (m, new MotorCombate(new Dados(new Random(seed))));
    }

    public static (Mesa m, MotorCombate motor) Maestro(string maestria, int caOrc, int seed = 3)
    {
        var (m, motor) = DuploDnd(seed);
        m.Equipamento(1)!.Maestria = maestria;
        var orc = m.Personagem(11)!; orc.Dnd.Ca = caOrc; orc.Dnd.Con = 1;
        motor.Iniciar(m);
        m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
        var e = m.Combate.Estado(10); e.AcaoUsada = e.BonusUsada = e.Atacou = false; e.AtaquesFeitos = 0; e.ProximaRolagem = "";
        m.Combate.Estado(11).ProximaRolagem = "";
        return (m, motor);
    }

    // tenta várias sementes de dado até cair no caso que interessa (acerto sem crítico, ou erro sem 20)
    public static bool AlgumaSemente(Func<int, bool> caso) { for (int sd = 1; sd <= 30; sd++) if (caso(sd)) return true; return false; }

    public static string UltimoAtaque(Mesa m) => m.Log.Last(l => l.Texto.Contains("atacou")).Texto;

    public static bool Acertou(Mesa m) => !UltimoAtaque(m).Contains("Errou");

    public static void Recusa(Action a, string trecho)
    {
        try { a(); }
        catch (RegraException ex) { Verdade(ex.Message.Contains(trecho), $"mensagem inesperada: {ex.Message}"); return; }
        throw new Exception($"devia recusar ({trecho})");
    }
}

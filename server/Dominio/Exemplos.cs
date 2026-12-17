namespace RpgTabuleiro.Dominio;

/// <summary>
/// Conteúdo de exemplo para uma mesa nova já nascer jogável.
/// O mestre pode apagar tudo e criar o seu.
/// </summary>
public static class Exemplos
{
    public static void Preencher(Mesa m)
    {
        m.Mapa = new Mapa
        {
            Largura = 16, Altura = 11, ImagemFundo = "preset:campo",
            Obstaculos = new()
            {
                new(7, 2), new(7, 3), new(8, 3, "arvore"), new(6, 7, "muro"), new(7, 7, "muro"), new(10, 5), new(4, 4, "arvore"),
                new(11, 8, "barril"), new(3, 8, "arbusto"), new(4, 8, "arbusto"),
                new(12, 2, "cerca"), new(13, 2, "cerca"), new(14, 2, "cerca"),
                new(1, 1, "agua"), new(2, 1, "agua"), new(1, 2, "agua"), new(9, 9, "buraco"),
            }
        };

        // ------------------------------------------------ equipamentos
        var espada = Eq(m, "Espada Longa", TipoEquipamento.Arma, "Aço simples, fio honesto.", q: 2, f: 4, alc: 1, at: Atributo.For);
        var machado = Eq(m, "Machado de Guerra", TipoEquipamento.Arma, "Pesado e imprevisível.", q: 1, f: 10, alc: 1, at: Atributo.For);
        var arco = Eq(m, "Arco Curto", TipoEquipamento.Arma, "Leve, de teixo.", q: 2, f: 3, alc: 6, at: Atributo.Des);
        var cajado = Eq(m, "Cajado de Freixo", TipoEquipamento.Arma, "Canaliza a vontade de quem segura.", q: 1, f: 4, alc: 1, at: Atributo.Int);
        var adaga = Eq(m, "Adaga Curva", TipoEquipamento.Arma, "Rápida e traiçoeira.", q: 2, f: 3, alc: 1, at: Atributo.Des);
        var maca = Eq(m, "Maça Benta", TipoEquipamento.Arma, "Abençoada no templo do sol.", q: 2, f: 3, alc: 1, at: Atributo.For);
        var funda = Eq(m, "Funda", TipoEquipamento.Arma, "Pedrinhas, muitas pedrinhas.", q: 1, f: 4, alc: 5, at: Atributo.Des);

        var couro = Eq(m, "Gibão de Couro", TipoEquipamento.Armadura, "Melhor que nada.", arm: 1);
        var malha = Eq(m, "Cota de Malha", TipoEquipamento.Armadura, "Protege, mas pesa.", arm: 2);
        var placas = Eq(m, "Placas Antigas", TipoEquipamento.Armadura, "Enferrujadas, mas inteiras. -1 DES.", arm: 4, bDes: -1);

        var urso = Eq(m, "Amuleto do Urso", TipoEquipamento.Amuleto, "Um dente de urso amarrado em couro.", bCon: 2);
        var corvo = Eq(m, "Olho de Corvo", TipoEquipamento.Amuleto, "Ele ainda pisca, às vezes.", bDes: 1, bInt: 1);

        // ------------------------------------------------ criatura invocável (fica no bestiário)
        var mordida = Eq(m, "Mordida", TipoEquipamento.Arma, "Dentes que não soltam.", q: 1, f: 6, alc: 1, at: Atributo.Des);
        var lobo = new Personagem
        {
            Id = m.NovoId(), Nome = "Lobo", Classe = "fera", Cor = "#7f1d1d", Npc = true,
            ArmaId = mordida.Id,
            Historia = "Cinzento, magro e leal a quem o chama."
        };
        m.Modelos.Add(lobo);

        // ------------------------------------------------ heróis (sem dono: os jogadores escolhem)
        Pj(m, "Bram", "guerreiro", "#c0392b", espada, malha, urso, x: 1, y: 4,
            "Ferreiro de aldeia que trocou o martelo pela espada.");
        Pj(m, "Lyra", "mago", "#2e86de", cajado, couro, corvo, x: 1, y: 6,
            "Expulsa da academia por perguntar demais.");
        Pj(m, "Kael", "arqueiro", "#27ae60", arco, couro, null, x: 0, y: 3,
            "Caçador das colinas. Fala pouco, erra menos.");
        Pj(m, "Irmã Sol", "curandeiro", "#f1c40f", maca, malha, null, x: 0, y: 7,
            "Peregrina do templo do sol.");

        // ------------------------------------------------ inimigos (o mestre controla)
        Npc(m, "Goblin Batedor", "goblin", adaga, couro, 12, 3);
        Npc(m, "Goblin Fundeiro", "goblin", funda, null, 14, 6);
        Npc(m, "Xamã Goblin", "xama", cajado, null, 14, 4);
        Npc(m, "Orc Brutamontes", "orc", machado, placas, 12, 6);


        // ------------------------------------------------ consumíveis e mochilas
        var pocao = Cons(m, "Poção de Cura", "Gosto de morango e ferrugem.", "Cura", 2, 6);
        var bomba = Cons(m, "Bomba de Fogo", "Não chacoalhe.", "Dano", 2, 4, alcance: 4, raio: 1, sup: "fogo", cond: "queimando");
        var oleo = Cons(m, "Frasco de Óleo", "Escorregadio. E muito inflamável.", "Dano", 1, 2, alcance: 4, raio: 1, sup: "oleo");
        var antidoto = Cons(m, "Antídoto", "Tira veneno, fogo e o resto.", "Remedio", 1, 2);
        var elixir = Cons(m, "Elixir do Touro", "+2 de FOR por 3 turnos.", "Buff", 1, 2, atr: Atributo.For, valor: 2, dur: 3);
        foreach (var h in m.Personagens.Where(p => !p.Npc))
        {
            h.Ouro = 15;
            h.Inventario.Add(new ItemInventario { Id = m.NovoId(), Tipo = "consumivel", RefId = pocao.Id, Quantidade = 2 });
        }
        Dar(m, "Kael", oleo, 2); Dar(m, "Lyra", bomba, 1); Dar(m, "Irmã Sol", antidoto, 2); Dar(m, "Bram", elixir, 1);
        m.Personagens.First(p => p.Nome == "Bram").Inventario.Add(new ItemInventario { Id = m.NovoId(), Tipo = "equipamento", RefId = machado.Id });

        // saque: o que está na mochila dos inimigos cai quando eles são derrubados
        void Saque(string quem, int ouro, Consumivel? c = null, int qtd = 1)
        {
            var p = m.Personagens.First(x => x.Nome == quem);
            p.Ouro = ouro;
            if (c != null) p.Inventario.Add(new ItemInventario { Id = m.NovoId(), Tipo = "consumivel", RefId = c.Id, Quantidade = qtd });
        }
        Saque("Goblin Batedor", 4, pocao); Saque("Goblin Fundeiro", 3);
        Saque("Xamã Goblin", 6, antidoto); Saque("Orc Brutamontes", 12, oleo, 2);

        // ------------------------------------------------ bestiário
        foreach (var nome in new[] { "Goblin Batedor", "Orc Brutamontes" })
        {
            var orig = m.Personagens.First(p => p.Nome == nome);
            var mod = System.Text.Json.JsonSerializer.Deserialize<Personagem>(System.Text.Json.JsonSerializer.Serialize(orig))!;
            mod.Id = m.NovoId(); mod.X = mod.Y = null;
            mod.Nome = nome.Split(' ')[0];
            m.Modelos.Add(mod);
        }

        // ------------------------------------------------ história de exemplo
        m.Diario.Add(new PaginaDiario
        {
            Id = m.NovoId(), Titulo = "Sessão 1: A estrada de Valdren",
            Texto = "O grupo se conheceu na Taverna do Javali Torto e aceitou escoltar uma carroça até Valdren. " +
                    "No meio da floresta, tambores de goblin começaram a tocar..."
        });
        m.Wiki.Add(new Verbete { Id = m.NovoId(), Tipo = "lugar", Nome = "Valdren", Texto = "Vila mineira no pé das montanhas. Tem a melhor cerveja escura da região." });
        m.Wiki.Add(new Verbete
        {
            Id = m.NovoId(), Tipo = "faccao", Nome = "Goblins da Colina Rubra", Texto = "Bando de goblins que ataca carroças na estrada.",
            Segredo = "Estão sendo pagos por alguém de dentro de Valdren."
        });
        var grupo = new Marcador { Id = m.NovoId(), Tipo = "carruagem", Nome = "A carroça", X = 0.18, Y = 0.7 };
        grupo.Rastro.Add(new PosMapa(grupo.X, grupo.Y));
        m.Jornada.Marcadores.Add(grupo);
    }

    /// <summary>
    /// Deixa a mesa de exemplo pronta para o D&D: fichas D&D para os personagens e o bestiário (números
    /// nossos, nada copiado), mapa no tamanho bom para 6 casas de movimento e nenhuma skill (a mesa cria as suas).
    /// </summary>
    /// <summary>Os quatro arquétipos que vêm prontos (nossos, nada copiado). O mestre duplica, muda ou apaga.</summary>
    public static List<Arquetipo> ArquetiposPadrao(Mesa m)
    {
        Atributo[] O(params Atributo[] a) => a;
        int? Eq(string nome) => m.Equipamentos.FirstOrDefault(e => e.Nome == nome)?.Id;
        return new()
        {
            new Arquetipo { Id = m.NovoId(), Nome = "Combatente", DadoVida = 10, Conjurador = "nenhum", AtaquesExtras = 2,
                Resistencias = new() { Atributo.For, Atributo.Con }, Prioridade = O(Atributo.For, Atributo.Con, Atributo.Des, Atributo.Sab, Atributo.Car, Atributo.Int).ToList(),
                AtributoMagia = Atributo.Sab, ArmaId = Eq("Espada Longa"), ArmaduraId = Eq("Cota de Malha"),
                Descricao = "Linha de frente: aguenta pancada e bate forte. Ganha ataque extra no nível 5 (e no 11). Golpes especiais com usos por descanso combinam com ele." },
            new Arquetipo { Id = m.NovoId(), Nome = "Conjurador", DadoVida = 6, Conjurador = "completo",
                Resistencias = new() { Atributo.Int, Atributo.Sab }, Prioridade = O(Atributo.Int, Atributo.Con, Atributo.Des, Atributo.Sab, Atributo.Car, Atributo.For).ToList(),
                AtributoMagia = Atributo.Int, ArmaId = Eq("Cajado de Freixo"),
                Descricao = "Frágil, mas é quem muda a luta: espaços de magia desde o nível 1, áreas e controle. Fica atrás da linha de frente." },
            new Arquetipo { Id = m.NovoId(), Nome = "Especialista", DadoVida = 8, Conjurador = "nenhum",
                Resistencias = new() { Atributo.Des, Atributo.Int }, Prioridade = O(Atributo.Des, Atributo.Con, Atributo.Sab, Atributo.Int, Atributo.Car, Atributo.For).ToList(),
                AtributoMagia = Atributo.Int, ArmaId = Eq("Arco Curto"), ArmaduraId = Eq("Gibão de Couro"),
                Descricao = "Ágil e preciso: arco ou adaga, anda muito e escolhe bem o alvo. Truques e golpes com usos por descanso dão a identidade dele." },
            new Arquetipo { Id = m.NovoId(), Nome = "Híbrido", DadoVida = 10, Conjurador = "meio", AtaquesExtras = 1,
                Resistencias = new() { Atributo.Sab, Atributo.Car }, Prioridade = O(Atributo.For, Atributo.Car, Atributo.Con, Atributo.Sab, Atributo.Des, Atributo.Int).ToList(),
                AtributoMagia = Atributo.Car, ArmaId = Eq("Espada Longa"), ArmaduraId = Eq("Cota de Malha"),
                Descricao = "Arma numa mão e magia na outra: meio conjurador (espaços a partir do nível 2) e ataque extra no nível 5." },
        };
    }

    public static void ParaDnd(Mesa m)
    {
        m.Sistema = Sistemas.Dnd;

        // mapa 24×16: o lado dos inimigos vai 5 casas para a direita e tudo desce 2; ganha mais cobertura no meio
        m.Mapa.Largura = RegrasDnd.MapaLarguraBoa; m.Mapa.Altura = RegrasDnd.MapaAlturaBoa;
        Pos Mover(int x, int y) => new(x >= 9 ? x + 5 : x, y + 2);
        m.Mapa.Obstaculos = m.Mapa.Obstaculos.Select(o => { var p = Mover(o.X, o.Y); return new ObjetoMapa(p.X, p.Y, o.Tipo); }).ToList();
        foreach (var (x, y, t) in new[] { (11, 4, "arvore"), (12, 12, "arvore"), (9, 13, "arbusto"), (10, 13, "arbusto"), (13, 8, "pedra"), (20, 14, "arvore"), (5, 14, "pedra") })
            if (!m.Mapa.Obstaculos.Any(o => o.X == x && o.Y == y)) m.Mapa.Obstaculos.Add(new ObjetoMapa(x, y, t));
        foreach (var p in m.Personagens.Where(p => p.NoTabuleiro)) { var n = Mover(p.X!.Value, p.Y!.Value); p.X = n.X; p.Y = n.Y; }

        // fichas (FOR, DES, CON, INT, SAB, CAR, vida, CA sem armadura, resistências, atributo de magia, espaços, dado de vida)
        void F(Personagem p, int fo, int de, int co, int @in, int sa, int ca, int vida, int caBase, Atributo[] res, Atributo magia, int espacos1, int dado)
        {
            p.Dnd = new FichaDnd
            {
                For = fo, Des = de, Con = co, Int = @in, Sab = sa, Car = ca, VidaMax = vida,
                Ca = caBase, Resistencias = res.ToList(), AtributoMagia = magia, DadoVida = dado,
                Espacos = new() { espacos1, 0, 0, 0, 0, 0, 0, 0, 0 }
            };
        }
        var todos = m.Personagens.Concat(m.Modelos).ToList();
        foreach (var p in todos)
        {
            switch (p.Nome)
            {
                // a armadura equipada soma na CA (malha +2, couro +1, placas +4)
                case "Bram": F(p, 16, 12, 15, 8, 10, 13, 12, 14, new[] { Atributo.For, Atributo.Con }, Atributo.Car, 0, 10); break;
                case "Lyra": F(p, 8, 14, 13, 16, 12, 10, 7, 12, new[] { Atributo.Int, Atributo.Sab }, Atributo.Int, 2, 6); break;
                case "Kael": F(p, 10, 16, 14, 10, 13, 8, 12, 13, new[] { Atributo.For, Atributo.Des }, Atributo.Sab, 0, 10); break;
                case "Irmã Sol": F(p, 13, 10, 14, 8, 16, 12, 10, 13, new[] { Atributo.Sab, Atributo.Car }, Atributo.Sab, 2, 8); break;
                case "Goblin Batedor" or "Goblin": F(p, 8, 14, 10, 10, 8, 8, 7, 12, Array.Empty<Atributo>(), Atributo.Sab, 0, 6); break;
                case "Goblin Fundeiro": F(p, 8, 14, 10, 10, 8, 8, 7, 12, Array.Empty<Atributo>(), Atributo.Sab, 0, 6); break;
                case "Xamã Goblin": F(p, 8, 12, 12, 10, 14, 10, 11, 11, Array.Empty<Atributo>(), Atributo.Sab, 2, 6); break;
                case "Orc Brutamontes" or "Orc": F(p, 16, 12, 16, 7, 11, 10, 15, 9, new[] { Atributo.For }, Atributo.Sab, 0, 8); break;
                case "Lobo": F(p, 12, 15, 12, 3, 12, 6, 11, 13, Array.Empty<Atributo>(), Atributo.Sab, 0, 8); break;
            }
        }
        // progressão dos heróis de exemplo: quem conjura ganha espaços pela tabela; quem luta com arma, ataque extra
        foreach (var p in m.Personagens)
            switch (p.Nome)
            {
                case "Bram": p.Dnd.Conjurador = "nenhum"; p.Dnd.AtaquesExtras = 2; break;
                case "Kael": p.Dnd.Conjurador = "nenhum"; p.Dnd.AtaquesExtras = 1; break;
                case "Lyra": p.Dnd.Conjurador = "completo"; break;
                case "Irmã Sol": p.Dnd.Conjurador = "completo"; break;
            }
        foreach (var p in todos) p.VidaAtual = Regras.VidaMax(p, m);

        // armas e armaduras no jeito do D&D (dado da arma, propriedades, tipo de armadura)
        void Arma(string nome, int q, int f, int alc, Atributo at, params string[] props)
        {
            if (m.Equipamentos.FirstOrDefault(e => e.Nome == nome) is not { } e) return;
            e.Quantidade = q; e.Faces = f; e.Alcance = alc; e.Atributo = at; e.Propriedades = props.ToList();
        }
        Arma("Espada Longa", 1, 8, 1, Atributo.For);
        Arma("Machado de Guerra", 1, 12, 1, Atributo.For, "pesada", "duasMaos");
        Arma("Arco Curto", 1, 6, 8, Atributo.Des, "duasMaos");
        Arma("Cajado de Freixo", 1, 6, 1, Atributo.For);
        Arma("Adaga Curva", 1, 4, 1, Atributo.Des, "acuidade", "leve");
        Arma("Maça Benta", 1, 6, 1, Atributo.For);
        Arma("Funda", 1, 4, 5, Atributo.Des);
        Arma("Mordida", 1, 6, 1, Atributo.Des, "acuidade");
        void Armadura(string nome, string tipo, int ca)
        {
            if (m.Equipamentos.FirstOrDefault(e => e.Nome == nome) is { } e) { e.TipoArmadura = tipo; e.CaBase = ca; }
        }
        Armadura("Gibão de Couro", "leve", 11);
        Armadura("Cota de Malha", "pesada", 16);
        Armadura("Placas Antigas", "media", 12);
        foreach (var e in m.Equipamentos.Where(e => e.Tipo == TipoEquipamento.Amuleto)) { e.Raridade = "incomum"; e.Sintonizacao = true; }
        var escudo = new Equipamento { Id = m.NovoId(), Nome = "Escudo de Carvalho", Tipo = TipoEquipamento.Escudo, Armadura = 2, Descricao = "Pesado, mas segura uma machadada." };
        m.Equipamentos.Add(escudo);
        foreach (var p in todos)
        {
            if (p.Nome == "Irmã Sol") p.SecundariaId = escudo.Id;
            if (p.AmuletoId is int am) { p.MagicosIds.Add(am); p.AmuletoId = null; } // no D&D o amuleto vira item mágico sintonizado
        }

        // consumíveis no jeito do D&D (bônus fixo, CD de resistência)
        foreach (var c in m.Consumiveis)
            switch (c.Nome)
            {
                case "Poção de Cura": c.Quantidade = 2; c.Faces = 4; c.BonusFixo = 2; break;
                case "Bomba de Fogo": c.Quantidade = 2; c.Faces = 6; c.Cd = 12; c.Resistencia = Atributo.Des; c.Alcance = 6; break;
                case "Frasco de Óleo": c.Quantidade = 1; c.Faces = 4; c.Cd = 10; c.Resistencia = Atributo.Des; c.Alcance = 6; break;
            }

        if (m.Arquetipos.Count == 0) m.Arquetipos.AddRange(ArquetiposPadrao(m));
        ConteudoDnd(m);
        LiberarNaCriacao(m);
        MaestriasPadrao(m);
    }

    // =====================================================================
    //  Conteúdo de exemplo do D&D: magias e golpes clássicos (mecânica inspirada no SRD 5.1, CC-BY 4.0;
    //  os textos são nossos), monstros com golpes próprios e mais três criaturas no bestiário.
    // =====================================================================

    /// <summary>As skills de exemplo do D&D (heróis e monstros). Só cria; quem dá a quem é o ConteudoDnd.</summary>
    /// <summary>Ajuste 9: Grito de Guerra +1d4 de dano, Fúria Orc +2 de dano, Velocidade +2 na CA.</summary>
    public static void RevisarBuffs(Mesa m)
    {
        Skill? Ach(string nome) => m.Skills.FirstOrDefault(x => x.Nome == nome && x.Sistema == Sistemas.Dnd && !x.Proposta
            && x.Categoria == CategoriaSkill.Buff && x.BuffEm == "" && x.Quantidade == 2);
        if (Ach("Grito de Guerra") is { Atributo: Atributo.For } g)
        { g.BuffEm = "dano"; g.Quantidade = 1; g.Faces = 4; g.Historia = "Um berro que levanta o moral de quem está perto (+1d4 de dano nos golpes)."; }
        if (Ach("Fúria Orc") is { Atributo: Atributo.For } f)
        { f.BuffEm = "dano"; f.Faces = 1; f.Historia = "Os olhos ficam vermelhos e cada golpe pesa mais (+2 de dano nos golpes)."; }
        if (Ach("Velocidade") is { Atributo: Atributo.Des } v)
        { v.BuffEm = "ca"; v.Historia = "O aliado se move rápido como o vento (anda o dobro e +2 na CA)."; }
    }

    /// <summary>
    /// Ajuste 10: debuff com teste de resistência, como no 5e. As de exemplo que pegam inimigo passam a pedir o teste
    /// e ganham 1 turno (no 5e duram 1 minuto, aqui 2 a 3 turnos). Só mexe se ainda estiverem como vieram.
    /// </summary>
    public static void RevisarDebuffs(Mesa m)
    {
        foreach (var (nome, cond, durAntes, res) in new[] {
            ("Perdição", "amaldicoado", 2, Atributo.Car), ("Causar Medo", "amedrontado", 2, Atributo.Sab), ("Cegueira", "cego", 2, Atributo.Con),
            ("Desafio", "provocado", 2, Atributo.Sab), ("Uivo Aterrorizante", "amedrontado", 1, Atributo.Sab) })
        {
            if (m.Skills.FirstOrDefault(x => x.Nome == nome && x.Sistema == Sistemas.Dnd && !x.Proposta && x.Categoria == CategoriaSkill.Buff) is not { } s) continue;
            if (s.Teste == "resistencia" || s.Condicao != cond || s.DuracaoBuff != durAntes || s.Afeta != AlvoPermitido.Inimigos) continue;
            s.Teste = "resistencia"; s.Resistencia = res; s.DuracaoBuff = durAntes + 1;
        }
    }

    /// <summary>As de exemplo que no SRD exigem concentração (as de monstro ficam de fora, como no 5e).</summary>
    public static readonly HashSet<string> ConcentracaoSrd = new() { "Bênção", "Perdição", "Causar Medo", "Invisibilidade", "Silêncio", "Velocidade" };

    public static List<Skill> SkillsDndExemplo(Mesa m)
    {
        Skill S(string nome, string historia, CategoriaSkill cat, FormatoArea formato, int alc, int area, int q, int f,
            Atributo at = Atributo.Int, string teste = "ataque", Atributo res = Atributo.Des, bool metade = true, int nivel = 0,
            string uso = "acao", int usos = 0, string volta = "curto", AlvoPermitido afeta = AlvoPermitido.Inimigos,
            string cond = "", string sup = "", string som = "", bool soma = false, int dur = 2, string em = "") => new()
        {
            Id = m.NovoId(), Nome = nome, Historia = historia, Sistema = Sistemas.Dnd, Categoria = cat, Formato = formato,
            Alcance = alc, TamanhoArea = area, Quantidade = q, Faces = f, Atributo = at, Teste = teste, Resistencia = res,
            MetadeSePassar = metade, NivelMagia = usos > 0 ? 0 : nivel, Uso = uso, UsosPorDescanso = usos, VoltaNoDescanso = volta,
            Afeta = afeta, Condicao = cond, Superficie = sup, Som = som, SomaModificador = soma, DuracaoBuff = dur,
            Concentracao = ConcentracaoSrd.Contains(nome), BuffEm = em,
        };
        const CategoriaSkill D = CategoriaSkill.Dano, C = CategoriaSkill.Cura, B = CategoriaSkill.Buff, T = CategoriaSkill.Teleporte;
        const FormatoArea A = FormatoArea.Alvo, R = FormatoArea.Raio, L = FormatoArea.Linha, Co = FormatoArea.Cone;
        // alcances na escala do tabuleiro (o D&D original vai até 24+ casas, que cobre o mapa todo; o mapa mínimo tem 18×12):
        // truques 4 a 6 · magias de 1º e 2º círculo 6 a 8 · 3º círculo ou mais 8 a 10 · arco curto 8
        // o mago precisa se posicionar (e se expor) para atirar, e o guerreiro consegue chegar nele
        var lista = new List<Skill>
        {
            // ---------- conjuradores
            S("Raio de Fogo", "Um dardo de chamas atirado com a ponta dos dedos.", D, A, 6, 0, 1, 10, som: "fogo"),
            Com(S("Raio de Gelo", "Um feixe azul-claro que gela os ossos e prende os pés.", D, A, 5, 0, 1, 8, cond: "lento", som: "gelo"), s => s.VisualForma = "feixe"),
            // três dardos no mesmo alvo, cada um com o seu dado (3d4 que nunca erram)
            Com(S("Mísseis Mágicos", "Três dardos de luz que sempre encontram o alvo.", D, A, 8, 0, 1, 4, teste: "nenhum", nivel: 1, som: "luz"),
                s => { s.Projeteis = 3; s.VisualCor = "#b48cff"; }),
            Com(S("Onda Trovejante", "Um estrondo à sua frente que empurra e machuca quem estiver perto.", D, Co, 3, 3, 2, 8,
                teste: "resistencia", res: Atributo.Con, nivel: 1, afeta: AlvoPermitido.Todos, som: "impacto"), s => { s.Empurrar = 2; s.VisualForma = "onda"; }),
            Com(S("Chicote de Espinhos", "Um cipó cheio de espinhos que agarra e puxa o inimigo para perto.", D, A, 6, 0, 1, 6, at: Atributo.Sab, som: "corte"),
                s => { s.Empurrar = -2; s.VisualCor = "#5e9e3a"; s.VisualForma = "raio"; }),
            Com(S("Raio Ardente", "Três raios de fogo, um atrás do outro. Cada um precisa acertar.", D, A, 8, 0, 2, 6, nivel: 2, som: "fogo"),
                s => { s.Projeteis = 3; s.VisualForma = "feixe"; }),
            Com(S("Toque Vampírico", "A mão fica escura e fria: o que ela tira do inimigo volta para você.", D, A, 1, 0, 3, 6, nivel: 3, som: "sombra"),
                s => s.RouboVida = 50),
            // controle e proteção (sem dado: só a condição, por alguns turnos)
            S("Bênção", "Uma prece curta: até três aliados lutam com mais sorte (+1d4 nos ataques e resistências).", B, R, 6, 1, 0, 1,
                at: Atributo.Sab, nivel: 1, afeta: AlvoPermitido.Aliados, cond: "abencoado", som: "luz", dur: 3),
            S("Perdição", "Uma palavra amarga: os inimigos ali perdem a mão (−1d4 nos ataques e resistências).", B, R, 6, 1, 0, 1,
                at: Atributo.Car, teste: "resistencia", res: Atributo.Car, nivel: 1, afeta: AlvoPermitido.Inimigos, cond: "amaldicoado", som: "sombra", dur: 3),
            S("Causar Medo", "Um vulto de pavor aparece para o alvo: ele mal consegue atacar.", B, A, 6, 0, 0, 1,
                at: Atributo.Car, teste: "resistencia", res: Atributo.Sab, nivel: 1, afeta: AlvoPermitido.Inimigos, cond: "amedrontado", som: "sombra", dur: 3),
            S("Invisibilidade", "Quem você toca some da vista até atacar.", B, A, 1, 0, 0, 1,
                nivel: 2, afeta: AlvoPermitido.Aliados, cond: "invisivel", som: "sombra", dur: 3),
            S("Cegueira", "Uma névoa escura cobre os olhos do alvo.", B, A, 6, 0, 0, 1,
                teste: "resistencia", res: Atributo.Con, nivel: 2, afeta: AlvoPermitido.Inimigos, cond: "cego", som: "sombra", dur: 3),
            S("Silêncio", "Uma bolha onde nenhum som existe: lá dentro ninguém conjura (de nenhum lado).", B, R, 8, 2, 0, 1,
                at: Atributo.Sab, nivel: 2, afeta: AlvoPermitido.Todos, cond: "silenciado", som: "sombra", dur: 2),
            S("Velocidade", "O aliado se move rápido como o vento (anda o dobro e +2 na CA).", B, A, 6, 0, 2, 1,
                at: Atributo.Des, nivel: 3, afeta: AlvoPermitido.Aliados, cond: "acelerado", som: "raio", dur: 3, em: "ca"),
            Com(S("Vigor Sombrio", "Uma vida emprestada que apanha antes da sua (escudo até o fim da luta).", C, A, 0, 0, 2, 4, nivel: 1, afeta: AlvoPermitido.Proprio, som: "sombra"),
                s => s.ModoCura = "escudo"),
            Com(S("Restauração Menor", "Um toque que tira veneno, fogo, medo e o que mais estiver pesando.", C, A, 1, 0, 1, 2, at: Atributo.Sab, nivel: 2, afeta: AlvoPermitido.Aliados, som: "luz"),
                s => s.ModoCura = "limpar"),
            Com(S("Revivificar", "Uma oração dita sobre quem acabou de morrer o traz de volta, por pouco.", C, A, 1, 0, 1, 2, at: Atributo.Sab, nivel: 3, afeta: AlvoPermitido.Aliados, som: "luz"),
                s => s.ModoCura = "reviver"),
            S("Passo Nebuloso", "Some numa névoa prateada e reaparece alguns metros adiante.", T, A, 6, 0, 1, 1, nivel: 2, uso: "bonus", som: "sombra"),
            S("Bola de Fogo", "Uma conta de fogo voa até o ponto escolhido e explode. O fogo não escolhe lado.", D, R, 10, 3, 8, 6,
                teste: "resistencia", nivel: 3, afeta: AlvoPermitido.Todos, som: "fogo"),
            Com(S("Relâmpago", "Um raio em linha reta atravessa tudo que estiver no caminho.", D, L, 8, 1, 8, 6,
                teste: "resistencia", nivel: 3, afeta: AlvoPermitido.Todos, som: "raio"), s => s.VisualForma = "feixe"),
            Com(S("Chama Sagrada", "Uma luz desce do céu sobre o alvo. Não adianta se esconder atrás do escudo.", D, A, 6, 0, 1, 8,
                at: Atributo.Sab, teste: "resistencia", metade: false, som: "luz"), s => s.VisualForma = "meteoro"),
            S("Curar Ferimentos", "Um toque que fecha cortes e devolve o fôlego.", C, A, 1, 0, 1, 8, at: Atributo.Sab, nivel: 1, afeta: AlvoPermitido.Aliados, som: "luz"),
            S("Palavra Curativa", "Uma palavra de ânimo dita de longe já faz diferença.", C, A, 6, 0, 1, 4, at: Atributo.Sab, nivel: 1, uso: "bonus", afeta: AlvoPermitido.Aliados, som: "luz"),
            // ---------- combatentes (usos por descanso)
            S("Golpe Poderoso", "Tudo que se tem, num golpe só.", D, A, 1, 0, 2, 8, at: Atributo.For, usos: 2, soma: true, som: "impacto"),
            S("Retomar o Fôlego", "Respira fundo no meio da luta e se recompõe.", C, A, 0, 0, 1, 10, at: Atributo.Con, uso: "bonus", usos: 1, afeta: AlvoPermitido.Proprio),
            S("Grito de Guerra", "Um berro que levanta o moral de quem está perto (+1d4 de dano nos golpes).", B, R, 0, 2, 1, 4, em: "dano", at: Atributo.For, uso: "bonus", usos: 1, volta: "longo", afeta: AlvoPermitido.Aliados, dur: 3),
            S("Tiro Certeiro", "Mira com calma e solta a flecha no ponto fraco.", D, A, 8, 0, 2, 6, at: Atributo.Des, usos: 2, soma: true, som: "flecha"),
            S("Desafio", "Bate no escudo e chama: quem estiver perto só tem olhos para você.", B, R, 0, 2, 0, 1,
                at: Atributo.For, teste: "resistencia", res: Atributo.Sab, uso: "bonus", usos: 1, afeta: AlvoPermitido.Inimigos, cond: "provocado", som: "impacto", dur: 3),
            Com(S("Empurrão de Escudo", "Um tranco com o escudo que joga o inimigo para trás.", D, A, 1, 0, 1, 4, at: Atributo.For, uso: "bonus", usos: 2, soma: true, som: "impacto"),
                s => s.Empurrar = 2),
            Com(S("Pele de Ferro", "Trava o corpo e aguenta: um escudo de vida até o fim da luta.", C, A, 0, 0, 1, 10, at: Atributo.Con, uso: "bonus", usos: 1, volta: "longo", afeta: AlvoPermitido.Proprio),
                s => s.ModoCura = "escudo"),
            S("Chuva de Flechas", "Várias flechas para o alto. Quem estiver embaixo que se esquive.", D, R, 8, 1, 2, 6,
                at: Atributo.Des, teste: "resistencia", usos: 1, soma: true, som: "flecha"),
            // ---------- monstros
            S("Fuga Ágil", "Goblin não luta limpo: some entre as pernas de todo mundo.", T, A, 3, 0, 1, 1, uso: "bonus", som: "sombra"),
            S("Pedrada Atordoante", "Uma pedra bem no meio da testa.", D, A, 5, 0, 1, 4, at: Atributo.Des, usos: 1, soma: true, cond: "atordoado", som: "impacto"),
            S("Cuspe do Pântano", "Um jato de lodo podre que queima a pele.", D, A, 5, 0, 1, 8, at: Atributo.Sab, teste: "resistencia", res: Atributo.Con, metade: false, som: "veneno"),
            S("Nuvem Venenosa", "Uma fumaça verde que gruda na garganta e no chão.", D, R, 6, 1, 3, 6,
                at: Atributo.Sab, teste: "resistencia", res: Atributo.Con, nivel: 1, afeta: AlvoPermitido.Todos, cond: "envenenado", sup: "veneno", som: "veneno"),
            S("Investida Brutal", "Abaixa a cabeça e passa por cima.", D, A, 1, 0, 2, 12, at: Atributo.For, usos: 1, soma: true, cond: "sangrando", som: "impacto"),
            S("Fúria Orc", "Os olhos ficam vermelhos e cada golpe pesa mais (+2 de dano nos golpes).", B, A, 0, 0, 2, 1, em: "dano", at: Atributo.For, uso: "bonus", usos: 1, volta: "longo", afeta: AlvoPermitido.Proprio, dur: 3),
            S("Mordida que Derruba", "Morde a perna e puxa: a presa mal consegue andar.", D, A, 1, 0, 2, 4, at: Atributo.Des, usos: 1, soma: true, cond: "lento", som: "corte"),
            S("Teia", "Fios grudentos caem do alto e prendem quem estiver embaixo.", D, R, 6, 1, 2, 4,
                at: Atributo.Des, teste: "resistencia", metade: false, usos: 1, soma: true, cond: "preso", som: "sombra"),
            S("Uivo Aterrorizante", "Um uivo longo que gela a espinha de quem ouve.", B, R, 0, 2, 0, 1,
                at: Atributo.Sab, teste: "resistencia", res: Atributo.Sab, uso: "bonus", usos: 1, volta: "longo", afeta: AlvoPermitido.Inimigos, cond: "amedrontado", som: "sombra", dur: 2),
            S("Picada Venenosa", "Presas que injetam um veneno que arde por dentro.", D, A, 1, 0, 1, 6, at: Atributo.Des, cond: "envenenado", som: "veneno"),
        };
        // golpe extra (o "Surto de Ação" de quem só quer bater de novo): bate com a arma que estiver na mão
        var impeto = S("Ímpeto", "Um segundo golpe antes que o inimigo respire.", D, A, 1, 0, 1, 8, at: Atributo.For,
            uso: "bonus", usos: 1, soma: true, som: "impacto");
        impeto.UsaArma = true;
        lista.Insert(lista.FindIndex(x => x.Nome == "Grito de Guerra") + 1, impeto);
        // golpe habilidoso: a arma da mão, com vantagem (dois d20, fica o maior)
        var habil = S("Golpe Habilidoso", "Espera a brecha certa antes de bater.", D, A, 1, 0, 1, 8, at: Atributo.For, usos: 2, soma: true, som: "corte");
        habil.UsaArma = true; habil.Rolagem = "vantagem";
        lista.Insert(lista.FindIndex(x => x.Nome == "Ímpeto") + 1, habil);
        // invocação: só se o lobo estiver no bestiário
        if (m.Modelos.FirstOrDefault(x => x.Nome == "Lobo") is { } lobo)
        {
            var chamar = S("Chamar o Lobo", "Um assobio longo. Da mata vem um lobo cinzento lutar ao seu lado.", CategoriaSkill.Invocacao, A, 2, 0, 1, 1,
                at: Atributo.Sab, usos: 1, volta: "longo", som: "sombra", dur: 10);
            chamar.ModeloId = lobo.Id;
            lista.Add(chamar);
        }
        return lista;
    }

    /// <summary>Mesa nova do D&D: põe as skills de exemplo, dá a heróis e monstros, e completa o bestiário.</summary>
    private static void ConteudoDnd(Mesa m)
    {
        // bestiário novo primeiro (a Teia e a Picada vão para a aranha)
        var presas = new Equipamento { Id = m.NovoId(), Nome = "Presas de Aranha", Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 8, Alcance = 1,
            Atributo = Atributo.Des, Propriedades = new() { "acuidade" }, Descricao = "Duas presas curvas, sempre molhadas." };
        m.Equipamentos.Add(presas);
        int? Eq(string nome) => m.Equipamentos.FirstOrDefault(e => e.Nome == nome)?.Id;
        void Modelo(string nome, string classe, string historia, int fo, int de, int co, int @in, int sa, int ca, int vida, int caBase,
            int? arma, int? armadura = null, int? secundaria = null, Atributo magia = Atributo.Sab, int tamanho = 1)
        {
            var p = new Personagem
            {
                Id = m.NovoId(), Nome = nome, Classe = classe, Cor = "#7f1d1d", Npc = true, Historia = historia,
                ArmaId = arma, ArmaduraId = armadura, SecundariaId = secundaria, Tamanho = tamanho,
                Dnd = new FichaDnd { For = fo, Des = de, Con = co, Int = @in, Sab = sa, Car = ca, VidaMax = vida, Ca = caBase, DadoVida = 8, Conjurador = "nenhum", AtributoMagia = magia },
            };
            p.VidaAtual = p.Dnd.VidaMax;
            m.Modelos.Add(p);
        }
        Modelo("Esqueleto", "morto-vivo", "Ossos velhos que ainda lembram como se segura um arco.", 10, 14, 15, 6, 8, 5, 13, 13, Eq("Arco Curto"));
        // a picada é "magia" de DES: o acerto usa a DES da aranha
        Modelo("Aranha Gigante", "fera", "Do tamanho de um cavalo. Prefere atacar de cima.", 14, 16, 12, 2, 11, 4, 26, 14, presas.Id, magia: Atributo.Des, tamanho: 2);
        // criatura grande (2×2): um chefe para grupo de nível 1 a 3
        var tora = new Equipamento { Id = m.NovoId(), Nome = "Tora de Ogro", Tipo = TipoEquipamento.Arma, Quantidade = 2, Faces = 8, Alcance = 1,
            Atributo = Atributo.For, Propriedades = new() { "pesada", "duasMaos" }, Descricao = "Um tronco com raiz e tudo." };
        m.Equipamentos.Add(tora);
        Modelo("Ogro", "orc", "Grande, faminto e sem pressa. Quem fica na frente leva.", 19, 8, 16, 5, 7, 7, 59, 11, tora.Id, tamanho: 2);
        Modelo("Chefe Goblin", "chefe", "Manda nos outros goblins porque grita mais alto.", 10, 14, 10, 10, 8, 10, 21, 13,
            Eq("Espada Longa"), Eq("Gibão de Couro"), Eq("Escudo de Carvalho"));

        var skills = SkillsDndExemplo(m);
        m.Skills.AddRange(skills);
        Skill K(string nome) => skills.First(x => x.Nome == nome);
        var todos = m.Personagens.Concat(m.Modelos).ToList();
        void Dar(string quem, params string[] nomes)
        {
            foreach (var p in todos.Where(x => x.Nome == quem))
                foreach (var n in nomes) if (skills.Any(x => x.Nome == n) && !p.SkillIds.Contains(K(n).Id)) p.SkillIds.Add(K(n).Id);
        }
        Dar("Bram", "Golpe Poderoso", "Retomar o Fôlego", "Grito de Guerra", "Ímpeto", "Desafio");
        Dar("Lyra", "Raio de Fogo", "Raio de Gelo", "Mísseis Mágicos", "Onda Trovejante");
        Dar("Kael", "Tiro Certeiro", "Chuva de Flechas", "Chamar o Lobo");
        Dar("Irmã Sol", "Chama Sagrada", "Curar Ferimentos", "Palavra Curativa", "Bênção");
        Dar("Goblin Batedor", "Fuga Ágil"); Dar("Goblin", "Fuga Ágil");
        Dar("Goblin Fundeiro", "Fuga Ágil", "Pedrada Atordoante");
        Dar("Xamã Goblin", "Cuspe do Pântano", "Nuvem Venenosa", "Curar Ferimentos");
        Dar("Orc Brutamontes", "Investida Brutal", "Fúria Orc"); Dar("Orc", "Investida Brutal", "Fúria Orc");
        Dar("Lobo", "Mordida que Derruba", "Uivo Aterrorizante");
        Dar("Aranha Gigante", "Teia", "Picada Venenosa");
        Dar("Ogro", "Investida Brutal");
        Dar("Chefe Goblin", "Grito de Guerra", "Fuga Ágil", "Golpe Poderoso");

        // um livro e um pergaminho para a Lyra: aprender o Passo Nebuloso e ver uma Bola de Fogo antes do nível 5
        var livro = Cons(m, "Grimório da Névoa", "Páginas que parecem molhadas. Ensina o Passo Nebuloso.", "Livro", 1, 1);
        livro.SkillId = K("Passo Nebuloso").Id;
        var perg = Cons(m, "Pergaminho de Bola de Fogo", "Usar lê a magia uma vez, sem gastar espaço, e o pergaminho vira cinza.", "Pergaminho", 1, 1);
        perg.SkillId = K("Bola de Fogo").Id;
        Exemplos.Dar(m, "Lyra", livro, 1);
        Exemplos.Dar(m, "Lyra", perg, 1);
    }

    private static Consumivel Cons(Mesa m, string nome, string desc, string efeito, int q, int f,
        int alcance = 0, int raio = 0, string sup = "", string cond = "", Atributo atr = Atributo.For, int valor = 2, int dur = 2)
    {
        var c = new Consumivel
        {
            Id = m.NovoId(), Nome = nome, Descricao = desc, Efeito = efeito, Quantidade = q, Faces = f, Alcance = alcance, Raio = raio,
            Superficie = sup, Condicao = cond, Atributo = atr, Valor = valor, Duracao = dur
        };
        m.Consumiveis.Add(c);
        return c;
    }

    private static void Dar(Mesa m, string quem, Consumivel c, int qtd) =>
        m.Personagens.First(p => p.Nome == quem).Inventario.Add(new ItemInventario { Id = m.NovoId(), Tipo = "consumivel", RefId = c.Id, Quantidade = qtd });

    private static Equipamento Eq(Mesa m, string nome, TipoEquipamento tipo, string desc,
        int q = 1, int f = 4, int alc = 1, Atributo at = Atributo.For, int arm = 0,
        int bFor = 0, int bDes = 0, int bCon = 0, int bInt = 0)
    {
        var e = new Equipamento
        {
            Id = m.NovoId(), Nome = nome, Tipo = tipo, Descricao = desc, Quantidade = q, Faces = f, Alcance = alc,
            Atributo = at, Armadura = arm, BonusFor = bFor, BonusDes = bDes, BonusCon = bCon, BonusInt = bInt
        };
        m.Equipamentos.Add(e);
        return e;
    }

    private static void Pj(Mesa m, string nome, string classe, string cor,
        Equipamento? arma, Equipamento? armadura, Equipamento? amuleto, int x, int y, string historia)
    {
        m.Personagens.Add(new Personagem
        {
            Id = m.NovoId(), Nome = nome, Classe = classe, Cor = cor, Npc = false, Historia = historia,
            ArmaId = arma?.Id, ArmaduraId = armadura?.Id, AmuletoId = amuleto?.Id, X = x, Y = y
        });
    }

    private static void Npc(Mesa m, string nome, string classe,
        Equipamento? arma, Equipamento? armadura, int x, int y)
    {
        m.Personagens.Add(new Personagem
        {
            Id = m.NovoId(), Nome = nome, Classe = classe, Cor = "#7f1d1d", Npc = true,
            ArmaId = arma?.Id, ArmaduraId = armadura?.Id, X = x, Y = y
        });
    }

    /// <summary>
    /// Mesa limpa: tira personagens, monstros, skills, itens, mapa e história. Ficam só as armas e armaduras
    /// básicas e os arquétipos (a criação de personagem pelo convite usa os dois).
    /// </summary>
    /// <summary>
    /// Mesa limpa: sem heróis, história, lugares nem mapa montado. O catálogo genérico fica
    /// (armas, armaduras, itens mágicos, consumíveis, skills, bestiário e arquétipos), para não começar pelado.
    /// </summary>
    public static void Limpar(Mesa m)
    {
        m.Personagens.Clear();
        m.Diario.Clear(); m.Wiki.Clear(); m.Encontros.Clear();
        m.Jornada = new Jornada();
        m.Mapa = new Mapa { Largura = RegrasDnd.MapaLarguraBoa, Altura = RegrasDnd.MapaAlturaBoa, ImagemFundo = "preset:campo" };
    }

    // ------------------------------------------------ rebalanceamento de alcance (10/12/2026)

    /// <summary>
    /// Alcance novo das skills e armas de exemplo. Mesas antigas trazem valores de versões anteriores
    /// (o D&D original vai a 24 ou 30 casas; depois foram 10 a 12); o mapa mínimo tem 18×12.
    /// </summary>
    private static readonly Dictionary<string, int> AlcanceSkills = new()
    {
        ["Raio de Fogo"] = 6, ["Raio de Gelo"] = 5, ["Chama Sagrada"] = 6, ["Cuspe do Pântano"] = 5,
        ["Mísseis Mágicos"] = 8, ["Palavra Curativa"] = 6, ["Nuvem Venenosa"] = 6, ["Teia"] = 6,
        ["Bola de Fogo"] = 10, ["Relâmpago"] = 8,
        ["Tiro Certeiro"] = 8, ["Chuva de Flechas"] = 8, ["Pedrada Atordoante"] = 5,
    };
    private static readonly Dictionary<string, int> AlcanceArmas = new() { ["Arco Curto"] = 8, ["Funda"] = 5 };

    /// <summary>O que vem liberado para os jogadores escolherem ao criar o herói.</summary>
    private static readonly HashSet<string> ItensNaCriacao = new() { "Espada Longa", "Machado de Guerra", "Arco Curto", "Cajado de Freixo",
        "Adaga Curva", "Maça Benta", "Funda", "Gibão de Couro", "Cota de Malha", "Placas Antigas", "Escudo de Carvalho" };
    private static readonly HashSet<string> SkillsNaCriacao = new() { "Raio de Fogo", "Raio de Gelo", "Chama Sagrada", "Mísseis Mágicos",
        "Onda Trovejante", "Curar Ferimentos", "Palavra Curativa", "Golpe Poderoso", "Retomar o Fôlego", "Grito de Guerra", "Ímpeto",
        "Tiro Certeiro", "Chuva de Flechas", "Chicote de Espinhos", "Bênção", "Perdição", "Causar Medo", "Vigor Sombrio",
        "Golpe Habilidoso", "Desafio", "Empurrão de Escudo", "Pele de Ferro" };

    /// <summary>Marca o básico (armas, armaduras, escudo e as skills de herói) como liberado na criação. Monstros e itens raros, não.</summary>
    public static void LiberarNaCriacao(Mesa m)
    {
        foreach (var e in m.Equipamentos.Where(e => ItensNaCriacao.Contains(e.Nome))) e.NaCriacao = true;
        foreach (var s in m.Skills.Where(s => SkillsNaCriacao.Contains(s.Nome) && !s.Proposta)) s.NaCriacao = true;
    }

    /// <summary>Mesmo que um "S(...) { ... }" com campos que o atalho não tem.</summary>
    private static Skill Com(Skill s, Action<Skill> mudar) { mudar(s); return s; }

    /// <summary>
    /// Ajuste 5: mesas antigas ganham as skills de exemplo novas (pelo nome, sem dar a ninguém) e as de antes recebem
    /// as peças novas, mas só onde ainda estão como vieram (o que o mestre mexeu fica como ele deixou).
    /// </summary>
    public static void RepaginarSkills(Mesa m)
    {
        var dnd = m.Skills.Where(s => s.Sistema == Sistemas.Dnd && !s.Proposta).ToList();
        Skill? Ach(string nome) => dnd.FirstOrDefault(s => s.Nome == nome);
        if (Ach("Mísseis Mágicos") is { Projeteis: 1, Quantidade: 3, Faces: 4 } mm) { mm.Quantidade = 1; mm.Projeteis = 3; mm.VisualCor ??= "#b48cff"; }
        if (Ach("Onda Trovejante") is { Empurrar: 0 } ot) { ot.Empurrar = 2; ot.VisualForma ??= "onda"; }
        if (Ach("Raio de Gelo") is { } rg) rg.VisualForma ??= "feixe";
        if (Ach("Relâmpago") is { } re) re.VisualForma ??= "feixe";
        if (Ach("Chama Sagrada") is { } cs) cs.VisualForma ??= "meteoro";
        if (Ach("Teia") is { Condicao: "lento" } te) te.Condicao = "preso";
        var novas = SkillsDndExemplo(m).Where(s => !m.Skills.Any(x => x.Nome == s.Nome && x.Sistema == Sistemas.Dnd)).ToList();
        m.Skills.AddRange(novas);
        LiberarNaCriacao(m);
        if (novas.Count > 0)
            MotorCombate.Registrar(m, "sistema", $"✨ {novas.Count} skills novas chegaram em Preparar → Skills (Bênção, Invisibilidade, Toque Vampírico...). " +
                "Mísseis Mágicos, Onda Trovejante e Teia ganharam as peças novas do construtor.");
    }

    /// <summary>Quantos ajustes automáticos existem. Mesa nova nasce com esse número (não precisa de nenhum).</summary>
    public const int AjustesAtuais = 10;

    /// <summary>Dá a maestria do SRD às armas que ainda não têm (pelo nome: espada longa, cajado, adaga...).</summary>
    public static void MaestriasPadrao(Mesa m)
    {
        foreach (var e in m.Equipamentos.Where(e => e.Tipo == TipoEquipamento.Arma && e.Maestria == null))
            e.Maestria = Maestria.PadraoPeloNome(e.Nome);
    }

    /// <summary>
    /// Ajustes automáticos de dados, cada um uma vez só por mesa, quando o servidor carrega a mesa (ou um backup).
    /// 1 (10/12/2026): encurta as skills e armas de exemplo que passam do alcance novo; as que o mestre
    /// já encurtou na mão ficam como estão. Retorna true se mudou algo na mesa.
    /// </summary>
    public static bool AjustarDados(Mesa m)
    {
        if (m.AjustesFeitos >= AjustesAtuais) return false;
        if (m.AjustesFeitos < 1)
        {
            var mudou = new List<string>();
            foreach (var s in m.Skills.Where(s => s.Sistema == Sistemas.Dnd && !s.Proposta))
                if (AlcanceSkills.TryGetValue(s.Nome, out var novo) && s.Alcance > novo) { mudou.Add($"{s.Nome} {s.Alcance}→{novo}"); s.Alcance = novo; }
            foreach (var e in m.Equipamentos.Where(e => e.Tipo == TipoEquipamento.Arma))
                if (AlcanceArmas.TryGetValue(e.Nome, out var novo) && e.Alcance > novo) { mudou.Add($"{e.Nome} {e.Alcance}→{novo}"); e.Alcance = novo; }
            if (mudou.Count > 0)
                MotorCombate.Registrar(m, "sistema", "🎯 Alcance rebalanceado nas skills e armas de exemplo (o mago precisa se posicionar para atirar): " +
                    string.Join(", ", mudou) + ".");
        }
        // 2 (12/12/2026): criação de personagem com equipamento e skills iniciais: libera o básico
        if (m.AjustesFeitos < 2) LiberarNaCriacao(m);
        // 3 (14/12/2026): maestria de armas: as armas que já existem ganham a do SRD pelo nome
        if (m.AjustesFeitos < 3) MaestriasPadrao(m);
        if (m.AjustesFeitos < 4) Caderno.Migrar(m);
        // 5 (15/12/2026): skills de exemplo repaginadas com as peças novas do construtor
        if (m.AjustesFeitos < 5 && m.Sistema == Sistemas.Dnd) RepaginarSkills(m);
        // 6: os Mísseis Mágicos voltam a ir todos no alvo mirado (só se ainda estiverem como vieram)
        if (m.AjustesFeitos < 6 && m.Skills.FirstOrDefault(x => x.Nome == "Mísseis Mágicos" && x.Sistema == Sistemas.Dnd) is
            { Projeteis: 3, Espalhar: true, Quantidade: 1, Faces: 4 } mm6) { mm6.Espalhar = false; mm6.Historia = "Três dardos de luz que sempre encontram o alvo."; }
        // 7 (17/12/2026): buff passa a contar no começo do turno; o Grito de Guerra ganha 1 turno para continuar
        // valendo 3 ataques (só se ainda estiver como veio)
        if (m.AjustesFeitos < 7 && m.Skills.FirstOrDefault(x => x.Nome == "Grito de Guerra" && x.Sistema == Sistemas.Dnd) is { DuracaoBuff: 2 } gg7)
            gg7.DuracaoBuff = 3;
        // 8 (17/12/2026): concentração: as de exemplo que no SRD exigem passam a exigir
        if (m.AjustesFeitos < 8)
            foreach (var s8 in m.Skills.Where(x => x.Sistema == Sistemas.Dnd && !x.Proposta && ConcentracaoSrd.Contains(x.Nome))) s8.Concentracao = true;
        // 9 (17/12/2026): buff de CA, acerto e dano extra, como no 5e: as de exemplo que davam +2 num atributo
        // (+1 no modificador, quase invisível) mudam, só se ainda estiverem como vieram
        if (m.AjustesFeitos < 9) RevisarBuffs(m);
        // 10 (17/12/2026): debuff com teste de resistência: as de exemplo que pegam inimigo passam a pedir
        if (m.AjustesFeitos < 10) RevisarDebuffs(m);
        m.AjustesFeitos = AjustesAtuais;
        return true;
    }
}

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

        // ------------------------------------------------ skills
        var bolaFogo = Sk(m, "Bola de Fogo", "Uma esfera de chamas que explode no impacto. O fogo não escolhe lado.",
            CategoriaSkill.Dano, FormatoArea.Raio, alc: 5, area: 1, q: 2, f: 6, at: Atributo.Int, afeta: AlvoPermitido.Todos, rec: 2, som: "fogo", cond: "queimando");
        var raioGelo = Sk(m, "Raio Congelante", "Um feixe de gelo que atravessa tudo em linha reta.",
            CategoriaSkill.Dano, FormatoArea.Linha, alc: 6, area: 1, q: 2, f: 4, at: Atributo.Int, som: "gelo", cond: "lento");
        var brasas = Sk(m, "Sopro de Brasas", "Cinzas ardentes sopradas num leque à frente.",
            CategoriaSkill.Dano, FormatoArea.Cone, alc: 3, area: 3, q: 2, f: 4, at: Atributo.Int, afeta: AlvoPermitido.Todos, rec: 1, som: "fogo", sup: "fogo");
        var golpeBrutal = Sk(m, "Golpe Brutal", "Tudo que se tem, num golpe só.",
            CategoriaSkill.Dano, FormatoArea.Alvo, alc: 1, area: 0, q: 3, f: 4, at: Atributo.For, rec: 2, som: "impacto", cond: "sangrando");
        var flecha = Sk(m, "Flecha Perfurante", "Atravessa o primeiro e segue viagem.",
            CategoriaSkill.Dano, FormatoArea.Linha, alc: 7, area: 1, q: 2, f: 5, at: Atributo.Des, rec: 1, som: "flecha");
        var chuva = Sk(m, "Chuva de Flechas", "Dez flechas para o alto. Alguma acerta.",
            CategoriaSkill.Dano, FormatoArea.Raio, alc: 6, area: 1, q: 2, f: 3, at: Atributo.Des, rec: 2, som: "flecha");
        var toque = Sk(m, "Toque Restaurador", "Mãos quentes fecham a ferida.",
            CategoriaSkill.Cura, FormatoArea.Alvo, alc: 1, area: 0, q: 2, f: 4, at: Atributo.Int, afeta: AlvoPermitido.Aliados);
        var circulo = Sk(m, "Círculo de Luz", "Um anel dourado brota do chão e alivia quem estiver dentro.",
            CategoriaSkill.Cura, FormatoArea.Raio, alc: 3, area: 1, q: 2, f: 3, at: Atributo.Int, afeta: AlvoPermitido.Aliados, rec: 2, cond: "regenerando");
        var bencao = Sk(m, "Bênção do Carvalho", "A pele fica dura como casca de árvore antiga.",
            CategoriaSkill.Buff, FormatoArea.Alvo, alc: 3, area: 0, q: 2, f: 1, at: Atributo.Con, afeta: AlvoPermitido.Aliados, dur: 2);
        var furia = Sk(m, "Fúria", "Os olhos ficam vermelhos. Os braços, mais fortes.",
            CategoriaSkill.Buff, FormatoArea.Alvo, alc: 0, area: 0, q: 3, f: 1, at: Atributo.For, afeta: AlvoPermitido.Aliados, dur: 2, rec: 3);
        var grito = Sk(m, "Grito de Guerra", "Um berro que levanta o moral de quem está perto.",
            CategoriaSkill.Buff, FormatoArea.Raio, alc: 0, area: 2, q: 1, f: 1, at: Atributo.For, afeta: AlvoPermitido.Aliados, dur: 2, rec: 3);
        var nuvem = Sk(m, "Nuvem Venenosa", "Uma fumaça verde que gruda na garganta e no chão.",
            CategoriaSkill.Dano, FormatoArea.Raio, alc: 4, area: 1, q: 1, f: 4, at: Atributo.Int, rec: 2, som: "veneno", cond: "envenenado", sup: "veneno");
        var passo = Sk(m, "Passo Sombrio", "Entra numa sombra, sai de outra.",
            CategoriaSkill.Teleporte, FormatoArea.Alvo, alc: 4, area: 0, q: 1, f: 1, at: Atributo.Int, rec: 2);

        // ------------------------------------------------ criatura invocável (fica no bestiário)
        var mordida = Eq(m, "Mordida", TipoEquipamento.Arma, "Dentes que não soltam.", q: 1, f: 6, alc: 1, at: Atributo.Des);
        var lobo = new Personagem
        {
            Id = m.NovoId(), Nome = "Lobo", Classe = "fera", Cor = "#7f1d1d", Npc = true,
            For = 3, Des = 5, Con = 2, Int = 1, ArmaId = mordida.Id,
            Historia = "Cinzento, magro e leal a quem o chama."
        };
        lobo.VidaAtual = Regras.VidaMax(lobo, m); lobo.PaAtual = Regras.PaMax(lobo, m);
        m.Modelos.Add(lobo);
        var chamarLobo = Sk(m, "Chamar o Lobo", "Um assobio longo. Da mata vem um lobo cinzento lutar ao seu lado.",
            CategoriaSkill.Invocacao, FormatoArea.Alvo, alc: 2, area: 0, q: 1, f: 1, at: Atributo.Des, dur: 3, rec: 4, som: "sombra");
        chamarLobo.ModeloId = lobo.Id;

        // ------------------------------------------------ heróis (sem dono: os jogadores escolhem)
        Pj(m, "Bram", "guerreiro", "#c0392b", 6, 3, 6, 1, espada, malha, urso, x: 1, y: 4,
            "Ferreiro de aldeia que trocou o martelo pela espada.", golpeBrutal, furia, grito);
        Pj(m, "Lyra", "mago", "#2e86de", 1, 3, 3, 7, cajado, couro, corvo, x: 1, y: 6,
            "Expulsa da academia por perguntar demais.", bolaFogo, raioGelo, passo);
        Pj(m, "Kael", "arqueiro", "#27ae60", 2, 7, 3, 3, arco, couro, null, x: 0, y: 3,
            "Caçador das colinas. Fala pouco, erra menos.", flecha, chuva, chamarLobo);
        Pj(m, "Irmã Sol", "curandeiro", "#f1c40f", 3, 2, 5, 6, maca, malha, null, x: 0, y: 7,
            "Peregrina do templo do sol.", toque, circulo, bencao);

        // ------------------------------------------------ inimigos (o mestre controla)
        Npc(m, "Goblin Batedor", "goblin", 3, 5, 2, 1, adaga, couro, 12, 3);
        Npc(m, "Goblin Fundeiro", "goblin", 2, 5, 2, 1, funda, null, 14, 6);
        Npc(m, "Xamã Goblin", "xama", 1, 3, 3, 5, cajado, null, 14, 4, brasas, nuvem, toque);
        Npc(m, "Orc Brutamontes", "orc", 7, 2, 7, 1, machado, placas, 12, 6, golpeBrutal);

        foreach (var p in m.Personagens)
        {
            p.VidaAtual = Regras.VidaMax(p, m);
            p.PaAtual = Regras.PaMax(p, m);
        }

        // ------------------------------------------------ consumíveis e mochilas
        var pocao = Cons(m, "Poção de Cura", "Gosto de morango e ferrugem.", "Cura", 2, 6);
        var bomba = Cons(m, "Bomba de Fogo", "Não chacoalhe.", "Dano", 2, 4, alcance: 4, raio: 1, sup: "fogo", cond: "queimando");
        var oleo = Cons(m, "Frasco de Óleo", "Escorregadio. E muito inflamável.", "Dano", 1, 2, alcance: 4, raio: 1, sup: "oleo");
        var antidoto = Cons(m, "Antídoto", "Tira veneno, fogo e o resto.", "Remedio", 1, 2, custo: 1);
        var elixir = Cons(m, "Elixir do Touro", "+2 de FOR por 3 turnos.", "Buff", 1, 2, atr: Atributo.For, valor: 2, dur: 3);
        foreach (var h in m.Personagens.Where(p => !p.Npc))
        {
            h.Ouro = 15;
            h.Inventario.Add(new ItemInventario { Id = m.NovoId(), Tipo = "consumivel", RefId = pocao.Id, Quantidade = 2 });
        }
        var grimorio = Cons(m, "Grimório Verde", "Tomado de um xamã goblin. Cheira a pântano.", "Livro", 1, 2);
        grimorio.SkillId = nuvem.Id;
        Dar(m, "Lyra", grimorio, 1);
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
        Arma("Arco Curto", 1, 6, 16, Atributo.Des, "duasMaos");
        Arma("Cajado de Freixo", 1, 6, 1, Atributo.For);
        Arma("Adaga Curva", 1, 4, 1, Atributo.Des, "acuidade", "leve");
        Arma("Maça Benta", 1, 6, 1, Atributo.For);
        Arma("Funda", 1, 4, 6, Atributo.Des);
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

        // nenhuma skill do Legado vem junto: tira das fichas e o livro que ensinava uma delas
        foreach (var p in todos) p.SkillIds.Clear();
        m.Skills.Clear();
        var livros = m.Consumiveis.Where(c => c.Efeito == "Livro").Select(c => c.Id).ToHashSet();
        m.Consumiveis.RemoveAll(c => livros.Contains(c.Id));
        foreach (var p in todos) p.Inventario.RemoveAll(i => i.Tipo == "consumivel" && livros.Contains(i.RefId));
        if (m.Arquetipos.Count == 0) m.Arquetipos.AddRange(ArquetiposPadrao(m));
    }

    private static Consumivel Cons(Mesa m, string nome, string desc, string efeito, int q, int f,
        int alcance = 0, int raio = 0, string sup = "", string cond = "", Atributo atr = Atributo.For, int valor = 2, int dur = 2, int custo = 2)
    {
        var c = new Consumivel
        {
            Id = m.NovoId(), Nome = nome, Descricao = desc, Efeito = efeito, Quantidade = q, Faces = f, Alcance = alcance, Raio = raio,
            Superficie = sup, Condicao = cond, Atributo = atr, Valor = valor, Duracao = dur, CustoPa = custo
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

    private static Skill Sk(Mesa m, string nome, string historia, CategoriaSkill cat, FormatoArea formato,
        int alc, int area, int q, int f, Atributo at, AlvoPermitido afeta = AlvoPermitido.Inimigos, int dur = 2, int rec = 0, string som = "",
        string cond = "", string sup = "")
    {
        var s = new Skill
        {
            Id = m.NovoId(), Nome = nome, Historia = historia, Categoria = cat, Formato = formato, Alcance = alc,
            TamanhoArea = area, Quantidade = q, Faces = f, Atributo = at, Afeta = afeta, DuracaoBuff = dur, Recarga = rec, Som = som, Condicao = cond, Superficie = sup
        };
        m.Skills.Add(s);
        return s;
    }

    private static void Pj(Mesa m, string nome, string classe, string cor, int f, int d, int c, int i,
        Equipamento? arma, Equipamento? armadura, Equipamento? amuleto, int x, int y, string historia, params Skill[] skills)
    {
        m.Personagens.Add(new Personagem
        {
            Id = m.NovoId(), Nome = nome, Classe = classe, Cor = cor, Npc = false, Historia = historia,
            For = f, Des = d, Con = c, Int = i, ArmaId = arma?.Id, ArmaduraId = armadura?.Id, AmuletoId = amuleto?.Id,
            X = x, Y = y, SkillIds = skills.Select(s => s.Id).ToList()
        });
    }

    private static void Npc(Mesa m, string nome, string classe, int f, int d, int c, int i,
        Equipamento? arma, Equipamento? armadura, int x, int y, params Skill[] skills)
    {
        m.Personagens.Add(new Personagem
        {
            Id = m.NovoId(), Nome = nome, Classe = classe, Cor = "#7f1d1d", Npc = true,
            For = f, Des = d, Con = c, Int = i, ArmaId = arma?.Id, ArmaduraId = armadura?.Id,
            X = x, Y = y, SkillIds = skills.Select(s => s.Id).ToList()
        });
    }
}

namespace RpgTabuleiro.Dominio;

/// <summary>
/// "O Sino de Pedravelha": a one-shot que vem pronta na mesa de apresentação. Mostra as ferramentas do jogo
/// com exemplos práticos: a jornada com lugares dentro de lugares, o baú (cena, segredo com teste, botões de
/// escolha, item raro) e duas lutas com tabuleiro pronto. As notas do mestre trazem o roteiro passo a passo.
/// </summary>
public static class Apresentacao
{
    public const string NomePadrao = "O Sino de Pedravelha";

    /// <summary>Monta a aventura numa mesa que já tem o conteúdo de exemplo (heróis, skills, bestiário).</summary>
    public static void Montar(Mesa m)
    {
        // a mesa começa só com os heróis: os inimigos entram pelos tabuleiros dos lugares
        m.Personagens.RemoveAll(p => p.Npc);
        m.Diario.Clear();
        m.Wiki.Clear();

        // ------------------------------------------------ o tabuleiro de agora: a estrada (sem luta)
        m.Mapa = new Mapa
        {
            Largura = RegrasDnd.MapaLarguraBoa, Altura = RegrasDnd.MapaAlturaBoa, ImagemFundo = "preset:campo",
            Obstaculos = Objetos(
                ("arvore", new[] { (5, 1), (6, 2), (14, 1), (19, 3), (20, 13), (4, 14), (12, 14) }),
                ("cerca", new[] { (9, 4), (10, 4), (11, 4), (12, 4), (9, 11), (10, 11), (11, 11) }),
                ("pedra", new[] { (16, 7), (17, 12) }),
                ("arbusto", new[] { (7, 12), (8, 12), (18, 2) })),
        };

        // ------------------------------------------------ monstros da aventura
        var lobo = m.Modelos.First(x => x.Nome == "Lobo");
        var esqueleto = m.Modelos.First(x => x.Nome == "Esqueleto");
        var espada = m.Equipamentos.First(e => e.Nome == "Espada Longa");
        var malha = m.Equipamentos.First(e => e.Nome == "Cota de Malha");
        var badalada = new Skill
        {
            Id = m.NovoId(), Nome = "Badalada Fúnebre", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano,
            Historia = "Ele bate no peito e o som do sino sai de dentro dele. Quem está perto fica tonto.",
            Formato = FormatoArea.Raio, Alcance = 0, TamanhoArea = 2, Quantidade = 2, Faces = 6, Atributo = Atributo.Car,
            Teste = "resistencia", Resistencia = Atributo.Con, MetadeSePassar = true, Condicao = "atordoado",
            Uso = "acao", UsosPorDescanso = 1, Afeta = AlvoPermitido.Inimigos, Som = "impacto",
        };
        m.Skills.Add(badalada);
        var sineiro = new Personagem
        {
            Id = m.NovoId(), Nome = "O Sineiro", Classe = "chefe", Cor = "#4b3f63", Npc = true,
            Historia = "Era quem tocava o sino da capela. Morreu há trinta anos e continua tocando.",
            ArmaId = espada.Id, ArmaduraId = malha.Id, SkillIds = new() { badalada.Id },
            Dnd = new FichaDnd { For = 14, Des = 10, Con = 14, Int = 8, Sab = 10, Car = 14, VidaMax = 30, Ca = 10, DadoVida = 8,
                Conjurador = "nenhum", AtributoMagia = Atributo.Car, Resistencias = new() { Atributo.Con } },
        };
        sineiro.VidaAtual = sineiro.Dnd.VidaMax;
        m.Modelos.Add(sineiro);

        Personagem Em(Personagem modelo, int x, int y, string? nome = null)
        {
            var p = System.Text.Json.JsonSerializer.Deserialize<Personagem>(System.Text.Json.JsonSerializer.Serialize(modelo))!;
            p.Id = m.NovoId(); p.X = x; p.Y = y; if (nome != null) p.Nome = nome;
            p.VidaAtual = p.Dnd.VidaMax;
            return p;
        }

        // ------------------------------------------------ luta 1: Bosque dos Uivos (aprender o combate)
        var bosque = new Encontro
        {
            Id = m.NovoId(), Nome = "Bosque dos Uivos",
            Mapa = new Mapa
            {
                Largura = RegrasDnd.MapaLarguraBoa, Altura = RegrasDnd.MapaAlturaBoa, ImagemFundo = "preset:campo", Clima = "crepusculo",
                Obstaculos = Objetos(
                    ("arvore", new[] { (5, 2), (6, 4), (9, 1), (10, 6), (8, 10), (12, 3), (13, 9), (15, 5), (16, 12), (18, 2), (19, 8), (21, 11), (22, 4), (4, 13), (11, 14) }),
                    ("arbusto", new[] { (7, 7), (7, 8), (14, 7), (14, 8), (17, 10), (20, 6) }),
                    ("pedra", new[] { (11, 10), (17, 4) })),
            },
            Inimigos = new() { Em(lobo, 18, 6, "Lobo Cinzento"), Em(lobo, 19, 10, "Lobo Faminto") },
        };
        // ------------------------------------------------ luta 2: a cripta embaixo da capela
        var cripta = new Encontro
        {
            Id = m.NovoId(), Nome = "Cripta do Sino",
            Mapa = new Mapa
            {
                Largura = RegrasDnd.MapaLarguraBoa, Altura = RegrasDnd.MapaAlturaBoa, ImagemFundo = "preset:masmorra",
                Obstaculos = Objetos(
                    // paredes da cripta, com a entrada à esquerda
                    ("muro", Linha(4, 1, 22, 1).Concat(Linha(4, 14, 22, 14)).Concat(Linha(22, 2, 22, 13))
                        .Concat(Linha(4, 2, 4, 5)).Concat(Linha(4, 10, 4, 13)).ToArray()),
                    // colunas e túmulos
                    ("pedra", new[] { (8, 4), (8, 11), (13, 4), (13, 11), (18, 4), (18, 11) }),
                    ("barril", new[] { (20, 2), (21, 3), (5, 2) })),
                Superficies = new()
                {
                    // óleo derramado das lamparinas: o fogo faz estrago aqui
                    new Superficie { X = 15, Y = 7, Tipo = "oleo", Rodadas = -1 }, new Superficie { X = 16, Y = 7, Tipo = "oleo", Rodadas = -1 },
                    new Superficie { X = 15, Y = 8, Tipo = "oleo", Rodadas = -1 }, new Superficie { X = 16, Y = 8, Tipo = "oleo", Rodadas = -1 },
                },
            },
            Inimigos = new()
            {
                Em(esqueleto, 15, 4, "Esqueleto Arqueiro"), Em(esqueleto, 15, 11, "Esqueleto Vigia"),
                Em(sineiro, 19, 7),
            },
        };
        m.Encontros.Add(bosque);
        m.Encontros.Add(cripta);

        // ------------------------------------------------ itens da aventura (o mestre entrega na hora)
        var medalhao = new Equipamento
        {
            Id = m.NovoId(), Nome = "Medalhão do Sino", Tipo = TipoEquipamento.Amuleto, BonusCon = 1, Raridade = "raro", Sintonizacao = true,
            Descricao = "Um sino de bronze do tamanho de uma noz. Não toca mais, mas quem o usa sente o coração mais firme (+1 CON).",
        };
        m.Equipamentos.Add(medalhao);

        // ------------------------------------------------ jornada: vale → Pedravelha → cripta, e o bosque no caminho
        var j = m.Jornada;
        j.Nome = "Vale de Pedravelha";
        j.ImagemMapa = "/apresentacao/vale.svg";
        j.Marcadores.Clear();
        var lugarBosque = new MapaJornada { Id = m.NovoId(), Nome = "Bosque dos Uivos", TabuleiroTipo = "encontro", TabuleiroId = bosque.Id };
        var lugarVila = new MapaJornada { Id = m.NovoId(), Nome = "Pedravelha", ImagemMapa = "/apresentacao/pedravelha.svg" };
        var lugarCripta = new MapaJornada { Id = m.NovoId(), Nome = "Cripta do Sino", TabuleiroTipo = "encontro", TabuleiroId = cripta.Id };
        j.Lugares.AddRange(new[] { lugarBosque, lugarVila, lugarCripta });
        Marcador Mk(string tipo, string nome, double x, double y, bool fixo = true, int? leva = null)
        {
            var mk = new Marcador { Id = m.NovoId(), Tipo = tipo, Nome = nome, X = x, Y = y, Fixo = fixo, LevaA = leva };
            mk.Rastro.Add(new PosMapa(x, y));
            return mk;
        }
        j.Marcadores.Add(Mk("grupo", "Os heróis", 0.09, 0.80, fixo: false));
        j.Marcadores.Add(Mk("perigo", "Bosque dos Uivos", 0.36, 0.60, leva: lugarBosque.Id));
        j.Marcadores.Add(Mk("cidade", "Pedravelha", 0.63, 0.43, leva: lugarVila.Id));
        lugarVila.Marcadores.Add(Mk("bandeira", "Taverna do Sino Rachado", 0.30, 0.56));
        lugarVila.Marcadores.Add(Mk("perigo", "Capela do Sino", 0.73, 0.26, leva: lugarCripta.Id));
        m.Cena = "jornada";

        // ------------------------------------------------ baú: a aventura em ordem
        void Ev(string titulo, string texto, params string[] opcoes) =>
            m.Bau.Add(new EventoBau { Id = m.NovoId(), Titulo = titulo, Texto = texto, Opcoes = opcoes.ToList() });
        Ev("1. A estrada para Pedravelha",
            "Três dias de estrada. A carta do prefeito de Pedravelha foi curta: \"o sino toca sozinho toda noite, e as pessoas estão sumindo. " +
            "Pagamos bem.\" O sol está baixando quando a trilha entra num bosque de árvores tortas.");
        Ev("2. Uivos no bosque",
            "Um uivo, depois outro, cada vez mais perto. Entre os troncos, dois pares de olhos amarelos acompanham vocês. Eles estão com fome.");
        Ev("3. Chegada em Pedravelha",
            "A vila é pequena e silenciosa demais. Portas fechadas, janelas com tábuas. Só a Taverna do Sino Rachado tem luz. " +
            "Lá dentro, o taverneiro Otávio limpa o mesmo copo há muito tempo e jura que não sabe de nada.");
        Ev("4. O taverneiro mente",
            "Você repara nas botas do Otávio: terra fresca, escura, do tipo que só tem no cemitério atrás da capela. " +
            "Ele disse que não sai da taverna faz uma semana.");
        Ev("5. Uma chave debaixo da mesa",
            "Presa com cera embaixo da mesa do canto tem uma chave de ferro velha, com um sino gravado no cabo. Alguém escondeu isso aqui. " +
            "O que você faz?",
            "Pegar a chave", "Deixar onde está", "Mostrar para o grupo");
        Ev("6. A porta da cripta",
            "Atrás do altar da capela, uma escada desce para o escuro. A chave entra na fechadura da grade e gira sozinha. " +
            "Lá embaixo, o sino começa a tocar, e alguma coisa responde.");
        Ev("7. O Medalhão do Sino",
            "No pescoço do Sineiro, caído, brilha um sino de bronze do tamanho de uma noz. É o badalo que faltava no sino da capela. " +
            "Desde que ele saiu da cripta, a vila está em silêncio. Um silêncio bom.",
            "Ficar com o medalhão", "Devolver para a capela");
        var evMedalhao = m.Bau[^1];
        evMedalhao.ItemTipo = "equipamento"; evMedalhao.ItemId = medalhao.Id; evMedalhao.BotaoItem = 0;
        Ev("8. Epílogo",
            "Na manhã seguinte, as portas de Pedravelha se abrem. O prefeito paga o combinado e o Otávio, envergonhado, conta a verdade: " +
            "ele cavava a cripta atrás do tesouro do Sineiro. Ninguém mais some. E o sino, enfim, fica quieto.");

        // ------------------------------------------------ wiki e diário
        m.Wiki.Add(new Verbete { Id = m.NovoId(), Tipo = "lugar", Nome = "Pedravelha", Texto = "Vila de pedreiros no fundo do vale. Famosa pela capela com o maior sino da região." });
        m.Wiki.Add(new Verbete
        {
            Id = m.NovoId(), Tipo = "npc", Nome = "Otávio, o taverneiro", Texto = "Dono da Taverna do Sino Rachado. Nervoso, gentil, sempre limpando um copo.",
            Segredo = "Anda cavando a cripta embaixo da capela atrás do tesouro do Sineiro. Foi ele quem acordou o morto.",
        });
        m.Wiki.Add(new Verbete
        {
            Id = m.NovoId(), Tipo = "npc", Nome = "O Sineiro", Texto = "O velho que tocava o sino da capela, morto há trinta anos.",
            Segredo = "Foi enterrado com o badalo do sino no pescoço. Quem mexer no túmulo acorda ele.",
        });
        m.Diario.Add(new PaginaDiario { Id = m.NovoId(), Titulo = "Sessão 1: O Sino de Pedravelha", Texto = "O grupo recebeu a carta do prefeito e pegou a estrada para o vale." });

        // ------------------------------------------------ roteiro do mestre (notas)
        // fixada: aparece no painel da sessão enquanto o mestre joga
        var roteiro = Caderno.NovaNota(m, Caderno.Topico(m, "Roteiro"), "O Sino de Pedravelha");
        roteiro.Texto = Roteiro;
        roteiro.Fixada = true;
        MotorCombate.Registrar(m, "narracao", "📜 Aventura de apresentação: O Sino de Pedravelha. Mestre: o roteiro está em Jogar → 🎭 Ao vivo → Minhas anotações → Roteiro (⤢ Expandir abre grande).");
    }

    private const string Roteiro = """
O SINO DE PEDRAVELHA — roteiro do mestre (uns 60 a 90 minutos, 2 a 4 jogadores)

Antes: mande o convite (botão Copiar convite). Cada jogador pega um herói pronto ou cria o seu.

1) ABERTURA (aba 🗺️ Jornada)
   - Abra o 🗝 Baú e dê ▶ em "1. A estrada para Pedravelha", para todos.
   - Arraste o marcador "Os heróis" pela estrada até o Bosque dos Uivos. O rastro fica desenhado.

2) A PRIMEIRA LUTA (ensina o combate)
   - Dê ▶ em "2. Uivos no bosque".
   - Dois cliques no marcador "Bosque dos Uivos" leva todos para dentro. Lá, clique em ⚔️ Ir para o tabuleiro:
     os dois lobos já estão posicionados.
   - Na aba Combate: Iniciar combate. Explique o turno: andar, atacar, skills e Passar.
   - Dica: os lobos derrubam (Mordida que Derruba deixa lento). Use os botões de vantagem quando fizer sentido.

3) PEDRAVELHA (narrativa)
   - Volte para a Jornada (⬑ Voltar), arraste os heróis até Pedravelha e entre (dois cliques).
   - Dê ▶ em "3. Chegada em Pedravelha", para todos.
   - "4. O taverneiro mente": ▶ com Teste secreto de Sabedoria (Percepção), CD 12, para todos.
     Só quem passar vê o segredo. Quem falhar nem fica sabendo.
   - "5. Uma chave debaixo da mesa": ▶ só para quem estiver investigando a taverna.
     Os botões de escolha mostram o que o jogador decidiu. Se pegar a chave, é ela que abre a cripta.

4) A CRIPTA (luta final)
   - Dentro de Pedravelha, entre na "Capela do Sino" (dois cliques). Dê ▶ em "6. A porta da cripta".
   - ⚔️ Ir para o tabuleiro: dois esqueletos e O Sineiro, com óleo derramado no meio da sala.
     Uma magia de fogo no óleo vira um incêndio: mostre isso!
   - O Sineiro tem a Badalada Fúnebre (uma vez): quem estiver perto testa CON ou fica atordoado.

5) FECHAMENTO
   - "7. O Medalhão do Sino" para quem derrubou o Sineiro. Aparece o card do item; quem clicar em
     "Ficar com o medalhão" leva ele direto para a mochila.
   - "8. Epílogo", para todos. Abra o 📊 resumo do combate e anote no Diário.

Quer mudar alguma coisa? Tudo aqui é editável: eventos no Baú, lutas em Bestiário → Encontros,
lugares na Jornada, segredos na Wiki.
""";

    private static List<ObjetoMapa> Objetos(params (string tipo, (int x, int y)[] casas)[] grupos) =>
        grupos.SelectMany(g => g.casas.Select(c => new ObjetoMapa(c.x, c.y, g.tipo))).ToList();

    private static IEnumerable<(int, int)> Linha(int x1, int y1, int x2, int y2)
    {
        for (int x = Math.Min(x1, x2); x <= Math.Max(x1, x2); x++)
            for (int y = Math.Min(y1, y2); y <= Math.Max(y1, y2); y++)
                yield return (x, y);
    }
}

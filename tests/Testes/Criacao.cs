using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Criação de herói, aventura de apresentação, mesas de exemplo e mesas antigas.</summary>
public static class TestesCriacao
{
    public static void Rodar()
    {
        Teste("barreira invisível bloqueia passo e visão como um muro", () =>
        {
            var d = ObjetosMapa.De("barreira");
            Verdade(ObjetosMapa.Valido("barreira") && d.BloqueiaPasso && d.BloqueiaVisao, "a barreira deveria bloquear tudo");
        });
        Teste("aparência guarda só campos conhecidos, aparados e no tamanho certo", () =>
        {
            var a = Aparencia.Limpar(new() { ["raca"] = "  elfa  ", ["cabelo"] = "", ["hack"] = "x", ["detalhe"] = new string('d', 500) });
            Igual("elfa", a["raca"]);
            Verdade(!a.ContainsKey("cabelo") && !a.ContainsKey("hack"), "campo vazio ou desconhecido não deveria ficar");
            Igual(Aparencia.Campos["detalhe"], a["detalhe"].Length);
        });
        Teste("jogador cria o próprio herói: arquétipo, matriz padrão na ordem dele, limite e nome repetido", () =>
        {
            var (m, _) = MesaDoBau();
            m.Arquetipos.Add(new Arquetipo { Id = 70, Nome = "Conjurador", DadoVida = 6, Conjurador = "completo", AtributoMagia = Atributo.Int,
                Resistencias = new() { Atributo.Int, Atributo.Sab }, Prioridade = new() { Atributo.Int, Atributo.Con, Atributo.Des, Atributo.Sab, Atributo.Car, Atributo.For } });
            var ana = m.Jogadores[0];
            var ordem = new List<Atributo> { Atributo.Int, Atributo.Des, Atributo.Con, Atributo.Sab, Atributo.Car, Atributo.For };
            var p = CriacaoHeroi.Criar(m, ana, "Thalia", "Aprendiz fugida da torre", "mago", 70, ordem);
            Verdade(p.JogadorId == 1 && p.CriadoPor == 1 && !p.Npc && p.X == null && p.Level == 1, "não ficou com a Ana / fora do tabuleiro");
            Verdade(p.Dnd.Int == 15 && p.Dnd.Des == 14 && p.Dnd.Con == 13 && p.Dnd.For == 8, $"matriz errada: INT {p.Dnd.Int} DES {p.Dnd.Des}");
            Verdade(p.Dnd.VidaMax == 7 && p.VidaAtual == 7, $"vida d6 + CON(+1) = 7, veio {p.Dnd.VidaMax}");
            Verdade(p.Dnd.Ca == 12 && p.Dnd.Espacos[0] == 2 && p.Dnd.Conjurador == "completo", "CA/espaços do conjurador");
            try { CriacaoHeroi.Criar(m, ana, "thalia", null, null, null, null); throw new Exception("aceitou nome repetido"); } catch (RegraException) { }
            CriacaoHeroi.Criar(m, ana, "Segunda", null, "ladino", null, null);
            try { CriacaoHeroi.Criar(m, ana, "Terceira", null, null, null, null); throw new Exception("passou do limite"); } catch (RegraException) { }
            m.JogadoresCriam = false;
            try { CriacaoHeroi.Criar(m, m.Jogadores[1], "Do Beto", null, null, null, null); throw new Exception("criou com a criação fechada"); } catch (RegraException) { }
        });
        Teste("herói que cai na própria vez não trava o combate", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            var h = m.Personagem(10)!;
            h.VidaAtual = 0;                                   // caiu no meio do turno (oportunidade, a própria área...)
            motor.ConferirVez(m);
            Verdade(m.Combate!.AtualId == 11, "a vez deveria ter passado para o vilão");
            Verdade(m.Log.Any(l => l.Texto.Contains("caiu na própria vez")), "faltou o aviso na crônica");
            // e passar a vez de quem está caído também funciona (mesa que ficou travada antes da correção)
            Ordem(m, motor, 10, 11); h.VidaAtual = 0;
            motor.Passar(m, 10);
            Verdade(m.Combate.AtualId == 11, "Passar com o herói caído não andou");
        });
        Teste("aventura de apresentação: lugares, lutas e baú ligados entre si", () =>
        {
            var m = new Mesa();
            Exemplos.Preencher(m); Exemplos.ParaDnd(m); Apresentacao.Montar(m);
            Verdade(m.Personagens.All(p => !p.Npc) && m.Personagens.Count == 4, "a mesa começa só com os 4 heróis");
            var j = m.Jornada;
            Verdade(j.Todos().SelectMany(x => x.Marcadores).Where(x => x.LevaA != null).All(x => j.Lugar(x.LevaA!.Value) != null), "marcador leva a um lugar que não existe");
            foreach (var l in j.Lugares.Where(l => l.TabuleiroTipo == "encontro"))
            {
                var e = m.Encontros.FirstOrDefault(x => x.Id == l.TabuleiroId);
                Verdade(e != null && e.Inimigos.Count > 0, $"{l.Nome} sem luta");
                Verdade(e!.Inimigos.All(i => e.Mapa.Dentro(i.X!.Value, i.Y!.Value) && !e.Mapa.Bloqueado(i.X.Value, i.Y.Value)), $"inimigo em cima de parede em {e.Nome}");
                Verdade(m.Personagens.All(h => !e.Mapa.Bloqueado(h.X!.Value, h.Y!.Value)), $"herói nasceria em cima de algo em {e.Nome}");
            }
            Verdade(m.Bau.Count == 8 && m.Bau.Any(b => b.Opcoes.Count == 3), "baú incompleto");
            Verdade(m.Topicos.SelectMany(t => t.Notas).Count(n => n.Fixada) == 1, "o roteiro deveria vir fixado para o painel da sessão");
            Verdade(m.Skills.Any(s => s.Nome == "Badalada Fúnebre") && m.Equipamentos.Any(e => e.Nome == "Medalhão do Sino"), "faltou o chefe ou o item");
            Verdade(m.Bau.Single(b => b.ItemId != null) is { BotaoItem: 0 } ev7 && m.Equipamento(ev7.ItemId!.Value)!.Nome == "Medalhão do Sino", "o medalhão não virou card no baú");
            // mesa limpa
            var l2 = new Mesa(); Exemplos.Preencher(l2); Exemplos.ParaDnd(l2); Exemplos.Limpar(l2);
            Verdade(l2.Personagens.Count == 0 && l2.Wiki.Count == 0 && l2.Encontros.Count == 0 && l2.Mapa.Obstaculos.Count == 0, "mesa limpa veio com história");
            Verdade(l2.Skills.Count > 20 && l2.Modelos.Count >= 7 && l2.Consumiveis.Count > 0 && l2.Arquetipos.Count == 4, "mesa limpa veio pelada demais");
            Verdade(l2.Skills.All(s => s.Nome != "Badalada Fúnebre") && l2.Modelos.All(x => x.Nome != "O Sineiro"), "mesa limpa trouxe coisa da aventura");
            Verdade(l2.Skills.Any(s => s.NaCriacao) && l2.Modelos.All(x => x.ArmaId == null || l2.Equipamentos.Any(e => e.Id == x.ArmaId)), "catálogo da mesa limpa quebrado");
            Verdade(l2.Arquetipos.All(a => a.ArmaId == null || l2.Equipamentos.Any(e => e.Id == a.ArmaId)), "arquétipo aponta para arma apagada");
        });
        Teste("criação: equipamento e skills só do que está liberado; estilo próprio espera o mestre aprovar", () =>
        {
            var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
            m.Jogadores.Add(new Jogador { Id = 900, Nome = "Joana" });
            var j = m.Jogadores.Last();
            int Eq(string n) => m.Equipamentos.First(e => e.Nome == n).Id;
            int Sk(string n) => m.Skills.First(s => s.Nome == n).Id;
            // guerreiro com cajado, duas habilidades; arma de duas mãos derruba o escudo
            var p = CriacaoHeroi.Criar(m, j, "Brutus", null, "guerreiro", m.Arquetipos.First(a => a.Nome == "Combatente").Id, null,
                new CriacaoHeroi.Escolhas(Eq("Cajado de Freixo"), Eq("Cota de Malha"), Eq("Escudo de Carvalho"), new() { Sk("Golpe Poderoso"), Sk("Ímpeto") }));
            Verdade(p.ArmaId == Eq("Cajado de Freixo") && p.SecundariaId == Eq("Escudo de Carvalho") && p.SkillIds.Count == 2, "não guardou as escolhas");
            // magia de espaço não vai para quem não conjura; skill de monstro não está liberada
            try { CriacaoHeroi.Criar(m, j, "Teste", null, null, m.Arquetipos.First(a => a.Nome == "Combatente").Id, null, new(null, null, null, new() { Sk("Mísseis Mágicos") })); throw new Exception("combatente pegou magia de espaço"); } catch (RegraException) { }
            try { CriacaoHeroi.Criar(m, j, "Teste", null, null, null, null, new(null, null, null, new() { Sk("Fuga Ágil") })); throw new Exception("pegou skill de monstro"); } catch (RegraException) { }
            try { CriacaoHeroi.Criar(m, j, "Teste", null, null, null, null, new(Eq("Mordida"), null, null, null)); throw new Exception("pegou a mordida do lobo"); } catch (RegraException) { }
            // estilo próprio: nasce básico, o mestre aprova e o herói passa a usar
            m.Personagens.RemoveAll(x => x.CriadoPor == 900);
            var estilo = new Arquetipo { Nome = "Bardo da Lâmina", DadoVida = 10, Conjurador = "completo", AtributoMagia = Atributo.Car, Resistencias = new() { Atributo.Des, Atributo.Car },
                Prioridade = new() { Atributo.Car, Atributo.Des, Atributo.Con, Atributo.Sab, Atributo.Int, Atributo.For } };
            var b = CriacaoHeroi.Criar(m, j, "Lírio", null, "ladino", null, null, null, estilo);
            Verdade(b.Dnd.DadoVida == 8 && b.Dnd.Conjurador == "nenhum" && b.Dnd.Car == 15, "antes da aprovação devia ser o básico, com a ordem do estilo");
            var prop = m.Arquetipos.Single(a => a.Proposta);
            Verdade(prop.PropostaPor == 900 && prop.PropostaPara == b.Id, "proposta sem dono");
            CriacaoHeroi.AprovarEstilo(m, prop);
            Verdade(!prop.Proposta && b.Dnd.DadoVida == 10 && b.Dnd.Conjurador == "completo" && b.Dnd.Espacos[0] == 2 && b.VidaAtual == 10 + 1, $"não aplicou: d{b.Dnd.DadoVida} vida {b.VidaAtual}");
        });
        Teste("Ímpeto: golpe extra com a arma equipada, na ação bônus, e acompanha a troca de arma", () =>
        {
            var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
            m.Skills.Add(new Skill { Id = 5, Nome = "Ímpeto", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Formato = FormatoArea.Alvo,
                Alcance = 1, Quantidade = 1, Faces = 1, Atributo = Atributo.Int, Uso = "bonus", UsosPorDescanso = 1, SomaModificador = true, UsaArma = true,
                Afeta = AlvoPermitido.Inimigos, Teste = "ataque" });
            var h = m.Personagem(10)!; h.SkillIds.Add(5);
            m.Personagem(11)!.Dnd.VidaMax = 200; m.Personagem(11)!.VidaAtual = 200;
            // arco de alcance 8 na mão: o Ímpeto mira longe e rola o dado do arco
            m.Equipamentos.Add(new Equipamento { Id = 6, Nome = "Arco", Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 6, Alcance = 8, Atributo = Atributo.Des });
            h.ArmaId = 6; m.Personagem(11)!.X = 6;
            motor.Atacar(m, 10, new(6, 1));                  // ação
            m.Combate!.Estado(10).ProximaRolagem = "vantagem";
            motor.UsarSkill(m, 10, 5, new(6, 1));           // ação bônus, a 6 casas: só dá porque o arco alcança
            var e = m.Combate.Estado(10);
            Verdade(e.AcaoUsada && e.BonusUsada, "não gastou a ação bônus");
            var t = m.Log.Last(l => l.Tipo == "acao");
            Verdade(t.Texto.Contains("com [Arco]"), t.Texto);
            Verdade(t.Rolagens.Any(r => r.Rotulo.StartsWith("Dano") && r.Faces == 6), "não rolou o d6 do arco");
            try { motor.Passar(m, 10); motor.Passar(m, 11); motor.UsarSkill(m, 10, 5, new(6, 1)); throw new Exception("usou duas vezes"); } catch (RegraException) { }
        });
        Teste("mesa de exemplo vem com consumíveis, bestiário, diário e jornada", () =>
        {
            var m = new Mesa(); Exemplos.Preencher(m);
            Verdade(m.Consumiveis.Count >= 4 && m.Modelos.Count >= 2 && m.Diario.Count == 1 && m.Jornada.Marcadores.Count == 1, "faltou conteúdo");
            Verdade(m.Personagens.Where(p => !p.Npc).All(p => p.Inventario.Count > 0), "herói sem mochila");
        });
        Teste("mesa antiga do Legado vira D&D ao carregar (combate pela metade encerra, mapa cresce)", () =>
        {
            var json = "{\"id\":\"velha\",\"nome\":\"Velha\",\"mapa\":{\"largura\":10,\"altura\":8},\"combate\":{\"ativo\":true}," +
                       "\"personagens\":[{\"id\":1,\"nome\":\"Antigo\",\"for\":5,\"paAtual\":3,\"vidaAtual\":2,\"dnd\":{\"vidaMax\":18}}]}";
            var m = System.Text.Json.JsonSerializer.Deserialize<Mesa>(json, RpgTabuleiro.Infra.MesaStore.Json)!;
            Igual(Sistemas.Legado, m.Sistema, "arquivo sem sistema é do Legado:");
            Verdade(RegrasDnd.ConverterLegado(m), "não converteu");
            Igual(Sistemas.Dnd, m.Sistema);
            Verdade(m.Combate!.Ativo == false, "o combate antigo deveria encerrar");
            Igual(18, m.Personagens[0].VidaAtual, "vida cheia pela ficha D&D:");
            Verdade(m.Mapa.Largura >= RegrasDnd.MapaLarguraMin && m.Mapa.Altura >= RegrasDnd.MapaAlturaMin, "mapa não cresceu");
            Verdade(!RegrasDnd.ConverterLegado(m), "converteu duas vezes");
        });
    }
}

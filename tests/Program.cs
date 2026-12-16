using RpgTabuleiro.Dominio;

// ===========================================================
//  Testes do motor de regras.  Rode com:  dotnet run
//  Cada Teste(...) é independente. Se algo quebrar depois de
//  mexer em Regras.cs, o nome do teste diz o que mudou.
// ===========================================================

int ok = 0, falhas = 0;
void Teste(string nome, Action corpo)
{
    try { corpo(); ok++; Console.WriteLine($"  ✔ {nome}"); }
    catch (Exception ex) { falhas++; Console.WriteLine($"  ✘ {nome}\n      {ex.Message}"); }
}
void Igual<T>(T esperado, T obtido, string? msg = null)
{
    if (!EqualityComparer<T>.Default.Equals(esperado, obtido))
        throw new Exception($"{msg} esperado {esperado}, veio {obtido}");
}
void Verdade(bool cond, string msg) { if (!cond) throw new Exception(msg); }

Mapa MapaVazio(int l = 10, int a = 10) => new() { Largura = l, Altura = a };
var nada = new HashSet<Pos>();

Console.WriteLine("\nGrade");
Teste("distância reta", () => Igual(3, Grade.Distancia(0, 0, 3, 0)));
Teste("1 diagonal custa 1", () => Igual(1, Grade.Distancia(0, 0, 1, 1)));
Teste("2 diagonais custam 3 (alternada)", () => Igual(3, Grade.Distancia(0, 0, 2, 2)));
Teste("4 diagonais custam 6", () => Igual(6, Grade.Distancia(0, 0, 4, 4)));
Teste("caminho diagonal tem o mesmo custo da distância", () =>
    Igual(3, Grade.MenorCaminho(MapaVazio(), new(0, 0), new(2, 2), nada, nada)!.Custo));
Teste("caminho contorna parede", () =>
{
    var m = MapaVazio();
    for (int y = 0; y < 4; y++) m.Obstaculos.Add(new(2, y));
    var c = Grade.MenorCaminho(m, new(0, 0), new(4, 0), nada, nada)!;
    Verdade(c.Custo > 4, $"custo {c.Custo} deveria ser maior que a reta");
    Verdade(c.Passos.All(p => !m.Bloqueado(p.X, p.Y)), "passou por dentro da parede");
});
Teste("não corta quina de obstáculo", () =>
{
    var m = MapaVazio();
    m.Obstaculos.Add(new(1, 0));
    var c = Grade.MenorCaminho(m, new(0, 0), new(1, 1), nada, nada)!;
    Igual(2, c.Custo, "diagonal colada na quina");
});
Teste("inimigo bloqueia passagem", () =>
{
    var m = MapaVazio(5, 1);
    Igual(null, Grade.MenorCaminho(m, new(0, 0), new(4, 0), new HashSet<Pos> { new(2, 0) }, new HashSet<Pos> { new(2, 0) }));
});
Teste("não para em cima de ninguém", () =>
    Igual(null, Grade.MenorCaminho(MapaVazio(), new(0, 0), new(3, 3), nada, new HashSet<Pos> { new(3, 3) })));
Teste("parede bloqueia visão", () =>
{
    var m = MapaVazio(); m.Obstaculos.Add(new(2, 0));
    Verdade(!Grade.LinhaDeVisao(m, new(0, 0), new(4, 0)), "deveria bloquear");
    Verdade(Grade.LinhaDeVisao(m, new(0, 1), new(4, 1)), "linha de baixo deveria estar livre");
});
Teste("explosão raio 1 = 9 casas", () =>
    Igual(9, Grade.Area(MapaVazio(), new Skill { Formato = FormatoArea.Raio, TamanhoArea = 1 }, new(0, 0), new(5, 5)).Count));
Teste("explosão não atravessa parede", () =>
{
    var m = MapaVazio(); m.Obstaculos.Add(new(5, 4));
    var area = Grade.Area(m, new Skill { Formato = FormatoArea.Raio, TamanhoArea = 2 }, new(0, 0), new(5, 5));
    Verdade(!area.Contains(new(5, 3)), "casa atrás da parede não deveria ser atingida");
});
Teste("linha tem o comprimento do alcance", () =>
{
    var area = Grade.Area(MapaVazio(20, 5), new Skill { Formato = FormatoArea.Linha, Alcance = 6 }, new(0, 2), new(1, 2));
    Igual(6, area.Count); Igual(new Pos(6, 2), area.Last());
});
Teste("linha para na parede", () =>
{
    var m = MapaVazio(20, 5); m.Obstaculos.Add(new(4, 2));
    Igual(3, Grade.Area(m, new Skill { Formato = FormatoArea.Linha, Alcance = 6 }, new(0, 2), new(1, 2)).Count);
});
Teste("linha mirada torta vira diagonal reta", () =>
{
    // mirou em (3,1): mais perto da diagonal do que do reto? não: arredonda para a direção mais próxima
    var area = Grade.Area(MapaVazio(), new Skill { Formato = FormatoArea.Linha, Alcance = 4 }, new(0, 0), new(5, 4));
    Verdade(area.All(c => c.X == c.Y), "a linha entortou: " + string.Join(" ", area));
    Igual(new Pos(3, 3), area.Last(), "diagonal com alcance 4 (diagonal alternada)");
});
Teste("linha mirada quase reta fica reta", () =>
{
    var area = Grade.Area(MapaVazio(), new Skill { Formato = FormatoArea.Linha, Alcance = 5 }, new(0, 5), new(6, 3));
    Verdade(area.All(c => c.Y == 5), "deveria seguir reto para a direita");
    Igual(5, area.Count);
});
Teste("cerca e buraco bloqueiam passo, não visão", () =>
{
    var m = MapaVazio(); m.Obstaculos.Add(new(2, 0, "cerca")); m.Obstaculos.Add(new(2, 1, "buraco"));
    Verdade(m.Bloqueado(2, 0) && m.Bloqueado(2, 1), "deveria bloquear passo");
    Verdade(Grade.LinhaDeVisao(m, new(0, 0), new(4, 0)) && Grade.LinhaDeVisao(m, new(0, 1), new(4, 1)), "deveria dar para ver");
});
Teste("arbusto deixa passar mas esconde", () =>
{
    var m = MapaVazio(); m.Obstaculos.Add(new(2, 0, "arbusto"));
    Verdade(!m.Bloqueado(2, 0), "deveria dar para entrar");
    Verdade(!Grade.LinhaDeVisao(m, new(0, 0), new(4, 0)), "deveria esconder");
});
Teste("hitbox desenhada gira para onde a mira aponta", () =>
{
    // um "L": 2 casas para a frente e 1 para o lado direito na ponta
    var s = new Skill { Formato = FormatoArea.Livre, Hitbox = new() { new(0, -1), new(0, -2), new(1, -2) } };
    var o = new Pos(5, 5);
    var cima = Grade.Area(MapaVazio(), s, o, new(5, 1));
    Verdade(cima.Contains(new(5, 4)) && cima.Contains(new(5, 3)) && cima.Contains(new(6, 3)), "cima: " + string.Join(" ", cima));
    var direita = Grade.Area(MapaVazio(), s, o, new(9, 6));
    Verdade(direita.Contains(new(6, 5)) && direita.Contains(new(7, 5)) && direita.Contains(new(7, 6)), "direita: " + string.Join(" ", direita));
    var baixo = Grade.Area(MapaVazio(), s, o, new(5, 9));
    Verdade(baixo.Contains(new(5, 6)) && baixo.Contains(new(5, 7)) && baixo.Contains(new(4, 7)), "baixo: " + string.Join(" ", baixo));
    var esquerda = Grade.Area(MapaVazio(), s, o, new(1, 5));
    Verdade(esquerda.Contains(new(4, 5)) && esquerda.Contains(new(3, 5)) && esquerda.Contains(new(3, 4)), "esquerda: " + string.Join(" ", esquerda));
});
Teste("hitbox não atravessa pedra", () =>
{
    var m = MapaVazio(); m.Obstaculos.Add(new(5, 4));
    var s = new Skill { Formato = FormatoArea.Livre, Hitbox = new() { new(0, -1), new(0, -2) } };
    var a = Grade.Area(m, s, new(5, 5), new(5, 1));
    Igual(0, a.Count, "atrás da pedra não pega:");
});
Teste("cone só pra frente", () =>
{
    var area = Grade.Area(MapaVazio(), new Skill { Formato = FormatoArea.Cone, TamanhoArea = 3 }, new(5, 5), new(6, 5));
    Verdade(area.Count >= 6, $"cone pequeno demais ({area.Count})");
    Verdade(area.All(c => c.X > 5), "cone atingiu atrás ou do lado");
});
Teste("mira fora de alcance é recusada", () =>
    Verdade(Grade.ValidarMira(MapaVazio(), new Skill { Formato = FormatoArea.Alvo, Alcance = 2 }, new(0, 0), new(5, 0)) != null, "aceitou"));

Console.WriteLine("\nDados");
Teste("rolagem nunca fica abaixo do piso", () =>
{
    var d = new Dados(new Random(1));
    for (int i = 0; i < 2000; i++)
    {
        var r = d.Rolar(3, 6, 0, piso: 3);
        Verdade(r.Finais.All(f => f >= 3 && f <= 6), "valor fora do intervalo");
        Verdade(r.Naturais.All(n => n >= 1 && n <= 6), "dado natural fora do intervalo");
    }
});
Teste("crítico = todos os dados no máximo", () =>
{
    var r = new Rolagem { Faces = 4, Naturais = new() { 4, 4 }, Finais = new() { 4, 4 } };
    Verdade(r.Critico, "não marcou crítico");
    r.Naturais[1] = 3; Verdade(!r.Critico, "marcou crítico errado");
});
Teste("ler expressão de dado", () =>
{
    Igual((2, 6, 3), Dados.Interpretar("2d6+3")!.Value);
    Igual((1, 20, 0), Dados.Interpretar("d20")!.Value);
    Igual((3, 4, -1), Dados.Interpretar(" 3d4 - 1 ")!.Value);
    Igual(null, Dados.Interpretar("banana"));
});

Console.WriteLine("\nCombate");
// Herói (10) colado no Vilão (11, CA 1: só o 1 natural erra). A vez é do Herói.
(Mesa m, MotorCombate motor) Duelo(int seed = 7)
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
void Ordem(Mesa m, MotorCombate motor, params int[] ids)
{
    var c = m.Combate!;
    c.Ordem = ids.ToList();
    c.Indice = 0;
    var e = c.Estado(ids[0]);
    e.AcaoUsada = e.BonusUsada = false;
    e.MovimentoRestante = Regras.Movimento(m.Personagem(ids[0])!, m);
}
// Ataque com vantagem (só dois 1 naturais erram) para o teste não depender da sorte.
void Acertar(Mesa m, MotorCombate motor, int quem, Pos alvo)
{
    m.Combate!.Estado(quem).ProximaRolagem = "vantagem";
    motor.Atacar(m, quem, alvo);
}
Teste("não age fora da vez", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    try { motor.Passar(m, 11); throw new Exception("deixou"); } catch (RegraException) { }
});
Teste("passar turno avança e vira a rodada", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    int rodada = m.Combate!.Rodada;
    motor.Passar(m, 10); Igual(11, m.Combate.AtualId);
    motor.Passar(m, 11); Igual(10, m.Combate.AtualId); Igual(rodada + 1, m.Combate.Rodada);
});
Teste("vitória quando o último inimigo cai", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    m.Personagem(11)!.VidaAtual = 1;
    Acertar(m, motor, 10, new(1, 1));
    Verdade(!m.Combate!.Ativo, "combate deveria ter acabado");
    Verdade(m.Log.Any(l => l.Tipo == "vitoria"), "faltou o log de vitória");
});
Teste("explosão atinge vários e o log mostra cada um", () =>
{
    var m = new Mesa { Mapa = MapaVazio(8, 5), Sistema = Sistemas.Dnd, ProximoId = 100 };
    m.Skills.Add(new Skill { Id = 1, Nome = "Bola", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Formato = FormatoArea.Raio, TamanhoArea = 1, Alcance = 5,
        Quantidade = 2, Faces = 6, Atributo = Atributo.Int, Afeta = AlvoPermitido.Todos, Teste = "resistencia", Resistencia = Atributo.Des });
    m.Personagens.Add(new Personagem { Id = 10, Nome = "Maga", X = 0, Y = 2, SkillIds = new() { 1 }, Dnd = new FichaDnd { Int = 16, VidaMax = 10 } });
    m.Personagens.Add(new Personagem { Id = 11, Nome = "Gob A", Npc = true, X = 4, Y = 2, Dnd = new FichaDnd { VidaMax = 30 } });
    m.Personagens.Add(new Personagem { Id = 12, Nome = "Gob B", Npc = true, X = 5, Y = 3, Dnd = new FichaDnd { VidaMax = 30 } });
    m.Personagens.Add(new Personagem { Id = 13, Nome = "Longe", Npc = true, X = 7, Y = 0, Dnd = new FichaDnd { VidaMax = 30 } });
    foreach (var p in m.Personagens) p.VidaAtual = Regras.VidaMax(p, m);
    var motor = new MotorCombate(new Dados(new Random(3)));
    motor.Iniciar(m); Ordem(m, motor, 10, 11, 12, 13);
    motor.UsarSkill(m, 10, 1, new(4, 2));
    var t = m.Log.Last(l => l.Tipo == "acao").Texto;
    if (Environment.GetEnvironmentVariable("MOSTRAR") == "1") Console.WriteLine(t);
    Verdade(t.Contains("Gob A") && t.Contains("Gob B") && !t.Contains("Longe"), t);
    Verdade(m.Personagem(13)!.VidaAtual == Regras.VidaMax(m.Personagem(13)!, m), "atingiu quem estava fora da área");
});

Console.WriteLine("\nCondições, superfícies, XP e itens");
(Mesa m, MotorCombate motor) Arena(int seed = 5)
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
Teste("veneno tira vida no começo do turno", () =>
{
    var (m, motor) = Arena();
    var v = m.Personagem(11)!; int antes = v.VidaAtual;
    motor.AplicarCondicao(m, v, "envenenado");
    motor.Passar(m, 10);              // vez do vilão: veneno age
    Verdade(v.VidaAtual < antes, "não perdeu vida");
    Verdade(m.Log.Any(l => l.Tipo == "efeito" && l.Texto.Contains("Envenenado")), "faltou o log do veneno");
});
Teste("atordoado perde a vez", () =>
{
    var (m, motor) = Arena();
    motor.AplicarCondicao(m, m.Personagem(11)!, "atordoado");
    motor.Passar(m, 10);
    Igual(12, m.Combate!.AtualId, "deveria ter pulado o Vilão:");
});
Teste("fogo em cima de óleo explode", () =>
{
    var (m, motor) = Arena();
    m.Mapa.Superficies.Add(new Superficie { X = 5, Y = 2, Tipo = "oleo" });
    int antes = m.Personagem(11)!.VidaAtual;
    motor.EfeitosDeArea(m, "fogo", "", "", new() { new(5, 2) }, new());
    Igual("fogo", m.Mapa.SuperficieEm(5, 2)!.Tipo);
    Verdade(m.Personagem(11)!.VidaAtual < antes, "a explosão não machucou");
});
Teste("gelo em cima de água congela quem está nela", () =>
{
    var (m, motor) = Arena();
    m.Mapa.Superficies.Add(new Superficie { X = 5, Y = 2, Tipo = "agua" });
    motor.EfeitosDeArea(m, "gelo", "", "", new() { new(5, 2) }, new());
    Igual("gelo", m.Mapa.SuperficieEm(5, 2)!.Tipo);
    Verdade(m.Combate!.Estado(11).Condicoes.Any(c => c.Tipo == "congelado"), "não congelou");
});
Teste("fogo queima arbusto e gelo congela o lago", () =>
{
    var (m, motor) = Arena();
    m.Mapa.Obstaculos.Add(new(6, 0, "arbusto")); m.Mapa.Obstaculos.Add(new(7, 0, "agua"));
    motor.EfeitosDeArea(m, "fogo", "", "", new() { new(6, 0) }, new());
    motor.EfeitosDeArea(m, "gelo", "", "", new() { new(7, 0) }, new());
    Verdade(m.Mapa.ObjetoEm(6, 0) == null && m.Mapa.SuperficieEm(6, 0)?.Tipo == "fogo", "arbusto não queimou");
    Verdade(m.Mapa.ObjetoEm(7, 0) == null && !m.Mapa.Bloqueado(7, 0) && m.Mapa.SuperficieEm(7, 0)?.Tipo == "gelo", "lago não congelou");
});
Teste("mesa antiga com obstáculo {x,y} vira pedra", () =>
{
    var mapa = System.Text.Json.JsonSerializer.Deserialize<Mapa>("{\"obstaculos\":[{\"x\":1,\"y\":2}]}", RpgTabuleiro.Infra.MesaStore.Json)!;
    Igual("pedra", mapa.Obstaculos[0].Tipo); Verdade(mapa.Bloqueado(1, 2), "não bloqueou");
});
Teste("skill escolhe quantas rodadas a superfície fica", () =>
{
    var (m, motor) = Arena();
    motor.EfeitosDeArea(m, "", "", "oleo", new() { new(4, 0) }, new(), 2);
    Igual(2, m.Mapa.SuperficieEm(4, 0)!.Rodadas, "óleo com duração:");
    motor.EfeitosDeArea(m, "", "", "oleo", new() { new(4, 1) }, new());
    Igual(-1, m.Mapa.SuperficieEm(4, 1)!.Rodadas, "sem duração fica o padrão:");
});
Teste("fogo no chão se apaga depois de algumas rodadas", () =>
{
    var (m, motor) = Arena();
    m.Mapa.Superficies.Add(new Superficie { X = 3, Y = 0, Tipo = "fogo", Rodadas = 2 });
    for (int i = 0; i < 9 && m.Mapa.Superficies.Count > 0; i++) motor.Passar(m, m.Combate!.AtualId!.Value);
    Igual(0, m.Mapa.Superficies.Count, "o fogo continua:");
});
Teste("XP suficiente sobe de nível", () =>
{
    var (m, motor) = Arena();
    var h = m.Personagem(10)!;
    motor.DarXp(m, h, 150);
    Igual(2, h.Level); Igual(50, h.Xp);
});
Teste("derrotar NPC dá XP para os heróis (mais pelo nível dele)", () =>
{
    var (m, motor) = Arena();
    m.Personagem(11)!.VidaAtual = 1;
    m.Personagem(11)!.X = 1;
    Acertar(m, motor, 10, new(1, 2));
    Verdade(m.Personagem(10)!.Xp > 0 || m.Personagem(10)!.Level > 1, "não ganhou XP");
    Verdade(Regras.XpDe(new Personagem { Npc = true, Level = 4 }) > Regras.XpDe(new Personagem { Npc = true, Level = 1 }), "nível maior vale mais");
});
Teste("poção cura e some da mochila", () =>
{
    var (m, motor) = Arena();
    m.Consumiveis.Add(new Consumivel { Id = 50, Nome = "Poção", Efeito = "Cura", Quantidade = 2, Faces = 6 });
    var h = m.Personagem(10)!;
    h.Inventario.Add(new ItemInventario { Id = 60, Tipo = "consumivel", RefId = 50, Quantidade = 1 });
    h.VidaAtual = 5;
    motor.UsarItem(m, 10, 60, null);
    Verdade(h.VidaAtual > 5, "não curou");
    Igual(0, h.Inventario.Count, "o item continua na mochila:");
});
Teste("jogador não vê rolagem secreta, segredo da wiki nem NPC na névoa", () =>
{
    var (m, _) = Arena();
    m.Log.Add(new EntradaLog { Id = 999, Texto = "rolagem-secreta-xyz", Privado = true });
    m.Wiki.Add(new Verbete { Id = 998, Nome = "X", Segredo = "o vilão é o padre", Visivel = true });
    m.Wiki.Add(new Verbete { Id = 997, Nome = "Escondido", Visivel = false });
    m.Mapa.Nevoa = true; m.Mapa.Reveladas.Add(new Pos(0, 2));
    m.Mapa.NevoaDensidade = "forte"; // 4 casas
    var opts = new System.Text.Json.JsonSerializerOptions(RpgTabuleiro.Infra.MesaStore.Json) { Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping };
    var json = System.Text.Json.JsonSerializer.Serialize(RpgTabuleiro.Infra.Visao.Para(m, false, 1), opts);
    Verdade(!json.Contains("rolagem-secreta-xyz") && !json.Contains("o vilão é o padre") && !json.Contains("Escondido"), "vazou segredo");
    Verdade(!json.Contains("\"Vilão\""), "NPC na névoa apareceu");
    var mestre = System.Text.Json.JsonSerializer.Serialize(RpgTabuleiro.Infra.Visao.Para(m, true, null), opts);
    Verdade(mestre.Contains("o vilão é o padre") && mestre.Contains("\"Vilão\""), "o mestre deveria ver tudo");
});
Teste("névoa de guerra: alcance pela densidade, o grupo divide a vista, a parede tapa e a névoa volta", () =>
{
    var m = new Mesa { Mapa = new Mapa { Largura = 30, Altura = 5, Nevoa = true, NevoaDensidade = "forte" } };
    m.Personagens.Add(new Personagem { Id = 1, Nome = "Bram", X = 0, Y = 2, VidaAtual = 10 });
    m.Personagens.Add(new Personagem { Id = 4, Nome = "Lyra", X = 20, Y = 2, VidaAtual = 10 });
    m.Personagens.Add(new Personagem { Id = 2, Nome = "Lobo", Npc = true, X = 6, Y = 2, VidaAtual = 5 });
    m.Personagens.Add(new Personagem { Id = 3, Nome = "Ogro", Npc = true, X = 24, Y = 2, VidaAtual = 5 });
    var v = NevoaGuerra.Visiveis(m);
    Verdade(v.Contains(new Pos(4, 2)) && !v.Contains(new Pos(5, 2)), "forte deveria ver 4 casas");
    Verdade(v.Contains(new Pos(24, 2)), "a vista da Lyra não foi dividida com o grupo");
    m.Mapa.NevoaDensidade = "media";
    Verdade(NevoaGuerra.Visiveis(m).Contains(new Pos(6, 2)) && !NevoaGuerra.Visiveis(m).Contains(new Pos(7, 2)), "média deveria ver 6");
    m.Mapa.NevoaDensidade = "fraca";
    Verdade(NevoaGuerra.Visiveis(m).Contains(new Pos(8, 2)) && !NevoaGuerra.Visiveis(m).Contains(new Pos(9, 2)), "fraca deveria ver 8");
    m.Mapa.NevoaDensidade = "densa"; // nome antigo
    Verdade(NevoaGuerra.Alcance(m.Mapa.NevoaDensidade) == 4, "o nome antigo não virou forte");
    // parede entre o Bram e o lobo
    m.Mapa.NevoaDensidade = "media";
    m.Mapa.Obstaculos.Add(new ObjetoMapa(2, 2, "muro"));
    v = NevoaGuerra.Visiveis(m);
    Verdade(v.Contains(new Pos(2, 2)) && !v.Contains(new Pos(3, 2)), "a parede não tapou a vista");
    m.Mapa.Obstaculos.Clear();
    var opts = new System.Text.Json.JsonSerializerOptions(RpgTabuleiro.Infra.MesaStore.Json);
    string Jogador() => System.Text.Json.JsonSerializer.Serialize(RpgTabuleiro.Infra.Visao.Para(m, false, 1), opts);
    Verdade(Jogador().Contains("\"Lobo\"") && Jogador().Contains("\"Ogro\""), "jogador deveria ver o lobo e o ogro");
    // o Bram vai embora: a névoa volta onde ele estava
    m.Personagem(1)!.X = 15;
    Verdade(!Jogador().Contains("\"Lobo\"") && !NevoaGuerra.Visiveis(m).Contains(new Pos(0, 2)), "a névoa não voltou");
    // revelado pelo mestre fica sempre à vista
    m.Mapa.Reveladas.Add(new Pos(6, 2));
    Verdade(Jogador().Contains("\"Lobo\""), "a casa revelada pelo mestre não mostrou o lobo");
    // herói caído não enxerga
    foreach (var h in m.Personagens.Where(p => !p.Npc)) h.VidaAtual = 0;
    Verdade(NevoaGuerra.Visiveis(m).Count == 1, "herói caído ainda enxerga");
});
Teste("imagem de item só aceita envio de item da mesa", () =>
{
    Verdade(RpgTabuleiro.Api.Endpoints.ImagemDeItem("/uploads/abc/itens/e1-x.png") == "/uploads/abc/itens/e1-x.png", "recusou imagem de item válida");
    Verdade(RpgTabuleiro.Api.Endpoints.ImagemDeItem("https://outro.site/x.png") == null, "aceitou imagem de fora");
    Verdade(RpgTabuleiro.Api.Endpoints.ImagemDeItem("/uploads/abc/bonecos/x.png") == null, "aceitou imagem que não é de item");
    Verdade(RpgTabuleiro.Api.Endpoints.ImagemDeItem("/uploads/../../etc/itens/x") == null, "aceitou caminho com ..");
});
Teste("caderno: anotações antigas viram nota, tópico é criado uma vez e a nota acha o tópico", () =>
{
    var m = new Mesa { NotasMestre = "o vilão é o prefeito" };
    Caderno.Migrar(m);
    Verdade(m.NotasMestre == "" && m.Topicos.Count == 1 && m.Topicos[0].Nome == "Geral", "não criou o tópico Geral");
    Verdade(m.Topicos[0].Notas.Single().Texto == "o vilão é o prefeito", "perdeu o texto antigo");
    Caderno.Migrar(m);
    Verdade(m.Topicos[0].Notas.Count == 1, "migrou duas vezes");
    var t = Caderno.Topico(m, "geral");
    Verdade(m.Topicos.Count == 1 && t == m.Topicos[0], "criou tópico repetido");
    var n = Caderno.NovaNota(m, Caderno.Topico(m, "Sessões"), "   ");
    Verdade(n.Titulo == "Nova nota", "título vazio");
    Verdade(Caderno.Achar(m, n.Id).topico.Nome == "Sessões", "não achou o tópico da nota");
    Verdade(Caderno.Titulo(new string('x', 200), "") .Length == Caderno.MaxTitulo, "título sem limite");
    var vazia = new Mesa(); Caderno.Migrar(vazia);
    Verdade(vazia.Topicos.Count == 0, "criou tópico sem ter anotação");
});
Skill Chamar(int quantos, int turnos) => new()
{
    Id = 60, Nome = "Chamar", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Invocacao, Formato = FormatoArea.Alvo, Alcance = 2,
    Quantidade = quantos, DuracaoBuff = turnos, ModeloId = 50, Teste = "nenhum"
};
Teste("invocação: criatura do lado de quem chamou, joga logo depois e some no tempo", () =>
{
    var (m, motor) = Arena();
    var heroi = m.Personagem(10)!; heroi.JogadorId = 7;
    m.Modelos.Add(new Personagem { Id = 50, Nome = "Lobo", Npc = true, Dnd = new FichaDnd { Des = 14, VidaMax = 11 } });
    m.Skills.Add(Chamar(2, 1));
    heroi.SkillIds.Add(60);
    motor.UsarSkill(m, 10, 60, new Pos(1, 2));
    var lobos = m.Personagens.Where(x => x.InvocadoPor == 10).ToList();
    Igual(2, lobos.Count, "quantos lobos:");
    Verdade(lobos.All(l => !l.Npc && l.JogadorId == 7 && l.NoTabuleiro), "lobo deveria ser do jogador e estar no tabuleiro");
    Igual(lobos[0].Id, m.Combate!.Ordem[m.Combate.Ordem.IndexOf(10) + 1], "o lobo joga logo depois:");
    motor.Passar(m, 10);
    Igual(lobos[0].Id, m.Combate.AtualId, "vez do lobo:");
    motor.Passar(m, lobos[0].Id);
    Verdade(!lobos[0].NoTabuleiro, "o tempo do lobo acabou e ele deveria sumir");
});
Teste("invocação some quando quem chamou cai e não conta para a vitória", () =>
{
    var (m, motor) = Arena();
    m.Modelos.Add(new Personagem { Id = 50, Nome = "Lobo", Npc = true, Dnd = new FichaDnd { Des = 14, VidaMax = 11 } });
    m.Skills.Add(Chamar(1, 0));
    var heroi = m.Personagem(10)!; heroi.SkillIds.Add(60);
    motor.UsarSkill(m, 10, 60, new Pos(1, 2));
    var lobo = m.Personagens.First(x => x.InvocadoPor == 10);
    heroi.VidaAtual = 1;
    m.Mapa.Superficies.Add(new Superficie { X = 0, Y = 2, Tipo = "oleo" });
    motor.EfeitosDeArea(m, "fogo", "", "", new() { new(0, 2) }, new()); // explosão derruba o herói
    Verdade(!heroi.Vivo, "o herói deveria ter caído");
    Verdade(!lobo.NoTabuleiro, "o lobo deveria sumir junto");
    Verdade(!m.Combate!.Ativo, "só sobrou criatura: o combate deveria acabar");
    Verdade(m.Personagens.All(x => x.InvocadoPor == null), "fim do combate tira as criaturas");
});
Teste("inimigo derrubado deixa saque e quem para em cima pega", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m);
    m.Consumiveis.Add(new Consumivel { Id = 40, Nome = "Poção" });
    var vilao = m.Personagem(11)!; vilao.VidaAtual = 1; vilao.Ouro = 7;
    vilao.Inventario.Add(new ItemInventario { Id = 41, Tipo = "consumivel", RefId = 40, Quantidade = 2 });
    // um segundo inimigo segura o combate aberto
    m.Personagens.Add(new Personagem { Id = 12, Nome = "Outro", Npc = true, X = 7, Y = 2, VidaAtual = 50, Dnd = new FichaDnd { VidaMax = 50 } });
    Ordem(m, motor, 10, 11, 12);
    Acertar(m, motor, 10, new(1, 1));
    Verdade(!vilao.Vivo, "vilão deveria cair");
    Igual(1, m.Mapa.Saques.Count, "saques no chão:");
    Igual(0, vilao.Ouro, "o ouro saiu da mochila do vilão:");
    var heroi = m.Personagem(10)!;
    int ouro = heroi.Ouro;
    m.Combate!.Estado(10).MovimentoRestante = 10;
    motor.Mover(m, 10, new(1, 1));
    Igual(ouro + 7, heroi.Ouro, "ouro pego:");
    Igual(2, heroi.Inventario.First(i => i.RefId == 40).Quantidade, "poções pegas:");
    Igual(0, m.Mapa.Saques.Count, "o saquinho sumiu:");
});
Teste("resumo do combate conta dano, abates e destaque", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    var vilao = m.Personagem(11)!; vilao.VidaAtual = 1;
    Acertar(m, motor, 10, new(1, 1));
    Verdade(!m.Combate!.Ativo, "combate deveria acabar");
    var r = m.Resumo!;
    Verdade(r.Vitoria == true, "vitória");
    var h = r.Linhas.First(l => l.PersonagemId == 10);
    Igual(1, h.Dano, "dano conta só a vida que o vilão tinha:");
    Igual(1, h.Abates);
    Verdade(h.Xp > 0, "XP no resumo");
    Verdade(r.Destaque.StartsWith("Herói"), "destaque: " + r.Destaque);
    Verdade(MotorCombate.ResumoEmTexto(r).Contains("Vitória"), "texto");
});
Teste("livro de habilidade ensina a skill fora do combate e some", () =>
{
    var (m, motor) = Duelo();
    m.Consumiveis.Add(new Consumivel { Id = 70, Nome = "Tomo", Efeito = "Livro", SkillId = 2 });
    var heroi = m.Personagem(10)!; heroi.SkillIds.Remove(2);
    heroi.Inventario.Add(new ItemInventario { Id = 71, Tipo = "consumivel", RefId = 70 });
    motor.Iniciar(m); Ordem(m, motor, 10, 11);
    try { motor.UsarItem(m, 10, 71, null); throw new Exception("estudou em combate"); } catch (RegraException) { }
    motor.Encerrar(m);
    motor.UsarItem(m, 10, 71, null);
    Verdade(heroi.SkillIds.Contains(2), "não aprendeu");
    Verdade(heroi.Inventario.Count == 0, "o livro deveria sumir");
    heroi.Inventario.Add(new ItemInventario { Id = 72, Tipo = "consumivel", RefId = 70 });
    try { motor.UsarItem(m, 10, 72, null); throw new Exception("aprendeu duas vezes"); } catch (RegraException) { }
});
Teste("mapa salvo guarda o cenário e deixa de fora o que é da batalha", () =>
{
    var m = MapaVazio();
    m.Obstaculos.Add(new(2, 2, "arvore"));
    m.Superficies.Add(new Superficie { X = 1, Y = 1, Tipo = "agua", Rodadas = -1 });
    m.Superficies.Add(new Superficie { X = 3, Y = 3, Tipo = "fogo", Rodadas = 2 });
    m.Reveladas.Add(new(0, 0));
    var c = MapaSalvo.Copiar(m);
    Igual(1, c.Obstaculos.Count); Igual(1, c.Superficies.Count); Igual(0, c.Reveladas.Count);
    m.Obstaculos.Clear();
    Igual(1, c.Obstaculos.Count); // é uma cópia de verdade
});
Teste("ataque deixa o roteiro da animação na crônica", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    var vida = m.Personagem(11)!.VidaAtual;
    Acertar(m, motor, 10, new(1, 1));
    var an = m.Log.Last(e => e.Animacao != null).Animacao!;
    Igual(10, an.AutorId); Igual("golpe", an.Pose); Igual(new Pos(1, 1), an.Casas[0]);
    Verdade(an.Vida.TryGetValue(11, out var d) && d == m.Personagem(11)!.VidaAtual - vida, "dano no roteiro");
});
Teste("skill escolhe quantos turnos dura a condição (0 = padrão da condição)", () =>
{
    foreach (var (dur, esperado) in new[] { (5, 5), (0, 3) })
    {
        var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
        m.Skills.Add(new Skill { Id = 5, Nome = "Dardo Podre", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Atributo = Atributo.Int,
            Formato = FormatoArea.Alvo, Alcance = 6, Quantidade = 1, Faces = 1, Teste = "nenhum", Condicao = "envenenado", DuracaoCondicao = dur });
        m.Personagem(10)!.SkillIds.Add(5);
        m.Personagem(11)!.VidaAtual = 50;
        motor.UsarSkill(m, 10, 5, new Pos(1, 1));
        var c = m.Combate!.Estado(11).Condicoes.FirstOrDefault(c => c.Tipo == "envenenado");
        Verdade(c != null, "não envenenou");
        Igual(esperado, c!.Turnos, $"duração {dur}:");
    }
});
Teste("condições novas: preso não anda, acelerado anda o dobro", () =>
{
    foreach (var (cond, esperado) in new[] { ("preso", 0), ("acelerado", -2) })
    {
        var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
        int normal = Regras.Movimento(m.Personagem(10)!, m);
        motor.AplicarCondicao(m, m.Personagem(10)!, cond, 3);
        motor.Passar(m, 10); motor.Passar(m, 11);
        Igual(esperado < 0 ? normal * 2 : esperado, m.Combate!.Estado(10).MovimentoRestante, $"{cond}:");
    }
});
Teste("condições novas: invisível dá vantagem e some ao atacar; silenciado não usa skill; provocado só ataca quem provocou", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    var heroi = m.Personagem(10)!;
    motor.AplicarCondicao(m, heroi, "invisivel", 3);
    motor.Atacar(m, 10, new Pos(1, 1));
    Verdade(m.Log.Any(l => l.Texto.Contains("ataca sem ser visto")), "a vantagem do invisível não apareceu");
    Verdade(!m.Combate!.Estado(10).Condicoes.Any(c => c.Tipo == "invisivel"), "continuou invisível depois de atacar");

    (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    motor.AplicarCondicao(m, m.Personagem(10)!, "silenciado", 2);
    try { motor.UsarSkill(m, 10, 2, new Pos(0, 1)); throw new Exception("silenciado usou skill"); } catch (RegraException) { }

    (m, motor) = Duelo(); motor.Iniciar(m);
    m.Personagens.Add(new Personagem { Id = 12, Nome = "Capanga", Npc = true, X = 0, Y = 0, Dnd = new FichaDnd { VidaMax = 8, Ca = 1 }, VidaAtual = 8 });
    m.Combate!.Ordem.Add(12);
    Ordem(m, motor, 10, 11, 12);
    motor.AplicarCondicao(m, m.Personagem(10)!, "provocado", 2, de: 11);
    try { motor.Atacar(m, 10, new Pos(0, 0)); throw new Exception("provocado atacou outro"); } catch (RegraException ex) { Verdade(ex.Message.Contains("Vilão"), ex.Message); }
    motor.Atacar(m, 10, new Pos(1, 1)); // em quem provocou pode
});
Teste("abençoado soma 1d4 no acerto (aparece na rolagem)", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    motor.AplicarCondicao(m, m.Personagem(10)!, "abencoado", 3);
    motor.Atacar(m, 10, new Pos(1, 1));
    Verdade(m.Log.SelectMany(l => l.Rolagens).Any(r => r.Rotulo.Contains("bênção +")), "o d4 da bênção não apareceu");
});
Skill SkillTeste(int id, CategoriaSkill cat, int alcance = 6) => new() { Id = id, Nome = $"Teste {id}", Sistema = Sistemas.Dnd, Categoria = cat,
    Atributo = Atributo.Int, Formato = FormatoArea.Alvo, Alcance = alcance, Quantidade = 2, Faces = 1, Teste = "nenhum", Afeta = cat == CategoriaSkill.Dano ? AlvoPermitido.Inimigos : AlvoPermitido.Aliados };
Teste("efeitos novos: escudo apanha antes da vida e some no fim da luta", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    var s = SkillTeste(20, CategoriaSkill.Cura); s.ModoCura = "escudo"; s.Quantidade = 5; m.Skills.Add(s); m.Personagem(10)!.SkillIds.Add(20);
    motor.UsarSkill(m, 10, 20, new Pos(0, 1));
    var h = m.Personagem(10)!;
    Verdade(h.VidaTemp >= 5, $"escudo {h.VidaTemp}");
    int vida = h.VidaAtual, escudo = h.VidaTemp;
    var dano = SkillTeste(21, CategoriaSkill.Dano); dano.Quantidade = 3; m.Skills.Add(dano); m.Personagem(11)!.SkillIds.Add(21);
    motor.Passar(m, 10);
    motor.UsarSkill(m, 11, 21, new Pos(0, 1));
    Igual(vida, h.VidaAtual, "a vida não deveria mudar:"); Igual(escudo - 3, h.VidaTemp, "escudo:");
    motor.Encerrar(m);
    Igual(0, h.VidaTemp, "escudo depois da luta:");
});
Teste("efeitos novos: roubo de vida cura quem usou; empurrar afasta; puxar aproxima", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    var h = m.Personagem(10)!; var v = m.Personagem(11)!;
    h.VidaAtual = 5; v.VidaAtual = 50;
    var s = SkillTeste(22, CategoriaSkill.Dano); s.Quantidade = 4; s.RouboVida = 50; s.Empurrar = 2; m.Skills.Add(s); h.SkillIds.Add(22);
    motor.UsarSkill(m, 10, 22, new Pos(1, 1));
    Igual(7, h.VidaAtual, "vida depois de roubar metade de 4:");
    Igual(3, v.X!.Value, "vilão empurrado 2 casas:");
    (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    m.Personagem(11)!.X = 5; m.Personagem(11)!.VidaAtual = 50;
    var pu = SkillTeste(23, CategoriaSkill.Dano); pu.Empurrar = -3; m.Skills.Add(pu); m.Personagem(10)!.SkillIds.Add(23);
    motor.UsarSkill(m, 10, 23, new Pos(5, 1));
    Igual(2, m.Personagem(11)!.X!.Value, "vilão puxado 3 casas:");
});
Teste("efeitos novos: vários projéteis rolam um por um e se espalham pelos inimigos", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m);
    m.Personagens.Add(new Personagem { Id = 12, Nome = "Capanga", Npc = true, X = 2, Y = 1, Dnd = new FichaDnd { VidaMax = 30 }, VidaAtual = 30 });
    m.Combate!.Ordem.Add(12); Ordem(m, motor, 10, 11, 12);
    m.Personagem(11)!.VidaAtual = 30;
    var s = SkillTeste(24, CategoriaSkill.Dano); s.Quantidade = 1; s.Projeteis = 3; s.Espalhar = true; m.Skills.Add(s); m.Personagem(10)!.SkillIds.Add(24);
    motor.UsarSkill(m, 10, 24, new Pos(1, 1));
    Igual(28, m.Personagem(11)!.VidaAtual, "vilão (mirado) leva 2 dardos:");
    Igual(29, m.Personagem(12)!.VidaAtual, "capanga leva 1 dardo:");
    Igual(1, m.Log.Count(l => l.Texto.Contains("usou [Teste 24]")), "os projéteis deveriam sair numa linha só da crônica:");
    var r = m.Log.Last(l => l.Texto.Contains("usou [Teste 24]")).Rolagens.Single(x => x.Rotulo.StartsWith("Dano"));
    Igual(3, r.Quantidade, "os três dados rolam juntos:");
});
Teste("efeitos novos: limpar tira condição ruim; reviver traz herói morto", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    var h = m.Personagem(10)!;
    motor.AplicarCondicao(m, h, "envenenado", 3);
    var s = SkillTeste(25, CategoriaSkill.Cura, 0); s.ModoCura = "limpar"; m.Skills.Add(s); h.SkillIds.Add(25);
    motor.UsarSkill(m, 10, 25, new Pos(0, 1));
    Verdade(!m.Combate!.Estado(10).Condicoes.Any(c => c.Tipo == "envenenado"), "continuou envenenado");

    (m, motor) = Duelo(); motor.Iniciar(m);
    m.Personagens.Add(new Personagem { Id = 13, Nome = "Clériga", X = 0, Y = 2, Dnd = new FichaDnd { VidaMax = 10, Sab = 16 }, VidaAtual = 10 });
    m.Combate!.Ordem.Add(13); Ordem(m, motor, 13, 10, 11);
    var morto = m.Personagem(10)!; morto.VidaAtual = 0; morto.Dnd.Morto = true;
    var rv = SkillTeste(26, CategoriaSkill.Cura, 1); rv.ModoCura = "reviver"; m.Skills.Add(rv); m.Personagem(13)!.SkillIds.Add(26);
    motor.UsarSkill(m, 13, 26, new Pos(0, 1));
    Verdade(!morto.Dnd.Morto && morto.VidaAtual > 0, $"não reviveu (morto {morto.Dnd.Morto}, vida {morto.VidaAtual})");
});
Teste("golpe de arma na tela: corte, estocada ou pancada pelo nome da arma", () =>
{
    Igual("corte", MotorCombate.SomDaArma(new Equipamento { Nome = "Espada Longa", Faces = 8 }));
    Igual("estocada", MotorCombate.SomDaArma(new Equipamento { Nome = "Lança", Faces = 6 }));
    Igual("estocada", MotorCombate.SomDaArma(new Equipamento { Nome = "Adaga", Faces = 4 }));
    Igual("impacto", MotorCombate.SomDaArma(new Equipamento { Nome = "Maça", Faces = 6 }));
    Igual("impacto", MotorCombate.SomDaArma(null));
    Igual("corte", MotorCombate.SomDaArma(new Equipamento { Nome = "Coisa Estranha", Faces = 6 }));
});
Teste("skills de exemplo repaginadas: mesa nova já vem com as peças novas; mesa velha ganha no ajuste 5", () =>
{
    var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
    var mm = m.Skills.First(s => s.Nome == "Mísseis Mágicos");
    Verdade(mm.Projeteis == 3 && !mm.Espalhar && mm.Quantidade == 1, "mísseis deveriam ter 3 projéteis num alvo só");
    foreach (var nome in new[] { "Bênção", "Invisibilidade", "Toque Vampírico", "Revivificar", "Desafio", "Golpe Habilidoso", "Vigor Sombrio" })
        Verdade(m.Skills.Any(s => s.Nome == nome), $"faltou {nome}");
    Verdade(m.Skills.First(s => s.Nome == "Bênção").NaCriacao, "bênção deveria vir liberada na criação");
    Verdade(!m.Skills.First(s => s.Nome == "Revivificar").NaCriacao, "revivificar (3º círculo) não vem na criação");
    // mesa velha: tira as novas, volta os mísseis ao jeito antigo e roda o ajuste
    m.Skills.RemoveAll(s => s.Nome is "Bênção" or "Invisibilidade");
    mm.Projeteis = 1; mm.Quantidade = 3; mm.Espalhar = false;
    m.AjustesFeitos = 4;
    Exemplos.AjustarDados(m);
    Verdade(m.Skills.Any(s => s.Nome == "Bênção") && m.Skills.Any(s => s.Nome == "Invisibilidade"), "o ajuste não trouxe as novas");
    Verdade(mm.Projeteis == 3 && mm.Quantidade == 1, "o ajuste não repaginou os mísseis");
    Igual(1, m.Skills.Count(s => s.Nome == "Bênção"), "bênção repetida:");
});
Teste("ajuste 6: mísseis mágicos que vieram espalhando voltam a ir todos no alvo; os mexidos pelo mestre ficam", () =>
{
    var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
    var mm = m.Skills.First(s => s.Nome == "Mísseis Mágicos");
    mm.Espalhar = true; m.AjustesFeitos = 5;
    Exemplos.AjustarDados(m);
    Verdade(!mm.Espalhar, "não voltou para um alvo só");
    mm.Espalhar = true; mm.Faces = 6; m.AjustesFeitos = 5;
    Exemplos.AjustarDados(m);
    Verdade(mm.Espalhar, "mexeu numa skill que o mestre tinha mudado");
});
Teste("mísseis mágicos sem espalhar: os três dardos vão no mirado, numa rolagem só", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    var s = SkillTeste(25, CategoriaSkill.Dano); s.Quantidade = 1; s.Faces = 1; s.Projeteis = 3; s.Teste = "nenhum"; m.Skills.Add(s); m.Personagem(10)!.SkillIds.Add(25);
    var alvo = m.Personagem(11)!; int antes = alvo.VidaAtual;
    motor.UsarSkill(m, 10, 25, new Pos(alvo.X!.Value, alvo.Y!.Value));
    Igual(antes - 3, alvo.VidaAtual, "os 3 dardos de 1d1 deveriam tirar 3:");
    Igual(3, m.Combate!.Projeteis.Count(p => p.X == alvo.X && p.Y == alvo.Y), "os 3 dardos deveriam voar para o mirado:");
});
Teste("buff sem valor só deixa a condição (Bênção): sem buff de atributo", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    m.Skills.Add(new Skill { Id = 30, Nome = "Bênção", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = Atributo.Sab, Quantidade = 0,
        DuracaoBuff = 3, Alcance = 0, Afeta = AlvoPermitido.Aliados, Condicao = "abencoado" });
    m.Personagem(10)!.SkillIds.Add(30);
    motor.UsarSkill(m, 10, 30, new Pos(0, 1));
    var e = m.Combate!.Estado(10);
    Verdade(e.Buffs.Count == 0, "criou buff de +0");
    Verdade(e.Condicoes.Any(c => c.Tipo == "abencoado" && c.Turnos == 3), "não abençoou por 3 turnos");
});
Teste("skill com vantagem rola dois d20 no ataque e fica com o maior", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    m.Skills.Add(new Skill { Id = 6, Nome = "Golpe Habilidoso", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Atributo = Atributo.For,
        Formato = FormatoArea.Alvo, Alcance = 1, Quantidade = 1, Faces = 6, Rolagem = "vantagem" });
    m.Personagem(10)!.SkillIds.Add(6);
    m.Personagem(11)!.VidaAtual = 50;
    motor.UsarSkill(m, 10, 6, new Pos(1, 1));
    var e = m.Log.Last(l => l.Texto.Contains("Golpe Habilidoso"));
    Verdade(e.Texto.Contains("rola com vantagem"), "o motivo da vantagem não apareceu");
    Igual(2, e.Rolagens.Count(r => r.Rotulo.StartsWith("Acerto")), "rolagens de acerto:");
});
Teste("skill com visual próprio leva a cor e o que voa para a animação", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    m.Skills.Add(new Skill { Id = 4, Nome = "Fogo Negro", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Atributo = Atributo.Int,
        Formato = FormatoArea.Alvo, Alcance = 6, Quantidade = 1, Faces = 6, Som = "fogo", VisualCor = "#111111", VisualForma = "flecha" });
    m.Personagem(10)!.SkillIds.Add(4);
    motor.UsarSkill(m, 10, 4, new Pos(1, 1));
    var an = m.Log.Last(e => e.Animacao != null).Animacao!;
    Igual("fogo", an.Elemento); Igual("#111111", an.Cor); Igual("flecha", an.Forma);
});
Teste("buff em si mesmo aplica a condição e \"1 turno\" dura até o fim do próximo turno dele", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    m.Skills.Add(new Skill { Id = 3, Nome = "Postura de Ferro", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Atributo = Atributo.Con,
        Quantidade = 4, DuracaoBuff = 1, Alcance = 0, Afeta = AlvoPermitido.Proprio, Teste = "nenhum", Uso = "bonus", Condicao = "regenerando" });
    m.Personagem(10)!.SkillIds.Add(3);
    int conAntes = RegrasDnd.Valor(m.Personagem(10)!, Atributo.Con, m);
    motor.UsarSkill(m, 10, 3, new(0, 1));
    var e = m.Combate!.Estado(10);
    Verdade(e.Condicoes.Any(c => c.Tipo == "regenerando"), "não ficou regenerando");
    Igual(conAntes + 4, RegrasDnd.Valor(m.Personagem(10)!, Atributo.Con, m), "CON com o buff:");
    motor.Passar(m, 10);   // fim do turno em que usou: o buff continua valendo na vez do inimigo
    Igual(conAntes + 4, RegrasDnd.Valor(m.Personagem(10)!, Atributo.Con, m), "CON na vez do inimigo:");
    motor.Passar(m, 11);   // volta para o herói: regenerando cura no começo do turno
    motor.Passar(m, 10);   // fim do próximo turno dele: agora o buff acaba
    Igual(conAntes, RegrasDnd.Valor(m.Personagem(10)!, Atributo.Con, m), "CON depois de 1 turno:");
    Verdade(!e.Condicoes.Any(c => c.Tipo == "regenerando"), "regenerando passou da duração do buff (o padrão dela é 3)");
});
Teste("subir de nível no meio da ação não vira \"+vida\" na crônica", () =>
{
    var (m, motor) = Duelo(); motor.Iniciar(m); Ordem(m, motor, 10, 11);
    var h = m.Personagem(10)!; h.Xp = Regras.XpParaSubir(h.Level) - 1;
    h.Dnd.VidaMax = 20; h.VidaAtual = 10;
    var v = m.Personagem(11)!; v.VidaAtual = 1;
    m.Combate!.Estado(10).ProximaRolagem = "vantagem";
    motor.Atacar(m, 10, new(1, 1));
    Verdade(!v.Vivo, "o golpe com vantagem errou nesta semente");
    Verdade(h.Level == 2, "deveria ter subido de nível");
    var acao = m.Log.First(l => l.Animacao != null);
    Verdade(!acao.Animacao!.Vida.ContainsKey(10), $"a vida do nível apareceu na ação: {string.Join(",", acao.Animacao.Vida)}");
    Verdade(acao.Animacao.Vida[11] == -1, "o dano no vilão tem que continuar");
});
Teste("ajuste automático: encurta só as de exemplo que passam do alcance novo, e uma vez só", () =>
{
    var m = new Mesa { Sistema = Sistemas.Dnd };
    m.Skills.Add(new Skill { Id = 1, Nome = "Raio de Fogo", Sistema = Sistemas.Dnd, Alcance = 24 }); // versão antiga (D&D original)
    m.Skills.Add(new Skill { Id = 2, Nome = "Bola de Fogo", Sistema = Sistemas.Dnd, Alcance = 7 });   // mestre encurtou na mão
    m.Skills.Add(new Skill { Id = 3, Nome = "Raio do Mestre", Sistema = Sistemas.Dnd, Alcance = 10 }); // não é de exemplo
    m.Equipamentos.Add(new Equipamento { Id = 4, Nome = "Arco Curto", Tipo = TipoEquipamento.Arma, Alcance = 12 });
    Verdade(Exemplos.AjustarDados(m), "não ajustou");
    Igual(6, m.Skills[0].Alcance); Igual(7, m.Skills[1].Alcance); Igual(10, m.Skills[2].Alcance); Igual(8, m.Equipamentos[0].Alcance);
    Verdade(m.Log.Any(l => l.Texto.Contains("Raio de Fogo 24→6")), "faltou a crônica");
    m.Skills[0].Alcance = 9;   // depois o mestre aumentou de novo: fica
    Verdade(!Exemplos.AjustarDados(m), "rodou duas vezes");
    Igual(9, m.Skills[0].Alcance);
});
(Mesa m, Dados d) MesaDoBau(int seed = 4)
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
Teste("baú: play para todos mostra para a mesa inteira e marca o evento", () =>
{
    var (m, d) = MesaDoBau();
    Bau.Revelar(m, d, 50, true, null, null, 13);
    Verdade(m.Revelacoes.Single() is { Para.Count: 0, Aberta: true, Titulo: "O taverneiro mente" }, "não revelou para todos");
    Verdade(m.Log.Last(l => l.RevelacaoId != null).RevelacaoId == m.Revelacoes[0].Id, "a linha da crônica não aponta para a revelação");
    Verdade(m.Bau[0].Revelacoes.Single().Para == "todos", "não marcou o evento");
    Verdade(!m.Log.Last().Privado, "o aviso para todos não pode ser privado");
});
Teste("baú: play para um herói só aparece para o jogador dele", () =>
{
    var (m, d) = MesaDoBau();
    Bau.Revelar(m, d, 50, false, new() { 11 }, null, 13);
    Verdade(m.Revelacoes.Last().Para.SequenceEqual(new[] { 2 }), "deveria ir só para o Beto");
    Verdade(m.Log.Last().Privado && m.Log.Last().Jogadores.SequenceEqual(new[] { 2 }), "o aviso deveria ser só do Beto");
    try { Bau.Revelar(m, d, 50, false, new() { 12 }, null, 13); throw new Exception("revelou para um NPC"); } catch (RegraException) { }
});
Teste("baú: teste secreto mostra só para quem passa e os dados ficam com o mestre", () =>
{
    for (int seed = 1; seed <= 30; seed++)
    {
        var (m, d) = MesaDoBau(seed);
        var viram = Bau.Revelar(m, d, 50, true, null, Atributo.Sab, 15);
        var teste = m.Log.First(l => l.Texto.StartsWith("🔒 Teste secreto"));
        Verdade(teste.Privado && teste.Jogadores.Count == 0, "o teste deveria ser só do mestre");
        Verdade(teste.Rolagens.Count == 2, "deveria rolar para os dois heróis (sem o goblin)");
        var passaram = new[] { ("Lira", 1), ("Bram", 2) }.Where(x => teste.Texto.Contains($"{x.Item1}: d20") &&
            teste.Texto.Split('\n').First(l => l.Contains(x.Item1 + ":")).Contains("✅")).ToList();
        Verdade(viram.SequenceEqual(passaram.Select(x => x.Item1)), $"seed {seed}: viram {string.Join(",", viram)}");
        if (passaram.Count == 0) Verdade(m.Revelacoes.Count == 0 && m.Bau[0].Revelacoes.Single().Para == "ninguém", "ninguém passou e mesmo assim revelou");
        else Verdade(m.Revelacoes.Single().Para.SequenceEqual(passaram.Select(x => x.Item2)), "revelou para quem não passou");
    }
});
Teste("baú: botões de escolha, uma resposta por jogador, aviso só para o mestre e quem escolheu", () =>
{
    var (m, d) = MesaDoBau();
    m.Bau[0].Opcoes = new() { "Pegar a chave", "Ignorar", "Chutar a chave" };
    Bau.Revelar(m, d, 50, false, new() { 10 }, null, 13);   // só a Lira (Ana)
    var r = m.Revelacoes.Single();
    Verdade(r.Opcoes.Count == 3, "os botões não foram junto");
    var ana = m.Jogadores[0]; var beto = m.Jogadores[1];
    // uma cena nova para todos não apaga o segredo da Ana: os dois ficam abertos
    m.Bau.Add(new EventoBau { Id = 51, Titulo = "Cena" });
    Bau.Revelar(m, d, 51, true, null, null, 13);
    Verdade(m.Revelacoes.Count(x => x.Aberta) == 2, "a cena nova fechou o segredo");
    try { Bau.Responder(m, beto, r.Id, 0); throw new Exception("Beto respondeu algo que não viu"); } catch (RegraException) { }
    Bau.Responder(m, ana, r.Id, 0);
    try { Bau.Responder(m, ana, r.Id, 1); throw new Exception("respondeu duas vezes"); } catch (RegraException) { }
    var e = m.Log.Last();
    Verdade(e.Privado && e.Jogadores.SequenceEqual(new[] { 1 }) && e.Texto.Contains("Ana (Lira) escolheu: Pegar a chave"), e.Texto);
    Verdade(m.Bau[0].Revelacoes.Last().Respostas.Single() == "Ana (Lira): Pegar a chave", "o baú não guardou a resposta");
    // fechar para todos encerra a escolha, mas a revelação continua lá para reler
    m.Bau[0].Opcoes = new() { "A", "B" };
    Bau.Revelar(m, d, 50, true, null, null, 13);
    var r2 = m.Revelacoes.Last();
    Bau.Fechar(m, r2.Id);
    Verdade(!r2.Aberta && m.Revelacoes.Contains(r2), "fechar apagou em vez de encerrar");
    try { Bau.Responder(m, beto, r2.Id, 0); throw new Exception("respondeu depois de fechado"); } catch (RegraException) { }
});
Teste("baú: card de item raro vai para a mochila de quem clicar primeiro, ou o mestre entrega", () =>
{
    var (m, d) = MesaDoBau();
    m.Equipamentos.Add(new Equipamento { Id = 70, Nome = "Medalhão", Tipo = TipoEquipamento.Amuleto, Raridade = "raro" });
    m.Bau[0].Opcoes = new() { "Pegar o medalhão", "Deixar" };
    m.Bau[0].ItemTipo = "equipamento"; m.Bau[0].ItemId = 70; m.Bau[0].BotaoItem = 0;
    Bau.Revelar(m, d, 50, true, null, null, 13);
    var r = m.Revelacoes.Single();
    Verdade(r.ItemId == 70 && r.BotaoItem == 0, "o item não foi junto com a revelação");
    Bau.Responder(m, m.Jogadores[1], r.Id, 0);                     // Beto (Bram) pega
    Verdade(m.Personagem(11)!.Inventario.Any(i => i.Tipo == "equipamento" && i.RefId == 70) && r.ItemCom == "Bram", "o item não caiu na mochila do Bram");
    try { Bau.Responder(m, m.Jogadores[0], r.Id, 0); throw new Exception("dois pegaram o mesmo item"); } catch (RegraException) { }
    Bau.Responder(m, m.Jogadores[0], r.Id, 1);                     // a Ana ainda pode escolher outra coisa
    Verdade(m.Personagem(10)!.Inventario.Count == 0, "a Ana levou o item sem pegar");
    try { Bau.EntregarPeloMestre(m, r.Id, 10); throw new Exception("o mestre entregou de novo"); } catch (RegraException) { }
    // sem botão: o mestre entrega
    m.Bau.Add(new EventoBau { Id = 51, Titulo = "Poção", ItemTipo = "equipamento", ItemId = 70 });
    Bau.Revelar(m, d, 51, true, null, null, 13);
    var r2 = m.Revelacoes.Last();
    Bau.EntregarPeloMestre(m, r2.Id, 10);
    Verdade(m.Personagem(10)!.Inventario.Single().RefId == 70 && m.Log.Last().Texto.Contains("Medalhão foi para a mochila de Lira"), m.Log.Last().Texto);
});
Teste("barreira invisível bloqueia passo e visão como um muro", () =>
{
    var d = ObjetosMapa.De("barreira");
    Verdade(ObjetosMapa.Valido("barreira") && d.BloqueiaPasso && d.BloqueiaVisao, "a barreira deveria bloquear tudo");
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

Console.WriteLine("\nSistema D&D");
(Mesa m, MotorCombate motor) DuploDnd(int seed = 3)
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
Teste("lados: NPC no lado dos heróis é aliado; lados diferentes brigam entre si", () =>
{
    var (m, motor) = DuploDnd();
    m.Lados.Add(new Lado { Id = "lc", Nome = "Corvos" });
    var heroi = m.Personagem(10)!; var orc = m.Personagem(11)!;
    var guarda = new Personagem { Id = 12, Nome = "Guarda", Npc = true, Lado = "herois", X = 0, Y = 0, Dnd = new FichaDnd { VidaMax = 10 } };
    var corvo = new Personagem { Id = 13, Nome = "Corvo", Npc = true, Lado = "lc", X = 5, Y = 0, Dnd = new FichaDnd { VidaMax = 10 } };
    m.Personagens.Add(guarda); m.Personagens.Add(corvo);
    Verdade(Regras.Aliados(heroi, guarda), "guarda deveria ser aliado do herói");
    Verdade(!Regras.Aliados(guarda, orc) && !Regras.Aliados(corvo, orc) && !Regras.Aliados(corvo, heroi), "lados diferentes deveriam ser inimigos");
    Igual(Lados.Inimigos, Lados.De(orc), "NPC sem lado:");
    Igual(null, Lados.Validar(m, orc, "inimigos"), "lado padrão deveria virar null:");
    Igual(null, Lados.Validar(m, orc, "nao-existe"), "lado que não existe:");
    Igual("herois", Lados.Validar(m, orc, "herois"), "NPC pode ir para os heróis:");
});
Teste("lados: o combate acaba quando só o lado dos heróis fica de pé (ou quando ele cai inteiro)", () =>
{
    var (m, motor) = DuploDnd();
    m.Lados.Add(new Lado { Id = "lc", Nome = "Corvos" });
    m.Personagens.Add(new Personagem { Id = 12, Nome = "Guarda", Npc = true, Lado = "herois", X = 0, Y = 0, Dnd = new FichaDnd { VidaMax = 10 }, VidaAtual = 10 });
    m.Personagens.Add(new Personagem { Id = 13, Nome = "Corvo", Npc = true, Lado = "lc", X = 5, Y = 0, Dnd = new FichaDnd { VidaMax = 10 }, VidaAtual = 10 });
    motor.Iniciar(m);
    m.Personagem(11)!.VidaAtual = 0; motor.VerificarVitoria(m);
    Verdade(m.Combate!.Ativo, "acabou com os Corvos ainda de pé");
    m.Personagem(10)!.VidaAtual = 0; motor.VerificarVitoria(m);
    Verdade(m.Combate!.Ativo, "acabou com o guarda (lado dos heróis) ainda de pé");
    m.Personagem(13)!.VidaAtual = 0; motor.VerificarVitoria(m);
    Verdade(!m.Combate!.Ativo && m.Log.Any(l => l.Tipo == "vitoria"), "deveria ser vitória: só o lado dos heróis ficou");
});
Teste("lados: NPC aliado ajuda os heróis a enxergar na névoa", () =>
{
    var (m, _) = DuploDnd();
    m.Mapa = MapaVazio(30, 5); m.Mapa.Nevoa = true; m.Mapa.NevoaDensidade = "forte";
    m.Personagem(10)!.X = 0; m.Personagem(11)!.X = 28;
    Verdade(!NevoaGuerra.Visiveis(m).Contains(new Pos(28, 2)), "o herói não deveria ver tão longe");
    m.Personagens.Add(new Personagem { Id = 12, Nome = "Batedor", Npc = true, Lado = "herois", X = 26, Y = 2, VidaAtual = 5, Dnd = new FichaDnd { VidaMax = 5 } });
    Verdade(NevoaGuerra.Visiveis(m).Contains(new Pos(28, 2)), "o batedor aliado deveria enxergar o orc");
});
(Mesa m, MotorCombate motor) Maestro(string maestria, int caOrc, int seed = 3)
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
Teste("maestria: padrão do SRD pelo nome da arma", () =>
{
    Igual("derrubar", Maestria.PadraoPeloNome("Cajado de Freixo"));
    Igual("trespassar", Maestria.PadraoPeloNome("Machado de Guerra"));
    Igual("enfraquecer", Maestria.PadraoPeloNome("Espada Longa"));
    Igual("empurrar", Maestria.PadraoPeloNome("Clava Grande"));
    Igual("atrasar", Maestria.PadraoPeloNome("Clava"));
    Verdade(Maestria.PadraoPeloNome("Mordida") == null, "arma natural ganhou maestria");
    var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
    Verdade(m.Equipamentos.Any(e => e.Maestria == "derrubar"), "mesa nova sem maestria nas armas");
});
// tenta várias sementes de dado até cair no caso que interessa (acerto sem crítico, ou erro sem 20)
bool AlgumaSemente(Func<int, bool> caso) { for (int sd = 1; sd <= 30; sd++) if (caso(sd)) return true; return false; }
string UltimoAtaque(Mesa m) => m.Log.Last(l => l.Texto.Contains("atacou")).Texto;
bool Acertou(Mesa m) => !UltimoAtaque(m).Contains("Errou");
Teste("maestria derrubar: acertou e o alvo fraco cai", () =>
{
    Verdade(AlgumaSemente(sd =>
    {
        var (m, motor) = Maestro("derrubar", 1, sd);
        motor.Atacar(m, 10, new Pos(1, 2));
        return UltimoAtaque(m).Contains("foi ao chão") && m.Combate!.Estado(11).Condicoes.Any(c => c.Tipo == "derrubado");
    }), "nunca derrubou");
});
Teste("maestria raspão: errou e ainda tira o modificador", () =>
{
    Verdade(AlgumaSemente(sd =>
    {
        var (m, motor) = Maestro("raspao", 30, sd);
        int antes = m.Personagem(11)!.VidaAtual;
        motor.Atacar(m, 10, new Pos(1, 2));
        return UltimoAtaque(m).Contains("raspão") && m.Personagem(11)!.VidaAtual == antes - 3;
    }), "o raspão não tirou 3");
});
Teste("maestria empurrar: o orc vai 2 casas para trás", () =>
{
    Verdade(AlgumaSemente(sd =>
    {
        var (m, motor) = Maestro("empurrar", 1, sd);
        motor.Atacar(m, 10, new Pos(1, 2));
        return Acertou(m) && m.Personagem(11)!.Vivo && m.Personagem(11)!.X == 3;
    }), "não empurrou");
});
Teste("maestria trespassar: o golpe emenda no inimigo do lado", () =>
{
    Verdade(AlgumaSemente(sd =>
    {
        var (m, motor) = Maestro("trespassar", 1, sd);
        m.Personagens.Add(new Personagem { Id = 12, Nome = "Orc 2", Npc = true, ArmaId = 1, X = 1, Y = 3, VidaAtual = 15, Dnd = new FichaDnd { VidaMax = 15, Ca = 1 } });
        motor.Atacar(m, 10, new Pos(1, 2));
        return m.Log.Any(l => l.Texto.Contains("Trespassar") && l.Texto.Contains("Orc 2"));
    }), "não trespassou");
});
Teste("maestria enfraquecer e atormentar mexem na próxima rolagem; desligada não faz nada", () =>
{
    Verdade(AlgumaSemente(sd =>
    {
        var (m, motor) = Maestro("enfraquecer", 1, sd);
        motor.Atacar(m, 10, new Pos(1, 2));
        return Acertou(m) && m.Combate!.Estado(11).ProximaRolagem == "desvantagem";
    }), "enfraquecer não deu desvantagem");
    Verdade(AlgumaSemente(sd =>
    {
        var (m, motor) = Maestro("atormentar", 1, sd);
        motor.Atacar(m, 10, new Pos(1, 2));
        return Acertou(m) && m.Combate!.Estado(10).ProximaRolagem == "vantagem";
    }), "atormentar não deu vantagem");
    for (int sd = 1; sd <= 10; sd++)
    {
        var (m, motor) = Maestro("empurrar", 1, sd);
        m.MaestriaArmas = false;
        motor.Atacar(m, 10, new Pos(1, 2));
        Igual(1, m.Personagem(11)!.X!.Value, "empurrou com a maestria desligada:");
    }
});
Teste("maestria corte duplo: a segunda arma leve não gasta a ação bônus", () =>
{
    var (m, motor) = Maestro("corteDuplo", 1);
    var adaga = m.Equipamento(1)!; adaga.Propriedades.Add("leve");
    m.Personagem(10)!.SecundariaId = 1;
    motor.Atacar(m, 10, new Pos(1, 2));
    if (m.Personagem(11)!.Vivo) motor.Atacar(m, 10, new Pos(1, 2), secundaria: true);
    Verdade(!m.Combate!.Estado(10).BonusUsada, "gastou a ação bônus");
});
Teste("modificador e proficiência do D&D", () =>
{
    Igual(0, RegrasDnd.Mod(10)); Igual(0, RegrasDnd.Mod(11)); Igual(-1, RegrasDnd.Mod(9)); Igual(-1, RegrasDnd.Mod(8)); Igual(3, RegrasDnd.Mod(16)); Igual(-5, RegrasDnd.Mod(1));
    Igual(2, RegrasDnd.Proficiencia(1)); Igual(2, RegrasDnd.Proficiencia(4)); Igual(3, RegrasDnd.Proficiencia(5)); Igual(6, RegrasDnd.Proficiencia(20));
});
Teste("D&D: vida e deslocamento vêm da ficha D&D", () =>
{
    var (m, _) = DuploDnd();
    Igual(20, Regras.VidaMax(m.Personagem(10)!, m)); Igual(6, Regras.Movimento(m.Personagem(10)!, m));
});
Teste("D&D: iniciativa com d20 e turno com ação, bônus e reação", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    Verdade(m.Log.Any(e => e.Rolagens.Any(r => r.Faces == 20 && r.Rotulo.StartsWith("Iniciativa"))), "iniciativa em d20");
    var est = m.Combate!.Estado(m.Combate.AtualId!.Value);
    Verdade(!est.AcaoUsada && !est.BonusUsada && !est.ReacaoUsada, "começa com tudo livre");
});
Teste("D&D: o ataque gasta a ação e o segundo é recusado", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    int at = m.Combate!.AtualId!.Value; var alvo = at == 10 ? new Pos(1, 2) : new Pos(0, 2);
    motor.Atacar(m, at, alvo);
    Verdade(m.Combate.Estado(at).AcaoUsada, "ação gasta");
    try { motor.Atacar(m, at, alvo); throw new Exception("deixou atacar duas vezes"); } catch (RegraException) { }
});
Teste("D&D: errar não dá dano; acertar dá dano da arma + modificador", () =>
{
    int erros = 0, acertos = 0;
    for (int seed = 1; seed <= 40; seed++)
    {
        var (m, motor) = DuploDnd(seed); motor.Iniciar(m);
        if (m.Combate!.AtualId != 10) continue;
        var orc = m.Personagem(11)!; int antes = orc.VidaAtual;
        motor.Atacar(m, 10, new Pos(1, 2));
        var e = m.Log.Last(x => x.Tipo == "acao");
        var d20 = e.Rolagens.First(r => r.Faces == 20);
        bool acertou = d20.Naturais[0] != 1 && (d20.Naturais[0] == 20 || d20.Total >= 13);
        if (acertou) { acertos++; Verdade(antes - orc.VidaAtual >= 1 + 3, "dano mínimo 1d8+3"); }
        else { erros++; Igual(antes, orc.VidaAtual, "errou e tirou vida"); Verdade(e.Animacao!.Errou.Contains(11), "animação sabe que errou"); }
    }
    Verdade(acertos > 0 && erros > 0, $"precisava ver acertos e erros ({acertos}/{erros})");
});
Teste("D&D: bola de fogo gasta espaço de nível 3 e cada alvo rola resistência", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    var g = m.Personagem(10)!; var orc = m.Personagem(11)!;
    orc.X = 5; orc.Y = 2;
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    motor.UsarSkill(m, 10, 5, new Pos(5, 2));
    Igual(1, g.Dnd.EspacosUsados[2]);
    var e = m.Log.Last(x => x.Tipo == "acao");
    Verdade(e.Rolagens.Any(r => r.Rotulo.StartsWith("Resistência · Orc")), "orc rolou resistência");
    try { m.Combate.Estado(10).AcaoUsada = false; motor.UsarSkill(m, 10, 5, new Pos(5, 2)); throw new Exception("usou sem espaço"); } catch (RegraException) { }
});
Teste("D&D: herói a 0 não morre; testes contra a morte e cura levanta", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    var g = m.Personagem(10)!;
    m.Personagens.Add(new Personagem { Id = 12, Nome = "Clériga", X = 0, Y = 3, SkillIds = new() { 6 }, Dnd = new FichaDnd { VidaMax = 12, Sab = 14, Espacos = new() { 2, 0, 0, 0, 0, 0, 0, 0, 0 } } });
    m.Personagem(12)!.VidaAtual = 12; m.Combate!.Ordem.Add(12);
    g.VidaAtual = 0;
    Verdade(RegrasDnd.Caido(g, m), "caído");
    Verdade(!g.Dnd.Morto, "não morreu");
    m.Combate.Indice = m.Combate.Ordem.IndexOf(12);
    motor.UsarSkill(m, 12, 6, new Pos(0, 2));
    Verdade(g.Vivo, "levantou com a cura");
});
Teste("D&D: três falhas no teste contra a morte matam", () =>
{
    for (int seed = 1; seed < 60; seed++)
    {
        var (m, motor) = DuploDnd(seed); motor.Iniciar(m);
        var g = m.Personagem(10)!; g.VidaAtual = 0;
        if (m.Combate!.AtualId == 10) continue; // caiu no próprio turno: outro teste
        for (int i = 0; i < 12 && m.Combate!.Ativo && !g.Dnd.Morto && !g.Dnd.Estabilizado && !g.Vivo; i++)
        {
            var at = m.Combate.AtualId; if (at == null) break;
            motor.Passar(m, at.Value);
        }
        if (g.Dnd.Morto) { Verdade(g.Dnd.Falhas >= 3, "morreu com 3 falhas"); return; }
    }
    throw new Exception("nenhuma semente chegou a 3 falhas");
});
Teste("D&D: sair do lado de um inimigo provoca ataque de oportunidade (reação)", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    m.Combate.Estado(10).MovimentoRestante = 6;
    motor.Mover(m, 10, new Pos(0, 0));
    Verdade(m.Combate.Estado(11).ReacaoUsada, "orc gastou a reação");
    Verdade(m.Log.Any(e => e.Texto.Contains("Ataque de oportunidade")), "crônica");
});
Teste("D&D: movimento não passa do deslocamento; disparada dá mais", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    m.Personagem(11)!.X = 9; m.Personagem(11)!.Y = 0;
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    m.Combate.Estado(10).MovimentoRestante = 6;
    try { motor.Mover(m, 10, new Pos(8, 2)); throw new Exception("andou 8"); } catch (RegraException) { }
    motor.Disparada(m, 10);
    motor.Mover(m, 10, new Pos(8, 2));
    Igual(8, m.Personagem(10)!.X);
});
Teste("lama é terreno difícil: cada casa custa o dobro (também no corpo grande)", () =>
{
    var mapa = MapaVazio(10, 5);
    var vazio = new HashSet<Pos>();
    Igual(4, Grade.MenorCaminho(mapa, new Pos(0, 0), new Pos(4, 0), vazio, vazio)!.Custo);
    for (int x = 1; x <= 4; x++) for (int y = 0; y < 5; y++) mapa.Superficies.Add(new Superficie { X = x, Y = y, Tipo = "lama" });
    Igual(8, Grade.MenorCaminho(mapa, new Pos(0, 0), new Pos(4, 0), vazio, vazio)!.Custo);
    Verdade(!Grade.Alcancaveis(mapa, new Pos(0, 0), vazio, vazio, 6).ContainsKey(new Pos(4, 0)), "alcance não caiu com a lama");
    Igual(8, Grade.MenorCaminho(mapa, new Pos(0, 0), new Pos(4, 0), vazio, vazio, 2)!.Custo);
});
Teste("superfície pega quem só atravessa (uma vez por movimento) e a lama não dá condição", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    m.Personagem(11)!.X = 9; m.Personagem(11)!.Y = 0;
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    m.Combate.Estado(10).MovimentoRestante = 6;
    m.Mapa.Superficies.Add(new Superficie { X = 2, Y = 2, Tipo = "oleo" });
    m.Mapa.Superficies.Add(new Superficie { X = 3, Y = 2, Tipo = "oleo" });
    motor.Mover(m, 10, new Pos(5, 2));
    Verdade(m.Combate.Estado(10).Condicoes.Any(c => c.Tipo == "lento"), "atravessou o óleo e não ficou lento");
    Igual(1, m.Log.Last().Texto.Split("Pisou em").Length - 1, "avisou mais de uma vez:");
    var (m2, motor2) = DuploDnd(); motor2.Iniciar(m2);
    m2.Personagem(11)!.X = 9; m2.Personagem(11)!.Y = 0;
    m2.Combate!.Indice = m2.Combate.Ordem.IndexOf(10);
    m2.Combate.Estado(10).MovimentoRestante = 6;
    m2.Mapa.Superficies.Add(new Superficie { X = 1, Y = 2, Tipo = "lama" });
    m2.Mapa.Superficies.Add(new Superficie { X = 2, Y = 2, Tipo = "lama" });
    m2.Mapa.Superficies.Add(new Superficie { X = 1, Y = 1, Tipo = "lama" });
    m2.Mapa.Superficies.Add(new Superficie { X = 1, Y = 3, Tipo = "lama" });
    motor2.Mover(m2, 10, new Pos(3, 2));
    Verdade(!m2.Combate.Estado(10).Condicoes.Any(), "lama deu condição");
    Igual(1, m2.Combate.Estado(10).MovimentoRestante, "lama não cobrou o dobro:");
    Verdade(m2.Log.Last().Texto.Contains("Terreno difícil"), "crônica não avisou");
});
Teste("mesa nova nasce no D&D, com mapa 24×16, fichas D&D e as skills de exemplo do D&D", () =>
{
    var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
    Igual(Sistemas.Dnd, m.Sistema, "sistema:"); Igual(24, m.Mapa.Largura); Igual(16, m.Mapa.Altura);
    Verdade(m.Skills.Count > 20 && m.Skills.All(s => s.Sistema == Sistemas.Dnd), "só skills do D&D (nada do Legado)");
    Verdade(m.Personagens.Concat(m.Modelos).All(p => p.SkillIds.All(id => m.Skill(id) != null)), "skill fantasma");
    Verdade(m.Personagens.Where(p => !p.Npc).All(p => p.SkillIds.Count >= 3), "cada herói começa com skills");
    Verdade(m.Modelos.Any(p => p.Nome == "Aranha Gigante") && m.Modelos.Any(p => p.Nome == "Esqueleto") && m.Modelos.Any(p => p.Nome == "Chefe Goblin"), "bestiário novo");
    Verdade(m.Consumiveis.Any(c => c.Efeito == "Pergaminho" && c.SkillId is int sid && m.Skill(sid)?.Nome == "Bola de Fogo"), "pergaminho de bola de fogo");
    Igual(12, Regras.VidaMax(m.Personagens.First(p => p.Nome == "Bram"), m));
    foreach (var p in m.Personagens.Where(p => p.NoTabuleiro))
    {
        Verdade(m.Mapa.Dentro(p.X!.Value, p.Y!.Value) && !m.Mapa.Bloqueado(p.X.Value, p.Y.Value), $"{p.Nome} em lugar ruim");
        Igual(p.VidaAtual, Regras.VidaMax(p, m), p.Nome);
    }
    Verdade(m.Personagens.All(p => p.Inventario.All(i => m.Consumiveis.Any(c => c.Id == i.RefId) || i.Tipo == "equipamento")), "item fantasma");
});
Teste("D&D: CA com armadura leve, média, pesada e escudo", () =>
{
    var (m, _) = DuploDnd(); var g = m.Personagem(10)!; // DES 18 (+4)
    m.Equipamentos.Add(new Equipamento { Id = 20, Tipo = TipoEquipamento.Armadura, TipoArmadura = "leve", CaBase = 11 });
    m.Equipamentos.Add(new Equipamento { Id = 21, Tipo = TipoEquipamento.Armadura, TipoArmadura = "media", CaBase = 14 });
    m.Equipamentos.Add(new Equipamento { Id = 22, Tipo = TipoEquipamento.Armadura, TipoArmadura = "pesada", CaBase = 18, BonusMagico = 1 });
    m.Equipamentos.Add(new Equipamento { Id = 23, Tipo = TipoEquipamento.Escudo, Armadura = 2 });
    m.Equipamentos.Add(new Equipamento { Id = 24, Tipo = TipoEquipamento.Amuleto, BonusCa = 1, Sintonizacao = true });
    g.ArmaduraId = 20; Igual(15, RegrasDnd.Ca(g, m), "leve");
    g.ArmaduraId = 21; Igual(16, RegrasDnd.Ca(g, m), "média (DES até +2)");
    g.ArmaduraId = 22; Igual(19, RegrasDnd.Ca(g, m), "pesada +1");
    g.SecundariaId = 23; g.MagicosIds.Add(24); Igual(22, RegrasDnd.Ca(g, m), "escudo e anel");
});
Teste("D&D: arma com acuidade usa a DES quando é melhor; +1 soma no acerto", () =>
{
    var (m, _) = DuploDnd(); var g = m.Personagem(10)!; // FOR 16 (+3), DES 18 (+4)
    m.Equipamentos.Add(new Equipamento { Id = 30, Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 6, Propriedades = new() { "acuidade", "leve" }, BonusMagico = 1 });
    g.ArmaId = 30;
    Igual(Atributo.Des, RegrasDnd.AtributoArma(g, m.Equipamento(30), m));
    Igual(2 + 4 + 1, RegrasDnd.AcertoArma(g, m.Equipamento(30), m));
});
Teste("D&D: duas armas leves: a mão secundária ataca como ação bônus depois do ataque", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    m.Equipamentos.Add(new Equipamento { Id = 31, Nome = "Adaga", Tipo = TipoEquipamento.Arma, Quantidade = 1, Faces = 4, Propriedades = new() { "leve", "acuidade" } });
    var g = m.Personagem(10)!; g.ArmaId = 31; g.SecundariaId = 31;
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    var est = m.Combate.Estado(10); est.AcaoUsada = est.BonusUsada = est.Atacou = false;
    try { motor.Atacar(m, 10, new Pos(1, 2), true); throw new Exception("atacou com a secundária antes"); } catch (RegraException) { }
    motor.Atacar(m, 10, new Pos(1, 2));
    if (m.Personagem(11)!.Vivo) { motor.Atacar(m, 10, new Pos(1, 2), true); Verdade(est.BonusUsada, "gastou o bônus"); }
});
Teste("D&D: consumível de dano com CD: quem passa leva metade", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    var bomba = new Consumivel { Id = 40, Nome = "Bomba", Efeito = "Dano", Quantidade = 4, Faces = 6, Alcance = 5, Raio = 1, Cd = 30, Resistencia = Atributo.Des };
    m.Consumiveis.Add(bomba);
    var g = m.Personagem(10)!; g.Inventario.Add(new ItemInventario { Id = 41, Tipo = "consumivel", RefId = 40, Quantidade = 1 });
    var orc = m.Personagem(11)!; orc.X = 5; orc.Y = 2; orc.VidaAtual = 999; orc.Dnd.VidaMax = 999;
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10); m.Combate.Estado(10).AcaoUsada = false;
    motor.UsarItem(m, 10, 41, new Pos(5, 2));
    var e = m.Log.Last(x => x.Tipo == "acao");
    Verdade(e.Texto.Contains("contra CD 30") && e.Texto.Contains("falhou"), "CD 30 ninguém passa");
    Igual(999 - e.Rolagens[0].Total, orc.VidaAtual);
});
Teste("D&D: pergaminho lança a magia sem gastar espaço", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    m.Consumiveis.Add(new Consumivel { Id = 50, Nome = "Pergaminho de Bola", Efeito = "Pergaminho", SkillId = 5 });
    var g = m.Personagem(10)!; g.SkillIds.Remove(5);
    g.Inventario.Add(new ItemInventario { Id = 51, Tipo = "consumivel", RefId = 50, Quantidade = 1 });
    var orc = m.Personagem(11)!; orc.X = 5; orc.Y = 2;
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10); m.Combate.Estado(10).AcaoUsada = false;
    motor.UsarItem(m, 10, 51, new Pos(5, 2));
    Igual(0, g.Dnd.EspacosUsados[2], "não gastou espaço");
    Verdade(!g.Inventario.Any(i => i.Id == 51), "pergaminho acabou");
    Verdade(m.Log.Any(x => x.Texto.Contains("lida do pergaminho")), "crônica");
});
Teste("D&D: subir de nível dá vida; nível 4 dá 2 pontos de atributo (máx. 20)", () =>
{
    var (m, _) = DuploDnd(); var g = m.Personagem(10)!; // CON 10, dado d8
    g.Level = 2; RegrasDnd.SubirNivel(g); Igual(25, g.Dnd.VidaMax, "20 + 5");
    Igual(0, RegrasDnd.PontosLivres(g));
    g.Level = 4; Igual(2, RegrasDnd.PontosLivres(g));
    g.Level = 8; Igual(4, RegrasDnd.PontosLivres(g));
    g.Dnd.PontosAtributoUsados = 4; Igual(0, RegrasDnd.PontosLivres(g));
});
Teste("D&D: skill do Legado não vale na mesa D&D", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    m.Skills.Add(new Skill { Id = 7, Nome = "Velha", Categoria = CategoriaSkill.Dano, Alcance = 1 });
    m.Personagem(10)!.SkillIds.Add(7);
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    try { motor.UsarSkill(m, 10, 7, new Pos(1, 2)); throw new Exception("usou skill do Legado"); } catch (RegraException) { }
});

Teste("D&D: usos por descanso acabam e voltam no descanso certo", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    m.Skills.Add(new Skill { Id = 8, Nome = "Golpe", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Dano, Alcance = 1, Quantidade = 1, Faces = 6,
        Teste = "nenhum", UsosPorDescanso = 1, VoltaNoDescanso = "curto" });
    m.Skills.Add(new Skill { Id = 9, Nome = "Fôlego", Sistema = Sistemas.Dnd, Categoria = CategoriaSkill.Buff, Afeta = AlvoPermitido.Proprio, Atributo = Atributo.Con,
        Quantidade = 2, DuracaoBuff = 1, Uso = "bonus", UsosPorDescanso = 1, VoltaNoDescanso = "longo" });
    var g = m.Personagem(10)!; g.SkillIds.AddRange(new[] { 8, 9 });
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    motor.UsarSkill(m, 10, 8, new Pos(1, 2));
    motor.UsarSkill(m, 10, 9, new Pos(0, 2));
    Igual(0, RegrasDnd.UsosLivres(g, m.Skill(8)!)); Igual(0, RegrasDnd.UsosLivres(g, m.Skill(9)!));
    Verdade(m.Log.Any(x => x.Texto.Contains("sobram 0 de 1 até o descanso curto")), "crônica conta os usos");
    m.Combate.Estado(10).AcaoUsada = false;
    try { motor.UsarSkill(m, 10, 8, new Pos(1, 2)); throw new Exception("usou sem usos"); } catch (RegraException) { }
    motor.Encerrar(m);
    new MotorCombate(new Dados(new Random(1))).DescansoCurto(m);
    Igual(1, RegrasDnd.UsosLivres(g, m.Skill(8)!), "curto devolve o golpe");
    Igual(0, RegrasDnd.UsosLivres(g, m.Skill(9)!), "curto não devolve o de descanso longo");
    MotorCombate.DescansoLongo(m);
    Igual(1, RegrasDnd.UsosLivres(g, m.Skill(9)!), "longo devolve tudo");
});

Teste("D&D: sorte suave põe piso na metade do dado de dano (só heróis)", () =>
{
    int vistos = 0;
    for (int seed = 1; seed <= 30; seed++)
    {
        var (m, motor) = DuploDnd(seed); m.SorteSuave = "herois"; motor.Iniciar(m);
        int at = m.Combate!.AtualId!.Value; var alvo = at == 10 ? new Pos(1, 2) : new Pos(0, 2);
        motor.Atacar(m, at, alvo);
        var dano = m.Log.Last(x => x.Tipo == "acao").Rolagens.FirstOrDefault(r => r.Rotulo.StartsWith("Dano"));
        if (dano == null) continue;
        vistos++;
        if (at == 10) Verdade(dano.Finais.All(f => f >= 4), "herói: d8 no mínimo 4");
        else Igual(1, dano.Piso, "inimigo rola livre");
    }
    Verdade(vistos > 3, "precisava ver golpes");
});

Teste("D&D: atacar herói caído tem vantagem; de perto é crítico e conta duas falhas", () =>
{
    int vistos = 0;
    for (int seed = 1; seed <= 40 && vistos < 3; seed++)
    {
        var (m, motor) = DuploDnd(seed); motor.Iniciar(m);
        var g = m.Personagem(10)!; var orc = m.Personagem(11)!;
        m.Personagens.Add(new Personagem { Id = 12, Nome = "Amigo", X = 5, Y = 0, Dnd = new FichaDnd { VidaMax = 10 } });
        m.Personagem(12)!.VidaAtual = 10; m.Combate!.Ordem.Add(12);
        g.VidaAtual = 0;
        m.Combate.Indice = m.Combate.Ordem.IndexOf(11);
        motor.Atacar(m, 11, new Pos(0, 2));
        var e = m.Log.Last(x => x.Tipo == "acao");
        Verdade(e.Rolagens.Count(r => r.Faces == 20) == 2, "rolou com vantagem (2d20)");
        if (e.Rolagens.Any(r => r.Rotulo.StartsWith("Dano")))
        {
            vistos++;
            Verdade(e.Texto.Contains("duas falhas"), "golpe de perto em caído é crítico: duas falhas");
            Igual(2, g.Dnd.Falhas); Igual(0, g.VidaAtual);
            Verdade(!m.Log.Any(x => x.Tipo == "morte" && x.Texto.Contains("Guerreira caiu")), "não anuncia a queda de novo");
        }
    }
    Verdade(vistos > 0, "precisava ver um acerto");
});

Teste("D&D: ataque extra no nível 5 deixa atacar duas vezes com a mesma ação", () =>
{
    var (m, motor) = DuploDnd(); motor.Iniciar(m);
    var g = m.Personagem(10)!; g.Level = 5; g.Dnd.AtaquesExtras = 1;
    m.Personagem(11)!.Dnd.VidaMax = 200; m.Personagem(11)!.VidaAtual = 200;
    Igual(2, RegrasDnd.AtaquesPorAcao(g));
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    motor.Atacar(m, 10, new Pos(1, 2));
    motor.Atacar(m, 10, new Pos(1, 2));
    Verdade(m.Log.Any(x => x.Texto.Contains("(ataque 2 de 2)")), "crônica conta os ataques");
    try { motor.Atacar(m, 10, new Pos(1, 2)); throw new Exception("deixou um 3º ataque"); } catch (RegraException) { }
    g.Level = 4; Igual(1, RegrasDnd.AtaquesPorAcao(g), "antes do 5, um só");
});
Teste("D&D: tipo de conjurador põe os espaços de magia pela tabela do nível", () =>
{
    var (m, _) = DuploDnd(); var g = m.Personagem(10)!;
    g.Dnd.Conjurador = "completo"; g.Level = 5; RegrasDnd.AplicarConjurador(g);
    Verdade(g.Dnd.Espacos.Take(3).SequenceEqual(new[] { 4, 3, 2 }), "completo nível 5 = 4/3/2");
    g.Dnd.Conjurador = "meio"; RegrasDnd.AplicarConjurador(g);
    Verdade(g.Dnd.Espacos.Take(2).SequenceEqual(new[] { 4, 2 }), "meio nível 5 = 4/2");
    g.Level = 1; RegrasDnd.AplicarConjurador(g); Igual(0, g.Dnd.Espacos.Sum(), "meio começa no 2");
    g.Dnd.Conjurador = "completo"; g.Level = 2; RegrasDnd.AplicarConjurador(g); g.Level = 3;
    var txt = RegrasDnd.SubirNivel(g);
    Verdade(txt.Contains("Espaços de magia agora 4/2"), "subir de nível anuncia os espaços novos");
    g.Dnd.Conjurador = "manual"; g.Dnd.Espacos = new() { 9, 0, 0, 0, 0, 0, 0, 0, 0 }; RegrasDnd.AplicarConjurador(g);
    Igual(9, g.Dnd.Espacos[0], "manual não mexe");
});

Teste("D&D: mesa nova vem com os 4 arquétipos e o equipamento sugerido existe", () =>
{
    var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
    Verdade(m.Arquetipos.Select(a => a.Nome).SequenceEqual(new[] { "Combatente", "Conjurador", "Especialista", "Híbrido" }), "os quatro");
    Verdade(m.Arquetipos.All(a => a.Prioridade.Distinct().Count() == 6), "prioridade com os seis");
    Verdade(m.Arquetipos.All(a => a.ArmaId != null && m.Equipamento(a.ArmaId) != null), "arma sugerida existe na mesa");
    var bram = m.Personagens.First(p => p.Nome == "Bram");
    Igual(2, bram.Dnd.AtaquesExtras); Igual("nenhum", bram.Dnd.Conjurador);
});

Teste("D&D: subir de nível deixa uma nota só para o mestre", () =>
{
    var (m, motor) = DuploDnd(); var g = m.Personagem(10)!;
    g.Level = 4; g.Dnd.Conjurador = "completo"; RegrasDnd.AplicarConjurador(g);
    motor.DarXp(m, g, Regras.XpParaSubir(4));
    Igual(5, g.Level);
    var nota = m.Log.Last(x => x.Texto.StartsWith("📈"));
    Verdade(nota.Privado && nota.Jogadores.Count == 0, "só o mestre vê");
    Verdade(nota.Texto.Contains("magia de 3º nível"), "avisa o nível de magia novo");
    var orc = m.Personagem(11)!; int antes = m.Log.Count(x => x.Texto.StartsWith("📈"));
    motor.DarXp(m, orc, 1000);
    Igual(antes, m.Log.Count(x => x.Texto.StartsWith("📈")), "NPC não gera nota");
});

Teste("D&D: Bola de Fogo do pergaminho pega todo mundo na área e quem passa leva metade", () =>
{
    var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
    var motor = new MotorCombate(new Dados(new Random(3)));
    var lyra = m.Personagens.First(p => p.Nome == "Lyra");
    var perg = lyra.Inventario.First(i => m.Consumiveis.FirstOrDefault(c => c.Id == i.RefId)?.Efeito == "Pergaminho");
    var orc = m.Personagens.First(p => p.Nome == "Orc Brutamontes");
    // a Lyra vai para uma casa livre com visão do orc, a 8 casas
    var lugar = Enumerable.Range(0, m.Mapa.Largura).SelectMany(x => Enumerable.Range(0, m.Mapa.Altura).Select(y => new Pos(x, y)))
        .First(c => Grade.Distancia(c, new Pos(orc.X!.Value, orc.Y!.Value)) == 8 && !m.Mapa.Bloqueado(c.X, c.Y)
            && !m.Personagens.Any(p => p.X == c.X && p.Y == c.Y) && Grade.LinhaDeVisao(m.Mapa, c, new Pos(orc.X.Value, orc.Y.Value)));
    lyra.X = lugar.X; lyra.Y = lugar.Y;
    motor.Iniciar(m);
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(lyra.Id);
    motor.UsarItem(m, lyra.Id, perg.Id, new Pos(orc.X!.Value, orc.Y!.Value));
    var e = m.Log.Last(x => x.Tipo == "acao");
    Verdade(e.Texto.Contains("Bola de Fogo") && e.Texto.Contains("pergaminho"), "crônica cita o pergaminho");
    Verdade(e.Rolagens.Any(r => r.Faces == 6 && r.Naturais.Count == 8), "rolou 8d6");
    Verdade(!lyra.Inventario.Any(i => i.Id == perg.Id), "pergaminho some depois de usado");
});
Teste("D&D: golpe que soma o modificador usa o atributo da skill no acerto (não o de magia)", () =>
{
    var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
    var motor = new MotorCombate(new Dados(new Random(5)));
    var bram = m.Personagens.First(p => p.Nome == "Bram");
    var goblin = m.Personagens.First(p => p.Nome == "Goblin Batedor");
    bram.X = goblin.X - 1; bram.Y = goblin.Y;
    motor.Iniciar(m);
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(bram.Id);
    var golpe = m.Skills.First(s => s.Nome == "Golpe Poderoso");
    motor.UsarSkill(m, bram.Id, golpe.Id, new Pos(goblin.X!.Value, goblin.Y!.Value));
    var acerto = m.Log.Last(x => x.Tipo == "acao").Rolagens.First(r => r.Faces == 20);
    Igual(RegrasDnd.Prof(bram) + RegrasDnd.ModDe(bram, Atributo.For, m), acerto.Bonus, "acerto = prof + FOR");
});

Teste("D&D: cada skill de exemplo funciona com quem a tem (sem erro)", () =>
{
    var usadas = new List<string>();
    var base0 = new Mesa(); Exemplos.Preencher(base0); Exemplos.ParaDnd(base0);
    foreach (var sk in base0.Skills)
    {
        var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
        var s = m.Skills.First(x => x.Nome == sk.Nome);
        var quem = m.Personagens.FirstOrDefault(p => p.SkillIds.Contains(s.Id));
        if (quem == null)
        {
            // skill de monstro do bestiário ou sem dono: dá para o Xamã (que é NPC) ou para a Lyra
            quem = m.Personagens.First(p => p.Nome == (s.Afeta == AlvoPermitido.Inimigos ? "Xamã Goblin" : "Lyra"));
            quem.SkillIds.Add(s.Id);
        }
        quem.Level = 5; quem.Dnd.Espacos = new() { 4, 3, 2, 0, 0, 0, 0, 0, 0 };
        // abre espaço: todo mundo fora do tabuleiro, menos quem usa e um alvo do outro lado
        foreach (var p in m.Personagens) { p.X = null; p.Y = null; }
        var alvo = m.Personagens.First(p => p.Npc != quem.Npc && p.InvocadoPor == null);
        var amigo = m.Personagens.First(p => p.Npc == quem.Npc && p.Id != quem.Id && p.InvocadoPor == null);
        m.Mapa.Obstaculos.Clear(); m.Mapa.Superficies.Clear();
        quem.X = 5; quem.Y = 5; alvo.X = 6; alvo.Y = 5; amigo.X = 5; amigo.Y = 6;
        new MotorCombate(new Dados(new Random(1))).Iniciar(m);
        var motor = new MotorCombate(new Dados(new Random(2)));
        m.Combate!.Indice = m.Combate.Ordem.IndexOf(quem.Id);
        var mira = s.Categoria switch
        {
            CategoriaSkill.Teleporte or CategoriaSkill.Invocacao => new Pos(5, 3),
            CategoriaSkill.Cura or CategoriaSkill.Buff => s.Afeta == AlvoPermitido.Proprio || s.Alcance == 0 ? new Pos(5, 5) : new Pos(5, 6),
            _ => new Pos(6, 5),
        };
        int antes = m.Log.Count;
        motor.UsarSkill(m, quem.Id, s.Id, mira);
        Verdade(m.Log.Count > antes, $"{s.Nome}: nada na crônica");
        usadas.Add(s.Nome);
    }
    Igual(base0.Skills.Count, usadas.Count, "todas usadas");
});

Teste("criatura grande: ocupa 2×2, é atingida por qualquer casa e conta distância do corpo", () =>
{
    var (m, motor) = DuploDnd();
    var orc = m.Personagem(11)!; orc.Tamanho = 2; orc.X = 2; orc.Y = 1;   // ocupa (2,1) (3,1) (2,2) (3,2)
    Verdade(new[] { new Pos(2, 1), new Pos(3, 1), new Pos(2, 2), new Pos(3, 2) }.All(c => MotorCombate.PersonagemEm(m, c) == orc), "as 4 casas são dele");
    Verdade(MotorCombate.PersonagemEm(m, new Pos(4, 2)) == null, "fora do corpo");
    Igual(1, Grade.DistanciaCorpos(new Pos(1, 2), 1, orc.Ancora, 2), "casa (1,2) fica colada no corpo");
    Igual(2, Grade.DistanciaCorpos(new Pos(0, 2), 1, orc.Ancora, 2), "casa (0,2) fica a 2");
    Igual(0 + 1, Grade.DistanciaCorpos(new Pos(4, 3), 1, orc.Ancora, 2), "a diagonal de baixo também é colada");
    motor.Iniciar(m);
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    m.Personagem(10)!.X = 1; m.Personagem(10)!.Y = 2;
    motor.Atacar(m, 10, new Pos(3, 1)); // clica na casa mais longe do orc: vale, é o mesmo corpo
    Verdade(m.Log.Last(x => x.Tipo == "acao").Texto.Contains("Orc"), "atacou o orc");
});
Teste("criatura grande: só anda onde o corpo cabe e não atravessa corredor estreito", () =>
{
    var (m, motor) = DuploDnd();
    var orc = m.Personagem(11)!; orc.Tamanho = 2; orc.X = 6; orc.Y = 0;
    m.Personagem(10)!.X = 0; m.Personagem(10)!.Y = 4;
    // parede em x=5, com um buraco de 1 casa em y=2
    foreach (var y in new[] { 0, 1, 3, 4 }) m.Mapa.Obstaculos.Add(new ObjetoMapa(5, y, "muro"));
    motor.Iniciar(m);
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(11);
    m.Combate.Estado(11).MovimentoRestante = 20;
    try { motor.Mover(m, 11, new Pos(2, 1)); throw new Exception("passou pelo buraco de 1 casa"); } catch (RegraException) { }
    motor.Mover(m, 11, new Pos(8, 3));
    Igual(8, orc.X); Igual(3, orc.Y);
    try { motor.Mover(m, 11, new Pos(9, 3)); throw new Exception("saiu do mapa pela metade"); } catch (RegraException) { }
    // a guerreira (1 casa) passa pelo buraco
    m.Combate.Indice = m.Combate.Ordem.IndexOf(10); m.Combate.Estado(10).MovimentoRestante = 20;
    motor.Mover(m, 10, new Pos(6, 2));
    Igual(6, m.Personagem(10)!.X);
});
Teste("criatura grande: bola de fogo que pega duas casas dela dá dano uma vez só", () =>
{
    var (m, motor) = DuploDnd();
    var orc = m.Personagem(11)!; orc.Tamanho = 2; orc.X = 5; orc.Y = 1; orc.Dnd.VidaMax = 200; orc.VidaAtual = 200;
    motor.Iniciar(m);
    m.Combate!.Indice = m.Combate.Ordem.IndexOf(10);
    motor.UsarSkill(m, 10, 5, new Pos(5, 2)); // raio 1 em volta de (5,2) pega (5,1) (6,1) (5,2) (6,2)
    var e = m.Log.Last(x => x.Tipo == "acao");
    Igual(1, e.Rolagens.Count(r => r.Rotulo.StartsWith("Resistência")), "uma resistência só");
});

Teste("D&D: descanso longo vale para todos os vivos, inimigos também; os mortos continuam mortos", () =>
{
    var m = new Mesa(); Exemplos.Preencher(m); Exemplos.ParaDnd(m);
    var xama = m.Personagens.First(p => p.Nome == "Xamã Goblin");
    var orc = m.Personagens.First(p => p.Nome == "Orc Brutamontes");
    var gob = m.Personagens.First(p => p.Nome == "Goblin Batedor");
    var lyra = m.Personagens.First(p => p.Nome == "Lyra");
    xama.VidaAtual = 1; xama.Dnd.EspacosUsados[0] = 2;
    var investida = m.Skills.First(s => s.Nome == "Investida Brutal");
    orc.Dnd.UsosGastos[investida.Id] = 1; orc.VidaAtual = 3;
    gob.VidaAtual = 0; gob.Dnd.Morto = true;
    lyra.VidaAtual = 2;
    MotorCombate.DescansoLongo(m);
    Igual(Regras.VidaMax(xama, m), xama.VidaAtual, "xamã com vida cheia");
    Igual(0, xama.Dnd.EspacosUsados[0], "xamã com espaços de volta");
    Igual(Regras.VidaMax(orc, m), orc.VidaAtual, "orc com vida cheia");
    Igual(1, RegrasDnd.UsosLivres(orc, investida), "orc com a investida de volta");
    Igual(0, gob.VidaAtual, "goblin morto continua morto");
    Igual(Regras.VidaMax(lyra, m), lyra.VidaAtual, "heroína com vida cheia");
    var fund = m.Personagens.First(p => p.Nome == "Goblin Fundeiro"); fund.VidaAtual = 0; // zerado pelo mestre, sem marcar morto
    MotorCombate.DescansoLongo(m);
    Igual(0, fund.VidaAtual, "inimigo a 0 não volta");
    Verdade(m.Log.Last().Texto.Contains("NPCs e inimigos"), "crônica diz que valeu para os inimigos");
});


Console.WriteLine("\nContas e acesso às mesas");
void Recusa(Action a, string trecho)
{
    try { a(); }
    catch (RegraException ex) { Verdade(ex.Message.Contains(trecho), $"mensagem inesperada: {ex.Message}"); return; }
    throw new Exception($"devia recusar ({trecho})");
}
Teste("conta: e-mail vira minúsculo e sem espaços", () => Igual("ana@ex.com", RpgTabuleiro.Infra.Contas.NormalizarEmail("  Ana@Ex.COM ")));
Teste("conta: e-mails inválidos são recusados", () =>
{
    foreach (var e in new[] { "", "ana", "ana@", "@ex.com", "ana@ex", "a b@ex.com", "ana@@ex.com", "ana@.com", "ana@ex." })
        Verdade(!RpgTabuleiro.Infra.Contas.EmailValido(e), $"aceitou {e}");
    Verdade(RpgTabuleiro.Infra.Contas.EmailValido("ana.souza+rpg@mail.com.br"), "recusou e-mail válido");
});
Teste("conta: cadastro confere nome, e-mail e tamanho da senha", () =>
{
    Recusa(() => RpgTabuleiro.Infra.Contas.ValidarCadastro(" ", "a@b.co", "12345678"), "nome");
    Recusa(() => RpgTabuleiro.Infra.Contas.ValidarCadastro(new string('x', 41), "a@b.co", "12345678"), "até 40");
    Recusa(() => RpgTabuleiro.Infra.Contas.ValidarCadastro("Ana", "a@b", "12345678"), "e-mail");
    Recusa(() => RpgTabuleiro.Infra.Contas.ValidarCadastro("Ana", "a@b.co", "1234567"), "pelo menos 8");
    Recusa(() => RpgTabuleiro.Infra.Contas.ValidarCadastro("Ana", "a@b.co", new string('x', 129)), "até 128");
    Igual("a@b.co", RpgTabuleiro.Infra.Contas.ValidarCadastro("Ana", "A@B.co", "12345678"));
});
Teste("conta: senha guardada só como hash, e confere certo e errado", () =>
{
    var c = new RpgTabuleiro.Infra.Conta { Email = "ana@ex.com" };
    RpgTabuleiro.Infra.Contas.DefinirSenha(c, "segredo-bom");
    Verdade(!c.SenhaHash.Contains("segredo-bom"), "senha em texto no hash");
    var agora = DateTimeOffset.UtcNow;
    Igual(RpgTabuleiro.Infra.Contas.Login.SenhaErrada, RpgTabuleiro.Infra.Contas.Conferir(c, "outra", agora));
    Igual(1, c.FalhasSeguidas);
    Igual(RpgTabuleiro.Infra.Contas.Login.Ok, RpgTabuleiro.Infra.Contas.Conferir(c, "segredo-bom", agora));
    Igual(0, c.FalhasSeguidas, "acertar zera os erros");
});
Teste("conta: e-mail sem cadastro dá 'senha errada' (não entrega quem tem conta)", () =>
    Igual(RpgTabuleiro.Infra.Contas.Login.SenhaErrada, RpgTabuleiro.Infra.Contas.Conferir(null, "qualquer", DateTimeOffset.UtcNow)));
Teste("conta: 5 erros seguidos travam; a espera cresce e para em 60 min", () =>
{
    Igual<TimeSpan?>(null, RpgTabuleiro.Infra.Contas.Espera(4));
    Igual<TimeSpan?>(TimeSpan.FromMinutes(1), RpgTabuleiro.Infra.Contas.Espera(5));
    Igual<TimeSpan?>(TimeSpan.FromMinutes(4), RpgTabuleiro.Infra.Contas.Espera(7));
    Igual<TimeSpan?>(TimeSpan.FromMinutes(60), RpgTabuleiro.Infra.Contas.Espera(30));
    var c = new RpgTabuleiro.Infra.Conta { Email = "ana@ex.com" };
    RpgTabuleiro.Infra.Contas.DefinirSenha(c, "segredo-bom");
    var agora = DateTimeOffset.UtcNow;
    for (int i = 0; i < 5; i++) RpgTabuleiro.Infra.Contas.Conferir(c, "errada", agora);
    Igual(RpgTabuleiro.Infra.Contas.Login.Bloqueada, RpgTabuleiro.Infra.Contas.Conferir(c, "segredo-bom", agora), "travada mesmo com a senha certa");
    Igual(RpgTabuleiro.Infra.Contas.Login.Ok, RpgTabuleiro.Infra.Contas.Conferir(c, "segredo-bom", agora.AddMinutes(2)), "passou a espera");
});
Teste("conta: trocar a senha muda o carimbo (derruba as outras sessões) e zera a trava", () =>
{
    var c = new RpgTabuleiro.Infra.Conta { FalhasSeguidas = 9, BloqueadaAte = DateTimeOffset.UtcNow.AddHours(1) };
    var antes = c.Carimbo;
    RpgTabuleiro.Infra.Contas.DefinirSenha(c, "nova-senha");
    Verdade(c.Carimbo != antes, "carimbo igual");
    Igual(0, c.FalhasSeguidas);
    Igual<DateTimeOffset?>(null, c.BloqueadaAte);
});
Teste("conta: senha provisória tem 12 letras sem as que se confundem", () =>
{
    var s = RpgTabuleiro.Infra.Contas.SenhaProvisoria();
    Igual(12, s.Length);
    Verdade(!s.Any(ch => "0O1lIi".Contains(ch)), $"letra confusa em {s}");
});
Teste("convite: código comparado certo, e vazio nunca vale", () =>
{
    var cod = RpgTabuleiro.Infra.Contas.NovoCodigoConvite();
    Igual(24, cod.Length);
    Verdade(RpgTabuleiro.Infra.Contas.MesmoCodigo(cod, cod), "o mesmo código não bateu");
    Verdade(!RpgTabuleiro.Infra.Contas.MesmoCodigo(cod, cod[..^1] + "x"), "código diferente bateu");
    Verdade(!RpgTabuleiro.Infra.Contas.MesmoCodigo("", ""), "código vazio bateu");
});
Teste("mesa: o dono é o mestre, a conta do jogador acha o lugar dele, quem é de fora não é nada", () =>
{
    var dono = Guid.NewGuid(); var ana = Guid.NewGuid(); var estranho = Guid.NewGuid();
    var m = new Mesa { DonoId = dono };
    m.Jogadores.Add(new Jogador { Id = 7, Nome = "Ana", ContaId = ana });
    m.Jogadores.Add(new Jogador { Id = 8, Nome = "Sem conta", ContaId = null });
    var qd = RpgTabuleiro.Api.Quem.De(m, dono);
    Verdade(qd.Mestre && qd.Membro, "dono não é mestre");
    var qa = RpgTabuleiro.Api.Quem.De(m, ana);
    Verdade(!qa.Mestre && qa.Jogador?.Id == 7 && qa.Membro, "Ana não achou o lugar dela");
    Verdade(!RpgTabuleiro.Api.Quem.De(m, estranho).Membro, "estranho entrou");
    Verdade(!RpgTabuleiro.Api.Quem.De(m, null).Membro, "sem login entrou");
    // lugar cuja conta foi apagada não é de ninguém (Guid.Empty não pode pegar o lugar sem conta)
    Verdade(!RpgTabuleiro.Api.Quem.De(m, Guid.Empty).Membro, "Guid vazio entrou");
});
Teste("mesa: só o mestre recebe o código do convite", () =>
{
    var m = new Mesa { CodigoConvite = "segredo" };
    string Codigo(object v) => System.Text.Json.JsonSerializer.Serialize(v, RpgTabuleiro.Infra.MesaStore.Json);
    Verdade(Codigo(RpgTabuleiro.Infra.Visao.Para(m, true, null)).Contains("segredo"), "mestre não recebeu");
    Verdade(!Codigo(RpgTabuleiro.Infra.Visao.Para(m, false, 1)).Contains("segredo"), "jogador recebeu o código");
});


Teste("convidado: não tem senha, então nunca entra por e-mail e senha", () =>
{
    var c = new RpgTabuleiro.Infra.Conta { Nome = "Bia" };
    Verdade(c.Convidado, "conta sem e-mail devia ser convidado");
    Igual(RpgTabuleiro.Infra.Contas.Login.SenhaErrada, RpgTabuleiro.Infra.Contas.Conferir(c, "", DateTimeOffset.UtcNow));
});
Teste("convidado: salvar o lugar pede e-mail válido e senha; conta salva não salva de novo", () =>
{
    var c = new RpgTabuleiro.Infra.Conta { Nome = "Bia" };
    Recusa(() => RpgTabuleiro.Infra.Contas.ValidarSalvarLugar(c, "bia", "12345678"), "e-mail");
    Recusa(() => RpgTabuleiro.Infra.Contas.ValidarSalvarLugar(c, "bia@ex.com", "123"), "pelo menos 8");
    Igual("bia@ex.com", RpgTabuleiro.Infra.Contas.ValidarSalvarLugar(c, " Bia@Ex.com ", "12345678"));
    c.Email = "bia@ex.com";
    Recusa(() => RpgTabuleiro.Infra.Contas.ValidarSalvarLugar(c, "outro@ex.com", "12345678"), "já está salva");
});
Teste("mesa: tirar um jogador tira o lugar e deixa os heróis dele sem dono", () =>
{
    var m = new Mesa();
    var bia = new Jogador { Id = 5, Nome = "Bia", ContaId = Guid.NewGuid() };
    m.Jogadores.Add(bia); m.Jogadores.Add(new Jogador { Id = 6, Nome = "Caio" });
    m.Personagens.Add(new Personagem { Id = 1, Nome = "Heroína", JogadorId = 5 });
    m.Personagens.Add(new Personagem { Id = 2, Nome = "Herói", JogadorId = 6 });
    RpgTabuleiro.Infra.MesaStore.RemoverJogador(m, bia, "🚪 O mestre tirou Bia da mesa.");
    Verdade(m.Jogadores.All(j => j.Id != 5), "Bia continua na mesa");
    Igual<int?>(null, m.Personagens[0].JogadorId, "herói da Bia");
    Igual<int?>(6, m.Personagens[1].JogadorId, "herói do Caio não podia mudar");
    Verdade(!RpgTabuleiro.Api.Quem.De(m, bia.ContaId).Membro, "Bia ainda é membro");
    Verdade(m.Log.Last().Texto.Contains("tirou Bia"), "crônica não registrou");
});


Console.WriteLine("\nEspaço por conta");
Teste("espaço: cabe até a cota exata; um byte a mais não cabe", () =>
{
    long mb = 1024 * 1024;
    Igual<string?>(null, RpgTabuleiro.Infra.Espaco.Falta(50 * mb, 10 * mb, 60, true));
    Verdade(RpgTabuleiro.Infra.Espaco.Falta(50 * mb, 10 * mb + 1, 60, true) != null, "passou da cota e deixou");
});
Teste("espaço: o mestre ouve o que fazer; o jogador, que avise o mestre", () =>
{
    long mb = 1024 * 1024;
    var mestre = RpgTabuleiro.Infra.Espaco.Falta(59 * mb, 2 * mb, 60, true)!;
    Verdade(mestre.Contains("de 60 MB") && mestre.Contains("limpe as imagens sem uso"), mestre);
    Verdade(RpgTabuleiro.Infra.Espaco.Falta(59 * mb, 2 * mb, 60, false)!.Contains("vise o mestre"), "jogador sem aviso");
});
Teste("espaço: imagem que não cabe não diz que o espaço acabou", () =>
{
    long mb = 1024 * 1024;
    var naoCabe = RpgTabuleiro.Infra.Espaco.Falta(53 * mb, 14 * mb, 60, true)!;
    Verdade(naoCabe.Contains("não cabe") && !naoCabe.Contains("acabou"), naoCabe);
    var cheio = RpgTabuleiro.Infra.Espaco.Falta(60 * mb, 1, 60, true)!;
    Verdade(cheio.Contains("acabou"), cheio);
    Verdade(RpgTabuleiro.Infra.Espaco.Falta(53 * mb, 14 * mb, 60, false)!.Contains("avise o mestre"), "jogador: não cabe");
});
Teste("espaço: os planos são 60 (grátis), 250 e 512 MB", () =>
{
    Verdade(RpgTabuleiro.Infra.Espaco.PlanosMb.SequenceEqual(new[] { 60, 250, 512 }), "planos mudaram");
    Igual(60, new RpgTabuleiro.Infra.Conta().CotaMb, "conta nova");
});
Teste("espaço: imagem sem uso é a que nenhuma parte da mesa cita", () =>
{
    var urls = new[] { "/uploads/ab12/fundo1.png", "/uploads/ab12/fundo2.png", "/uploads/ab12/bonecos/3-x.png" };
    var refs = "{\"mapa\":{\"imagemFundo\":\"/uploads/ab12/fundo2.png\"},\"p\":[{\"imagem\":\"/uploads/ab12/bonecos/3-x.png\"}]}";
    var livres = RpgTabuleiro.Infra.Espaco.SemUso(urls, refs);
    Verdade(livres.SequenceEqual(new[] { "/uploads/ab12/fundo1.png" }), string.Join(",", livres));
});
Teste("espaço: MB com vírgula e uma casa abaixo de 10", () =>
{
    Igual("1,5", RpgTabuleiro.Infra.Espaco.Mb(1536 * 1024));
    Igual("58", RpgTabuleiro.Infra.Espaco.Mb(58 * 1024 * 1024));
});



Console.WriteLine($"\n{ok} passaram, {falhas} falharam.\n");
return falhas == 0 ? 0 : 1;

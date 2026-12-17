using RpgTabuleiro.Dominio;
using static Ajuda;

/// <summary>Contas e acesso às mesas.</summary>
public static class TestesContas
{
    public static void Rodar()
    {
        Console.WriteLine("\nContas e acesso às mesas");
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
        Teste("conta: suspensa só aparece com a senha certa (senha errada não entrega a suspensão)", () =>
        {
            var c = new RpgTabuleiro.Infra.Conta { Email = "bia@ex.com", Suspensa = true };
            RpgTabuleiro.Infra.Contas.DefinirSenha(c, "segredo-bom");
            var agora = DateTimeOffset.UtcNow;
            Igual(RpgTabuleiro.Infra.Contas.Login.SenhaErrada, RpgTabuleiro.Infra.Contas.Conferir(c, "outra", agora));
            Igual(RpgTabuleiro.Infra.Contas.Login.Suspensa, RpgTabuleiro.Infra.Contas.Conferir(c, "segredo-bom", agora));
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
    }
}

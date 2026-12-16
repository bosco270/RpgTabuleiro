using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

public record CadastroDto(string? Nome, string? Email, string? Senha);
public record EntrarContaDto(string? Email, string? Senha);
public record NomeContaDto(string? Nome);
public record TrocarSenhaDto(string? Atual, string? Nova);
public record ApagarContaDto(string? Senha);
public record AceitarConviteDto(string? Cor, string? Skin);
public record ConvidadoDto(string? Nome, string? Cor, string? Skin);
public record SalvarLugarDto(string? Email, string? Senha);
public record CotaDto(int CotaMb);
public record AprovarDto(bool Aprovada);

/// <summary>Conta (cadastro, entrar, sair, senha, apagar), administração, "minhas mesas" e convites.</summary>
public static class EndpointsConta
{
    /// <summary>Limite de tentativas por IP nas rotas de senha (veja Program.cs).</summary>
    public const string LimiteSenha = "senha";

    public static void Mapear(WebApplication app)
    {
        var conta = app.MapGroup("/api/conta");

        conta.MapPost("/cadastrar", (CadastroDto dto, HttpContext ctx, Banco db, IConfiguration cfg) => Tratar(async () =>
        {
            var email = Contas.ValidarCadastro(dto.Nome, dto.Email, dto.Senha);
            if (await db.Contas.AnyAsync(c => c.Email == email))
                throw new RegraException("Já existe uma conta com esse e-mail. Use \"Entrar\".");
            var admin = EhAdmin(cfg, email);
            var c = new Conta { Email = email, Nome = dto.Nome!.Trim(), Admin = admin, Aprovada = admin };
            Contas.DefinirSenha(c, dto.Senha!);
            db.Contas.Add(c);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { throw new RegraException("Já existe uma conta com esse e-mail. Use \"Entrar\"."); }
            await AbrirSessao(ctx, c);
            return Results.Ok(Resumo(c));
        })).AllowAnonymous().RequireRateLimiting(LimiteSenha);

        conta.MapPost("/entrar", (EntrarContaDto dto, HttpContext ctx, Banco db, IConfiguration cfg) => Tratar(async () =>
        {
            var email = Contas.NormalizarEmail(dto.Email);
            var c = await db.Contas.FirstOrDefaultAsync(x => x.Email == email);
            var agora = DateTimeOffset.UtcNow;
            var r = Contas.Conferir(c, dto.Senha, agora);
            if (c != null) await db.SaveChangesAsync(); // contador de erros
            if (r == Contas.Login.Bloqueada) throw new RegraException(Contas.MensagemBloqueio(c!, agora));
            if (r == Contas.Login.SenhaErrada) throw new RegraException("E-mail ou senha incorretos.");
            if (!c!.Admin && EhAdmin(cfg, c.Email!)) { c.Admin = true; c.Aprovada = true; await db.SaveChangesAsync(); }
            await AbrirSessao(ctx, c);
            return Results.Ok(Resumo(c));
        })).AllowAnonymous().RequireRateLimiting(LimiteSenha);

        conta.MapPost("/sair", async (HttpContext ctx) =>
        {
            await ctx.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Ok(new { ok = true });
        }).AllowAnonymous();

        conta.MapGet("/eu", (HttpContext ctx, Banco db) => Tratar(async () => Results.Ok(Resumo(await Eu(ctx, db)))));

        conta.MapPut("/eu", (NomeContaDto dto, HttpContext ctx, Banco db) => Tratar(async () =>
        {
            Contas.ValidarNome(dto.Nome);
            var c = await Eu(ctx, db);
            c.Nome = dto.Nome!.Trim();
            await db.SaveChangesAsync();
            return Results.Ok(Resumo(c));
        }));

        // convidado vira conta de verdade (e-mail e senha), com os mesmos lugares e heróis
        conta.MapPost("/salvar", (SalvarLugarDto dto, HttpContext ctx, Banco db, IConfiguration cfg) => Tratar(async () =>
        {
            var c = await Eu(ctx, db);
            var email = Contas.ValidarSalvarLugar(c, dto.Email, dto.Senha);
            if (await db.Contas.AnyAsync(x => x.Email == email))
                throw new RegraException("Já existe uma conta com esse e-mail. Use outro (ou peça ajuda a quem cuida do servidor).");
            c.Email = email;
            c.Admin = EhAdmin(cfg, email);
            Contas.DefinirSenha(c, dto.Senha!);
            try { await db.SaveChangesAsync(); }
            catch (DbUpdateException) { throw new RegraException("Já existe uma conta com esse e-mail."); }
            await AbrirSessao(ctx, c);
            return Results.Ok(Resumo(c));
        })).RequireRateLimiting(LimiteSenha);

        conta.MapPost("/senha", (TrocarSenhaDto dto, HttpContext ctx, Banco db) => Tratar(async () =>
        {
            var c = await Eu(ctx, db);
            if (c.Convidado) throw new RegraException("Você ainda não tem senha. Use \"Salvar meu lugar\".");
            if (Contas.Conferir(c, dto.Atual, DateTimeOffset.UtcNow) != Contas.Login.Ok)
            {
                await db.SaveChangesAsync();
                throw new RegraException("A senha atual não confere.");
            }
            Contas.ValidarSenha(dto.Nova);
            Contas.DefinirSenha(c, dto.Nova!);
            await db.SaveChangesAsync();
            await AbrirSessao(ctx, c); // carimbo novo: esta sessão continua, as outras caem
            return Results.Ok(new { ok = true });
        })).RequireRateLimiting(LimiteSenha);

        // LGPD: apagar a própria conta, com as mesas dela (os heróis em mesas de outros ficam sem jogador)
        conta.MapPost("/apagar", (ApagarContaDto dto, HttpContext ctx, Banco db, MesaStore store) => Tratar(async () =>
        {
            var c = await Eu(ctx, db);
            // convidado não tem senha: a sessão deste navegador já basta para confirmar
            if (!c.Convidado && Contas.Conferir(c, dto.Senha, DateTimeOffset.UtcNow) != Contas.Login.Ok)
            {
                await db.SaveChangesAsync();
                throw new RegraException("A senha não confere.");
            }
            await store.EsquecerConta(c.Id);
            db.Contas.Remove(c);
            await db.SaveChangesAsync();
            await ctx.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Ok(new { ok = true });
        })).RequireRateLimiting(LimiteSenha);

        // ------------------------------------------------------------ espaço
        // quanto a conta usa (só as mesas em que é o mestre) e quanto dá para liberar
        conta.MapGet("/espaco", (HttpContext ctx, Banco db, MesaStore store) => Tratar(async () =>
        {
            var c = await Eu(ctx, db);
            var mesas = store.DaConta(c.Id).Where(m => m.DonoId == c.Id).Select(m => new
            {
                m.Id, m.Nome,
                Bytes = Espaco.TamanhoMesa(store, m),
                SemUso = Espaco.SemUso(store, m).Sum(f => f.Length)
            }).OrderByDescending(x => x.Bytes).ToList();
            return Results.Ok(new { Usado = mesas.Sum(x => x.Bytes), c.CotaMb, Mesas = mesas });
        }));

        // apaga as imagens que nenhuma mesa usa mais (fundos trocados, imagens de eventos apagados...)
        conta.MapPost("/espaco/limpar", (HttpContext ctx, Banco db, MesaStore store) => Tratar(async () =>
        {
            var c = await Eu(ctx, db);
            long liberado = 0; int arquivos = 0;
            foreach (var m in store.DaConta(c.Id).Where(m => m.DonoId == c.Id).ToList())
                foreach (var f in Espaco.SemUso(store, m))
                {
                    try { var t = f.Length; f.Delete(); liberado += t; arquivos++; }
                    catch (IOException) { /* sumiu ou está em uso: fica para a próxima */ }
                }
            return Results.Ok(new { Arquivos = arquivos, Liberado = liberado });
        }));

        // ------------------------------------------------------------ administração
        var admin = app.MapGroup("/api/admin");

        admin.MapGet("/contas", (HttpContext ctx, Banco db, MesaStore store) => Tratar(async () =>
        {
            await ExigirAdmin(ctx, db);
            // quem espera aprovação vem primeiro
            var lista = await db.Contas.AsNoTracking().OrderBy(c => c.Aprovada || c.Email == null).ThenBy(c => c.CriadaEm).ToListAsync();
            return Results.Ok(lista.Select(c => new
            {
                c.Id, c.Nome, c.Email, c.Admin, c.CriadaEm, c.Convidado, c.CotaMb, c.Aprovada,
                Usado = Espaco.UsoDaConta(store, c.Id),
                Mesas = store.DaConta(c.Id).Count(m => m.DonoId == c.Id),
                Bloqueada = c.BloqueadaAte > DateTimeOffset.UtcNow
            }));
        }));

        // plano da conta (o administrador marca na mão quem apoia)
        admin.MapPost("/contas/{contaId:guid}/cota", (Guid contaId, CotaDto dto, HttpContext ctx, Banco db) => Tratar(async () =>
        {
            await ExigirAdmin(ctx, db);
            if (!Espaco.PlanosMb.Contains(dto.CotaMb)) throw new RegraException($"Escolha um dos planos: {string.Join(", ", Espaco.PlanosMb)} MB.");
            var c = await db.Contas.FindAsync(contaId) ?? throw new RegraException("Conta não encontrada.");
            c.CotaMb = dto.CotaMb;
            await db.SaveChangesAsync();
            return Results.Ok(new { c.CotaMb });
        }));

        // conta nova só cria mesa depois que o administrador aprova (tirar a aprovação não apaga as mesas que ela já tem)
        admin.MapPost("/contas/{contaId:guid}/aprovar", (Guid contaId, AprovarDto dto, HttpContext ctx, Banco db) => Tratar(async () =>
        {
            await ExigirAdmin(ctx, db);
            var c = await db.Contas.FindAsync(contaId) ?? throw new RegraException("Conta não encontrada.");
            if (c.Admin && !dto.Aprovada) throw new RegraException("O administrador não perde a aprovação.");
            c.Aprovada = dto.Aprovada;
            await db.SaveChangesAsync();
            return Results.Ok(new { c.Aprovada });
        }));

        // "esqueci a senha" enquanto não há e-mail: o admin gera uma senha provisória e passa para a pessoa
        admin.MapPost("/contas/{contaId:guid}/senha", (Guid contaId, HttpContext ctx, Banco db) => Tratar(async () =>
        {
            await ExigirAdmin(ctx, db);
            var c = await db.Contas.FindAsync(contaId) ?? throw new RegraException("Conta não encontrada.");
            if (c.Convidado) throw new RegraException("Convidado não tem senha: ele entra pelo navegador dele (ou de novo pelo convite).");
            var senha = Contas.SenhaProvisoria();
            Contas.DefinirSenha(c, senha);
            await db.SaveChangesAsync();
            return Results.Ok(new { senha });
        }));

        // ------------------------------------------------------------ minhas mesas
        app.MapGet("/api/mesas", (HttpContext ctx, MesaStore store) => Tratar(() =>
        {
            var eu = Contas.IdDe(ctx.User)!.Value;
            var lista = store.DaConta(eu).OrderByDescending(m => m.CriadaEm)
                .Select(m => new { m.Id, m.Nome, Papel = m.DonoId == eu ? "mestre" : "jogador" });
            return Task.FromResult(Results.Ok(lista));
        }));

        app.MapPost("/api/mesas", (CriarMesaDto dto, HttpContext ctx, MesaStore store, Banco db) => Tratar(async () =>
        {
            var m = await store.Criar((await Mestre(ctx, db)).Id, dto.Nome, dto.Tipo);
            return Results.Ok(new { m.Id });
        }));

        // criar uma mesa nova a partir de um backup
        app.MapPost("/api/mesas/importar", async (HttpContext ctx, MesaStore store, Banco db) =>
        {
            try
            {
                await Mestre(ctx, db);
                var m = await JsonSerializer.DeserializeAsync<Mesa>(ctx.Request.Body, MesaStore.Json)
                        ?? throw new RegraException("Arquivo vazio.");
                var nova = await store.Importar(Contas.IdDe(ctx.User)!.Value, m);
                return Results.Ok(new { nova.Id });
            }
            catch (JsonException) { return Results.BadRequest(new { mensagem = "Esse arquivo não é um backup de mesa." }); }
            catch (RegraException ex) { return Results.BadRequest(new { mensagem = ex.Message }); }
            catch (UnauthorizedAccessException ex) { return Results.Json(new { mensagem = ex.Message }, statusCode: 403); }
        });

        app.MapDelete("/api/mesas/{id}", (string id, HttpContext ctx, MesaStore store) => Tratar(async () =>
        {
            var m = store.Obter(id) ?? throw new KeyNotFoundException();
            if (!Membro(m, ctx).Mestre) throw new UnauthorizedAccessException("Só o mestre pode apagar a mesa.");
            await store.Apagar(id);
            return Results.Ok(new { ok = true });
        }));

        app.MapPost("/api/mesas/{id}/sair", (string id, HttpContext ctx, MesaStore store) => Tratar(async () =>
        {
            var m = store.Obter(id) ?? throw new KeyNotFoundException();
            var q = Membro(m, ctx);
            if (q.Mestre) throw new RegraException("O mestre não sai da própria mesa. Se quiser, apague a mesa.");
            await store.SairDaMesa(id, Contas.IdDe(ctx.User)!.Value);
            return Results.Ok(new { ok = true });
        }));

        // o mestre troca o link de convite (o antigo para de valer; quem já entrou continua)
        app.MapPost("/api/mesas/{id}/convite", (string id, HttpContext ctx, MesaStore store) =>
            Mutacao(store, id, ctx, (m, q) =>
            {
                q.ExigirMestre();
                m.CodigoConvite = Contas.NovoCodigoConvite();
            }));

        // o mestre tira alguém da mesa (os heróis ficam, sem jogador)
        app.MapPost("/api/mesas/{id}/jogadores/{jogadorId:int}/remover", (string id, int jogadorId, HttpContext ctx, MesaStore store) =>
            Mutacao(store, id, ctx, (m, q) =>
            {
                q.ExigirMestre();
                var j = m.Jogadores.FirstOrDefault(x => x.Id == jogadorId) ?? throw new RegraException("Esse jogador não está mais na mesa.");
                MesaStore.RemoverJogador(m, j, $"🚪 O mestre tirou {j.Nome} da mesa.");
            }));

        // ------------------------------------------------------------ convites
        // o que aparece para quem abre o link (antes de entrar ou criar conta)
        app.MapGet("/api/convites/{id}/{codigo}", (string id, string codigo, HttpContext ctx, MesaStore store, Banco db) => Tratar(async () =>
        {
            var m = Convite(store, id, codigo);
            var dono = await db.Contas.AsNoTracking().Where(c => c.Id == m.DonoId).Select(c => c.Nome).FirstOrDefaultAsync();
            var q = Identificar(m, ctx);
            return Results.Ok(new { m.Nome, Mestre = dono ?? "", JaEsta = q.Membro });
        })).AllowAnonymous();

        // entrar só com o nome: cria um convidado (sem e-mail nem senha), abre a sessão e senta à mesa
        app.MapPost("/api/convites/{id}/{codigo}/convidado", (string id, string codigo, ConvidadoDto dto, HttpContext ctx, MesaStore store, Banco db) => Tratar(async () =>
        {
            Convite(store, id, codigo);
            Contas.ValidarNome(dto.Nome);
            var c = Contas.IdDe(ctx.User) is Guid ja ? await db.Contas.FindAsync(ja) : null;
            if (c == null)
            {
                c = new Conta { Nome = dto.Nome!.Trim() };
                db.Contas.Add(c);
                await db.SaveChangesAsync();
                await AbrirSessao(ctx, c);
            }
            await Sentar(store, id, codigo, c, dto.Cor, dto.Skin);
            return Results.Ok(Resumo(c));
        })).AllowAnonymous().RequireRateLimiting(LimiteSenha);

        app.MapPost("/api/convites/{id}/{codigo}", (string id, string codigo, AceitarConviteDto dto, HttpContext ctx, MesaStore store, Banco db) => Tratar(async () =>
        {
            Convite(store, id, codigo);
            await Sentar(store, id, codigo, await Eu(ctx, db), dto.Cor, dto.Skin);
            return Results.Ok(new { ok = true });
        }));
    }

    // ================================================================ ajudantes

    private static Task Sentar(MesaStore store, string id, string codigo, Conta c, string? cor, string? skin) =>
        store.Mutar(id, m =>
            {
                if (!Contas.MesmoCodigo(m.CodigoConvite, codigo)) throw new KeyNotFoundException();
                var q = Quem.De(m, c.Id);
                if (q.Mestre) throw new RegraException("Você é o mestre desta mesa.");
                if (q.Jogador != null) return; // já estava: só abre a mesa
                var j = new Jogador
                {
                    Id = m.NovoId(), Nome = Limitar(c.Nome, 30), Cor = cor ?? "#3fa34d",
                    Skin = skin ?? "esmeralda", ContaId = c.Id
                };
                m.Jogadores.Add(j);
                MotorCombate.Registrar(m, "sistema", $"🚪 {j.Nome} sentou-se à mesa.");
            });

    private static Mesa Convite(MesaStore store, string id, string codigo)
    {
        var m = store.Obter(id);
        if (m == null || !Contas.MesmoCodigo(m.CodigoConvite, codigo))
            throw new RegraException("Esse convite não vale mais. Peça um link novo ao mestre.");
        return m;
    }

    private static bool EhAdmin(IConfiguration cfg, string email) =>
        Contas.NormalizarEmail(cfg["AdminEmail"]) is { Length: > 0 } a && a == email;

    private static async Task<Conta> Eu(HttpContext ctx, Banco db) =>
        await db.Contas.FindAsync(Contas.IdDe(ctx.User) ?? Guid.Empty)
        ?? throw new UnauthorizedAccessException("Entre na sua conta de novo.");

    /// <summary>Para ser mestre (criar ou restaurar mesa) precisa de conta de verdade, não de convidado.</summary>
    private static async Task<Conta> Mestre(HttpContext ctx, Banco db)
    {
        var c = await Eu(ctx, db);
        if (c.Convidado) throw new UnauthorizedAccessException("Para criar uma mesa, salve sua conta com e-mail e senha em \"Minha conta\".");
        if (!c.Aprovada) throw new UnauthorizedAccessException(Contas.EsperandoAprovacao);
        // mesa nova também ocupa espaço: com o espaço cheio, não cria (as que existem continuam jogando)
        var store = ctx.RequestServices.GetRequiredService<MesaStore>();
        var uso = Espaco.UsoDaConta(store, c.Id);
        if (uso >= Espaco.Bytes(c.CotaMb)) throw new RegraException(Espaco.Falta(uso, 1, c.CotaMb, true)!);
        return c;
    }

    private static async Task ExigirAdmin(HttpContext ctx, Banco db)
    {
        if (!(await Eu(ctx, db)).Admin) throw new UnauthorizedAccessException("Só o administrador pode fazer isso.");
    }

    private static object Resumo(Conta c) => new { c.Id, c.Nome, c.Email, c.Admin, c.Convidado, c.Aprovada };

    private static Task AbrirSessao(HttpContext ctx, Conta c) =>
        ctx.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, Contas.Sessao(c),
            new AuthenticationProperties { IsPersistent = true });
}

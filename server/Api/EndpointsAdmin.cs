using Microsoft.EntityFrameworkCore;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;
using static RpgTabuleiro.Api.EndpointsConta;

namespace RpgTabuleiro.Api;

public record CotaDto(int CotaMb);
public record AprovarDto(bool Aprovada);
public record SuspenderDto(bool Suspensa);

/// <summary>A página do administrador: resumo do servidor e as contas (aprovar, plano, senha provisória, suspender).</summary>
public static class EndpointsAdmin
{
    public static void Mapear(WebApplication app)
    {
        var admin = app.MapGroup("/api/admin");

        // o painel do topo: contas, mesas, quem está jogando, disco e backup
        admin.MapGet("/resumo", (HttpContext ctx, Banco db, MesaStore store, Presenca presenca, IConfiguration cfg) => Tratar(async () =>
        {
            await ExigirAdmin(ctx, db);
            var contas = await db.Contas.AsNoTracking()
                .Select(c => new { Convidado = c.Email == null, c.Aprovada, c.Suspensa, c.CotaMb }).ToListAsync();
            var agora = presenca.Agora();
            var dados = Path.GetFullPath(cfg["PastaDados"] ?? "data");
            var disco = DriveInfo.GetDrives().Where(d => d.IsReady && dados.StartsWith(d.RootDirectory.FullName))
                .OrderByDescending(d => d.RootDirectory.FullName.Length).FirstOrDefault();
            return Results.Ok(new
            {
                Contas = contas.Count(c => !c.Convidado),
                Esperando = contas.Count(c => !c.Convidado && !c.Aprovada),
                Convidados = contas.Count(c => c.Convidado),
                Suspensas = contas.Count(c => c.Suspensa),
                Apoiadores = contas.Count(c => c.CotaMb > Espaco.CotaPadraoMb),
                Mesas = store.Ids.Count(),
                PessoasAgora = agora.Pessoas,
                MesasAgora = agora.Mesas,
                Banco = await db.Database.SqlQuery<long>($"SELECT pg_database_size(current_database()) AS \"Value\"").SingleAsync(),
                Imagens = Directory.Exists(store.PastaUploads)
                    ? new DirectoryInfo(store.PastaUploads).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length) : 0,
                DiscoLivre = disco?.AvailableFreeSpace,
                DiscoTotal = disco?.TotalSize,
                UltimoBackup = UltimoBackup(dados)
            });
        }));

        admin.MapGet("/contas", (HttpContext ctx, Banco db, MesaStore store) => Tratar(async () =>
        {
            await ExigirAdmin(ctx, db);
            // quem espera aprovação vem primeiro
            var lista = await db.Contas.AsNoTracking().OrderBy(c => c.Aprovada || c.Email == null).ThenBy(c => c.CriadaEm).ToListAsync();
            return Results.Ok(lista.Select(c => new
            {
                c.Id, c.Nome, c.Email, c.Admin, c.CriadaEm, c.Convidado, c.CotaMb, c.Aprovada, c.Suspensa, c.UltimoAcesso,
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

        // suspender: a pessoa cai na hora (sessão e tempo real) e não entra até voltar. Nada é apagado.
        admin.MapPost("/contas/{contaId:guid}/suspender", (Guid contaId, SuspenderDto dto, HttpContext ctx, Banco db, Presenca presenca) => Tratar(async () =>
        {
            await ExigirAdmin(ctx, db);
            var c = await db.Contas.FindAsync(contaId) ?? throw new RegraException("Conta não encontrada.");
            if (c.Admin) throw new RegraException("O administrador não pode ser suspenso.");
            c.Suspensa = dto.Suspensa;
            await db.SaveChangesAsync();
            if (c.Suspensa) presenca.Derrubar(c.Id);
            return Results.Ok(new { c.Suspensa });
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
    }

    /// <summary>O backup roda fora do jogo (no servidor) e, quando termina bem, grava a hora em data/ultimo-backup.</summary>
    private static DateTimeOffset? UltimoBackup(string pastaDados)
    {
        var arq = Path.Combine(pastaDados, "ultimo-backup");
        try { return File.Exists(arq) && DateTimeOffset.TryParse(File.ReadAllText(arq).Trim(), out var d) ? d : null; }
        catch (IOException) { return null; }
    }
}

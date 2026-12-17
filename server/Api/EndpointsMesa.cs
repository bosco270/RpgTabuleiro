using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>
/// Rotas das ferramentas da mesa: diário, wiki, revelar, ambiente, névoa,
/// superfícies, testes, inventário, bestiário, encontros, votação, agenda,
/// exportar e importar. Cada área fica num arquivo EndpointsMesa.Area.cs;
/// aqui ficam o registro delas, o upload genérico e o log de erros das telas.
/// </summary>
public static partial class EndpointsMesa
{
    public static void Mapear(WebApplication app)
    {
        var mesa = app.MapGroup("/api/mesas/{id}");

        // ------------------------------------------------------------ upload genérico (mestre)
        mesa.MapPost("/upload", async (string id, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null || !Identificar(m, ctx).Membro) return Results.NotFound(); // quem é de fora não fica sabendo que a mesa existe
            if (!Identificar(m, ctx).Mestre) return Results.Json(new { mensagem = "Só o mestre pode enviar imagens aqui." }, statusCode: 403);
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 15 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 15 MB." });
            if (await Espaco.ConferirEnvio(ctx, m, arq.Length) is string falta) return Results.BadRequest(new { mensagem = falta });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".jpg" or ".jpeg" or ".webp" or ".gif")) return Results.BadRequest(new { mensagem = "Use PNG, JPG, WEBP ou GIF." });
            var pasta = Path.Combine(store.PastaUploads, id, "imagens");
            Directory.CreateDirectory(pasta);
            var nome = $"{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            return Results.Ok(new { url = $"/uploads/{id}/imagens/{nome}" });
        }).DisableAntiforgery();

        MapearDiario(mesa);
        MapearBau(mesa);
        MapearAmbiente(mesa);
        MapearLoja(mesa);
        MapearCombate(mesa);
        MapearNotas(mesa);
        MapearInventario(mesa);
        MapearBestiario(mesa);
        MapearSessao(mesa);
        MapearBackup(mesa);

        // erros das telas: guarda em data/erros.log (no máximo ~1 MB; depois recomeça)
        var travaErros = new object();
        app.MapPost("/api/erros", async (HttpContext ctx, MesaStore store) =>
        {
            using var leitor = new StreamReader(ctx.Request.Body);
            var corpo = await leitor.ReadToEndAsync();
            if (corpo.Length > 8000) corpo = corpo[..8000];
            lock (travaErros)
            {
                var arq = store.ArquivoErros;
                if (File.Exists(arq) && new FileInfo(arq).Length > 1_000_000) File.Move(arq, arq + ".antigo", overwrite: true);
                File.AppendAllText(arq, $"{DateTime.Now:yyyy-MM-dd HH:mm:ss} {corpo}\n");
            }
            return Results.Ok();
        });
    }
}

using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>Rotas das imagens enviadas: bonequinho dos personagens e imagem de itens e skills.</summary>
public static partial class Endpoints
{
    private static void MapearImagens(RouteGroupBuilder mesa)
    {
        // ------------------------------------------------- imagem do bonequinho
        // A tela já manda a imagem convertida (fundo removido, recortada, 256x320).
        mesa.MapPost("/personagens/{pid:int}/imagem", async (string id, int pid, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null || !Identificar(m, ctx).Membro) return Results.NotFound(); // quem é de fora não fica sabendo que a mesa existe
            var p = m.Personagem(pid);
            if (p == null) return Results.NotFound(new { mensagem = "Personagem não encontrado." });
            if (!Identificar(m, ctx).PodeControlar(p)) return Results.Json(new { mensagem = "Esse personagem não é seu." }, statusCode: 403);
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 3 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 3 MB." });
            if (await Espaco.ConferirEnvio(ctx, m, arq.Length) is string falta) return Results.BadRequest(new { mensagem = falta });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".webp")) return Results.BadRequest(new { mensagem = "A imagem convertida deve ser PNG ou WEBP." });

            var pasta = Path.Combine(store.PastaUploads, id, "bonecos");
            Directory.CreateDirectory(pasta);
            var nome = $"{pid}-{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            var url = $"/uploads/{id}/bonecos/{nome}";
            // ?pose=golpe, ?pose=cast ou ?pose=caido: as poses opcionais; sem pose, a imagem principal
            var pose = ctx.Request.Query["pose"].ToString();
            return await Tratar(async () =>
            {
                await store.Mutar(id, mm =>
                {
                    var pp = mm.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
                    if (pose == "golpe") pp.ImagemGolpe = url;
                    else if (pose == "cast") pp.ImagemCast = url;
                    else if (pose == "caido") pp.ImagemCaido = url;
                    else
                    {
                        pp.Imagem = url;
                        pp.ImagemGolpe = pp.ImagemCast = pp.ImagemCaido = null; // poses de outra imagem não combinam mais
                        MotorCombate.Registrar(mm, "sistema", $"🖼️ {pp.Nome} ganhou um bonequinho novo.", autor: pp);
                    }
                });
                return Results.Ok(new { url });
            });
        }).DisableAntiforgery();

        // imagem de um item do catálogo (arma, armadura, escudo, item mágico ou consumível); só o mestre
        mesa.MapPost("/itens/{tipo}/{iid:int}/imagem", async (string id, string tipo, int iid, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null || !Identificar(m, ctx).Membro) return Results.NotFound(); // quem é de fora não fica sabendo que a mesa existe
            if (!Identificar(m, ctx).Mestre) return Results.Json(new { mensagem = "Só o mestre muda a imagem dos itens." }, statusCode: 403);
            if (tipo is not ("equipamento" or "consumivel" or "skill")) return Results.BadRequest(new { mensagem = "Tipo de item desconhecido." });
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 2 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 2 MB." });
            if (await Espaco.ConferirEnvio(ctx, m, arq.Length) is string falta) return Results.BadRequest(new { mensagem = falta });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".webp")) return Results.BadRequest(new { mensagem = "A imagem convertida deve ser PNG ou WEBP." });
            var pasta = Path.Combine(store.PastaUploads, id, "itens");
            Directory.CreateDirectory(pasta);
            var nome = $"{tipo[0]}{iid}-{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            var url = $"/uploads/{id}/itens/{nome}";
            return await Tratar(async () =>
            {
                await store.Mutar(id, mm =>
                {
                    if (tipo == "equipamento") (mm.Equipamento(iid) ?? throw new RegraException("Item não encontrado.")).Imagem = url;
                    else if (tipo == "skill") (mm.Skills.FirstOrDefault(s => s.Id == iid) ?? throw new RegraException("Skill não encontrada.")).Imagem = url;
                    else (mm.Consumiveis.FirstOrDefault(c => c.Id == iid) ?? throw new RegraException("Item não encontrado.")).Imagem = url;
                });
                return Results.Ok(new { url });
            });
        }).DisableAntiforgery();
        mesa.MapDelete("/itens/{tipo}/{iid:int}/imagem", (string id, string tipo, int iid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (tipo == "equipamento") (m.Equipamento(iid) ?? throw new RegraException("Item não encontrado.")).Imagem = null;
            else if (tipo == "skill") (m.Skills.FirstOrDefault(s => s.Id == iid) ?? throw new RegraException("Skill não encontrada.")).Imagem = null;
            else (m.Consumiveis.FirstOrDefault(c => c.Id == iid) ?? throw new RegraException("Item não encontrado.")).Imagem = null;
        }));

        mesa.MapDelete("/personagens/{pid:int}/imagem", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
            p.Imagem = p.ImagemGolpe = p.ImagemCast = p.ImagemCaido = null;
        }));
    }
}

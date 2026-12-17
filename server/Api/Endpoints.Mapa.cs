using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>Rotas do tabuleiro: tamanho, mapas salvos, objetos do cenário e imagem de fundo.</summary>
public static partial class Endpoints
{
    private static void MapearMapa(RouteGroupBuilder mesa)
    {
        // ------------------------------------------------------------------ mapa
        mesa.MapPut("/mapa", (string id, MapaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            // no D&D o mapa tem um tamanho mínimo (ver RegrasDnd.MapaLarguraMin)
            m.Mapa.Largura = Math.Clamp(dto.Largura, RegrasDnd.MapaLarguraMin, 40);
            m.Mapa.Altura = Math.Clamp(dto.Altura, RegrasDnd.MapaAlturaMin, 40);
            m.Mapa.ImagemFundo = dto.ImagemFundo;
            m.Mapa.Obstaculos.RemoveAll(o => !m.Mapa.Dentro(o.X, o.Y));
            foreach (var p in m.Personagens.Where(p => p.NoTabuleiro && !m.Mapa.Dentro(p.X!.Value + p.Tam - 1, p.Y!.Value + p.Tam - 1)))
                p.X = p.Y = null;
        }));

        // ---------------------------------------------------- mapas salvos (slots de batalha)
        mesa.MapPost("/mapas", (string id, NomeMapaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.MapasSalvos.Count >= MapaSalvo.Maximo) throw new RegraException($"Já tem {MapaSalvo.Maximo} mapas guardados. Apague algum antes.");
            var nome = (dto.Nome ?? "").Trim();
            if (nome.Length == 0) nome = $"Mapa {m.MapasSalvos.Count + 1}";
            m.MapasSalvos.Add(new MapaSalvo { Id = m.NovoId(), Nome = nome[..Math.Min(60, nome.Length)], Mapa = MapaSalvo.Copiar(m.Mapa) });
        }));
        mesa.MapPut("/mapas/{mid:int}", (string id, int mid, NomeMapaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var s = m.MapasSalvos.FirstOrDefault(x => x.Id == mid) ?? throw new RegraException("Mapa não encontrado.");
            var nome = (dto.Nome ?? "").Trim();
            if (nome.Length > 0) s.Nome = nome[..Math.Min(60, nome.Length)];
        }));
        // guarda o mapa da mesa por cima de um mapa salvo
        mesa.MapPost("/mapas/{mid:int}/atualizar", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var s = m.MapasSalvos.FirstOrDefault(x => x.Id == mid) ?? throw new RegraException("Mapa não encontrado.");
            s.Mapa = MapaSalvo.Copiar(m.Mapa);
            s.SalvoEm = DateTime.UtcNow;
        }));
        mesa.MapPost("/mapas/{mid:int}/carregar", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Combate?.Ativo == true) throw new RegraException("Encerre o combate antes de trocar de mapa.");
            var s = m.MapasSalvos.FirstOrDefault(x => x.Id == mid) ?? throw new RegraException("Mapa não encontrado.");
            int tirados = CarregarMapaSalvo(m, s);
            MotorCombate.Registrar(m, "sistema", $"🗺️ O mestre abriu o mapa \"{s.Nome}\"." + AvisoTirados(tirados));
        }));
        mesa.MapDelete("/mapas/{mid:int}", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.MapasSalvos.RemoveAll(x => x.Id == mid);
        }));

        // pincel do mestre: pinta um tipo de objeto nas casas arrastadas ("" apaga)
        mesa.MapPost("/mapa/objetos", (string id, ObjetosDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            bool apagar = string.IsNullOrEmpty(dto.Tipo);
            if (!apagar && !ObjetosMapa.Valido(dto.Tipo)) throw new RegraException("Objeto desconhecido.");
            int pulou = 0;
            foreach (var c in dto.Casas.Take(2000))
            {
                if (!m.Mapa.Dentro(c.X, c.Y)) continue;
                if (!apagar && ObjetosMapa.De(dto.Tipo).BloqueiaPasso && m.Personagens.Any(p => p.Vivo && p.Ocupa(c))) { pulou++; continue; }
                m.Mapa.Obstaculos.RemoveAll(o => o.X == c.X && o.Y == c.Y);
                if (!apagar) m.Mapa.Obstaculos.Add(new ObjetoMapa(c.X, c.Y, dto.Tipo!));
            }
            if (pulou > 0 && pulou == dto.Casas.Count) throw new RegraException("Tem alguém nessa casa.");
        }));

        mesa.MapDelete("/mapa/obstaculos", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Obstaculos.Clear();
        }));

        mesa.MapPost("/mapa/fundo", async (string id, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null || !Identificar(m, ctx).Membro) return Results.NotFound(); // quem é de fora não fica sabendo que a mesa existe
            if (!Identificar(m, ctx).Mestre) return Results.Json(new { mensagem = "Só o mestre pode fazer isso." }, statusCode: 403);
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 15 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 15 MB." });
            if (await Espaco.ConferirEnvio(ctx, m, arq.Length) is string falta) return Results.BadRequest(new { mensagem = falta });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".jpg" or ".jpeg" or ".webp" or ".gif"))
                return Results.BadRequest(new { mensagem = "Use PNG, JPG, WEBP ou GIF." });

            var pasta = Path.Combine(store.PastaUploads, id);
            Directory.CreateDirectory(pasta);
            var nome = $"{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            var url = $"/uploads/{id}/{nome}";
            await store.Mutar(id, mm => { mm.Mapa.ImagemFundo = url; });
            return Results.Ok(new { url });
        }).DisableAntiforgery();
    }

    /// <summary>Troca o terreno do tabuleiro; quem ficou fora do mapa novo ou em cima de algo sai do tabuleiro.</summary>
    internal static int CarregarMapaSalvo(Mesa m, MapaSalvo s)
    {
        m.Mapa = MapaSalvo.Copiar(s.Mapa);
        int tirados = 0;
        foreach (var p in m.Personagens.Where(p => p.NoTabuleiro))
            if (!Grade.Cabe(m.Mapa, p.Ancora, p.Tam)) { p.X = p.Y = null; tirados++; }
        return tirados;
    }

    internal static string AvisoTirados(int tirados) =>
        tirados > 0 ? $" {tirados} personage{(tirados == 1 ? "m saiu" : "ns saíram")} do tabuleiro (ficaram fora do mapa ou em cima de algo)." : "";
}

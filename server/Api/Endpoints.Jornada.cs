using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;

namespace RpgTabuleiro.Api;

/// <summary>Rotas da jornada: o mapa de viagem, marcadores, lugares e a cena.</summary>
public static partial class Endpoints
{
    private static void MapearJornada(RouteGroupBuilder mesa)
    {
        // --------------------------------------------------------------- jornada
        var tiposMarcador = new[] { "grupo", "carruagem", "navio", "acampamento", "cidade", "perigo", "tesouro", "bandeira" };

        mesa.MapPut("/cena", (string id, CenaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Cena = dto.Cena == "jornada" ? "jornada" : "tabuleiro";
        }));

        mesa.MapPut("/jornada", (string id, JornadaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Jornada.Atual().MostrarRastro = dto.MostrarRastro;
        }));

        mesa.MapPost("/jornada/mapa", async (string id, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null || !Identificar(m, ctx).Membro) return Results.NotFound(); // quem é de fora não fica sabendo que a mesa existe
            if (!Identificar(m, ctx).Mestre) return Results.Json(new { mensagem = "Só o mestre pode fazer isso." }, statusCode: 403);
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 20 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 20 MB." });
            if (await Espaco.ConferirEnvio(ctx, m, arq.Length) is string falta) return Results.BadRequest(new { mensagem = falta });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".jpg" or ".jpeg" or ".webp" or ".gif"))
                return Results.BadRequest(new { mensagem = "Use PNG, JPG, WEBP ou GIF." });
            var pasta = Path.Combine(store.PastaUploads, id);
            Directory.CreateDirectory(pasta);
            var nome = $"mapa-{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            var url = $"/uploads/{id}/{nome}";
            await store.Mutar(id, mm =>
            {
                var atual = mm.Jornada.Atual();
                atual.ImagemMapa = url;
                MotorCombate.Registrar(mm, "narracao", atual == mm.Jornada ? "🗺️ O mestre abriu um novo mapa." : $"🗺️ O mestre desenhou {atual.Nome}.").Som = "pagina";
            });
            return Results.Ok(new { url });
        }).DisableAntiforgery();

        mesa.MapPost("/jornada/marcadores", (string id, MarcadorDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var tipo = tiposMarcador.Contains(dto.Tipo) ? dto.Tipo! : "grupo";
            var mk = new Marcador
            {
                Id = m.NovoId(), Tipo = tipo, Nome = Limitar(string.IsNullOrWhiteSpace(dto.Nome) ? "Marcador" : dto.Nome.Trim(), 40),
                X = 0.5, Y = 0.5
            };
            mk.Rastro.Add(new PosMapa(mk.X, mk.Y));
            m.Jornada.Atual().Marcadores.Add(mk);
        }));

        mesa.MapPut("/jornada/marcadores/{mid:int}", (string id, int mid, MarcadorDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mk = m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.");
            if (tiposMarcador.Contains(dto.Tipo)) mk.Tipo = dto.Tipo!;
            if (!string.IsNullOrWhiteSpace(dto.Nome)) mk.Nome = Limitar(dto.Nome.Trim(), 40);
        }));

        mesa.MapDelete("/jornada/marcadores/{mid:int}", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            foreach (var mapa in m.Jornada.Todos()) mapa.Marcadores.RemoveAll(x => x.Id == mid);
        }));

        // chamado várias vezes enquanto o mestre arrasta (Final = false) e uma vez ao soltar (Final = true)
        mesa.MapPost("/jornada/marcadores/{mid:int}/mover", (string id, int mid, MoverMarcadorDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mk = m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.");
            if (mk.Fixo) throw new RegraException($"{mk.Nome} está fixo. Solte o marcador para mover.");
            mk.X = Math.Clamp(dto.X, 0, 1);
            mk.Y = Math.Clamp(dto.Y, 0, 1);
            if (dto.Final)
            {
                var ultimo = mk.Rastro.LastOrDefault();
                if (ultimo == null || Math.Abs(ultimo.X - mk.X) + Math.Abs(ultimo.Y - mk.Y) > 0.008)
                    mk.Rastro.Add(new PosMapa(mk.X, mk.Y));
                if (mk.Rastro.Count > 400) mk.Rastro.RemoveRange(0, mk.Rastro.Count - 400);
            }
        }));

        // ---- lugares: mapas dentro do mapa
        mesa.MapPost("/jornada/lugares", (string id, LugarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Jornada.Lugares.Count >= Jornada.MaxLugares) throw new RegraException($"Já tem {Jornada.MaxLugares} lugares. Apague algum antes.");
            var mk = dto.MarcadorId is int mid ? m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.") : null;
            var nome = Limitar(string.IsNullOrWhiteSpace(dto.Nome) ? mk?.Nome ?? "Novo lugar" : dto.Nome.Trim(), 40);
            var l = new MapaJornada { Id = m.NovoId(), Nome = nome };
            m.Jornada.Lugares.Add(l);
            if (mk != null) mk.LevaA = l.Id;
        }));
        mesa.MapPut("/jornada/lugares/{lid:int}", (string id, int lid, LugarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var l = m.Jornada.Lugar(lid) ?? throw new RegraException("Lugar não encontrado.");
            if (!string.IsNullOrWhiteSpace(dto.Nome)) l.Nome = Limitar(dto.Nome.Trim(), 40);
        }));
        mesa.MapDelete("/jornada/lugares/{lid:int}", (string id, int lid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var j = m.Jornada;
            j.Lugares.RemoveAll(l => l.Id == lid);
            foreach (var mk in j.Todos().SelectMany(x => x.Marcadores).Where(x => x.LevaA == lid)) mk.LevaA = null;
            int i = j.Caminho.IndexOf(lid);
            if (i >= 0) j.Caminho.RemoveRange(i, j.Caminho.Count - i);
        }));
        mesa.MapPut("/jornada/marcadores/{mid:int}/ligar", (string id, int mid, LigarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mk = m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.");
            if (dto.LugarId is int lid && m.Jornada.Lugar(lid) == null) throw new RegraException("Lugar não encontrado.");
            mk.LevaA = dto.LugarId;
        }));
        // o tabuleiro preparado para um lugar: um mapa salvo ou um encontro (mapa + inimigos)
        mesa.MapPut("/jornada/lugares/{lid:int}/tabuleiro", (string id, int lid, TabuleiroLugarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var l = m.Jornada.Lugar(lid) ?? throw new RegraException("Lugar não encontrado.");
            if (dto.Tipo is not ("mapa" or "encontro") || dto.RefId is not int rid) { l.TabuleiroTipo = null; l.TabuleiroId = null; return; }
            if (dto.Tipo == "mapa" && m.MapasSalvos.All(x => x.Id != rid)) throw new RegraException("Mapa não encontrado.");
            if (dto.Tipo == "encontro" && m.Encontros.All(x => x.Id != rid)) throw new RegraException("Encontro não encontrado.");
            l.TabuleiroTipo = dto.Tipo; l.TabuleiroId = rid;
        }));
        mesa.MapPost("/jornada/lugares/{lid:int}/ir-ao-tabuleiro", (string id, int lid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) =>
        {
            q.ExigirMestre();
            if (m.Combate?.Ativo == true) throw new RegraException("Encerre o combate antes de trocar o tabuleiro.");
            var l = m.Jornada.Lugar(lid) ?? throw new RegraException("Lugar não encontrado.");
            string nome;
            if (l.TabuleiroTipo == "encontro" && m.Encontros.FirstOrDefault(x => x.Id == l.TabuleiroId) is { } e)
            {
                EndpointsMesa.CarregarEncontro(m, e);
                nome = e.Nome;
            }
            else if (l.TabuleiroTipo == "mapa" && m.MapasSalvos.FirstOrDefault(x => x.Id == l.TabuleiroId) is { } s)
            {
                int tirados = CarregarMapaSalvo(m, s);
                nome = s.Nome + AvisoTirados(tirados);
            }
            else throw new RegraException($"{l.Nome} não tem tabuleiro preparado.");
            m.Cena = "tabuleiro";
            MotorCombate.Registrar(m, "narracao", nome.StartsWith(l.Nome) ? $"⚔️ O grupo chega a {nome}." : $"⚔️ {l.Nome}: o grupo chega a {nome}.").Som = "pagina";
        }));

        // o mestre leva todo mundo para dentro de um lugar (a tela de todos vai junto)
        mesa.MapPost("/jornada/entrar", (string id, EntrarLugarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var j = m.Jornada;
            var l = j.Lugar(dto.LugarId) ?? throw new RegraException("Lugar não encontrado.");
            int i = j.Caminho.IndexOf(l.Id);
            if (i >= 0) j.Caminho.RemoveRange(i + 1, j.Caminho.Count - i - 1);   // já estava no caminho: sobe até ele
            else j.Caminho.Add(l.Id);
            if (j.Caminho.Count > 12) j.Caminho.RemoveAt(0);
            m.Cena = "jornada";
            MotorCombate.Registrar(m, "narracao", $"🚪 O grupo entrou em {l.Nome}.").Som = "pagina";
        }));
        // volta para um nível do caminho: 0 = mapa do mundo
        mesa.MapPost("/jornada/voltar", (string id, VoltarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var j = m.Jornada;
            int n = Math.Clamp(dto.Nivel, 0, j.Caminho.Count);
            if (n == j.Caminho.Count) return;
            j.Caminho.RemoveRange(n, j.Caminho.Count - n);
            var onde = j.Atual();
            MotorCombate.Registrar(m, "narracao", onde == j && string.IsNullOrWhiteSpace(j.Nome) ? "🗺️ De volta ao mapa do mundo." : $"🗺️ De volta a {onde.Nome}.").Som = "pagina";
        }));

        mesa.MapPut("/jornada/marcadores/{mid:int}/fixar", (string id, int mid, FixarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            (m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.")).Fixo = dto.Fixo;
        }));
        mesa.MapPost("/jornada/marcadores/{mid:int}/limpar-rastro", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mk = m.Jornada.AcharMarcador(mid) ?? throw new RegraException("Marcador não encontrado.");
            mk.Rastro = new() { new PosMapa(mk.X, mk.Y) };
        }));
    }
}

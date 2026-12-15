using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

public record PaginaDto(string? Titulo, string? Texto, DateTime? Data);
public record ArquivarDto(bool Arquivada);
public record DestacarDto(int EntradaId);
public record VerbeteDto(string? Tipo, string? Nome, string? Imagem, string? Texto, string? Segredo, bool Visivel);
public record EventoBauDto(string? Titulo, string? Texto, string? Imagem, List<string>? Opcoes, string? ItemTipo = null, int? ItemId = null, int? BotaoItem = null);
public record EntregarItemDto(int PersonagemId);
public record ResponderDto(int RevelacaoId, int Opcao);
public record RevelarEventoDto(bool Todos, List<int>? PersonagemIds, Atributo? Teste, int? Dificuldade);
public record RevelarDto(string? Titulo, string? Texto, string? Imagem, List<int>? Para);
public record ValorTextoDto(string? Valor);
public record LadoDto(string? Nome, string? Cor);
public record LojaDto(bool? Aberta, string? Nome);
public record ItemLojaDto(string? Tipo, int RefId, int? Preco, int? Estoque);
public record ComprarDto(int ItemId, int PersonagemId);
public record NovaNotaDto(int? TopicoId, string? Titulo, string? Texto);
public record NotaDto(string? Titulo, string? Texto, bool? Fixada, int? TopicoId);
public record ClimaDto(string? Clima);
public record NevoaDto(bool Ativa, string? Densidade = null);
public record RevelarCasasDto(List<CelulaDto> Casas, bool Revelar);
public record SuperficieDto(int X, int Y, string? Tipo);
public record TesteDto(Atributo Atributo, int Dificuldade, string? Motivo, List<int>? PersonagemIds, string? Condicao, int? Turnos);
public record RolarTesteDto(int PersonagemId);
public record DarItemDto(string Tipo, int RefId, int Quantidade);
public record QuantidadeDto(int Quantidade);
public record EntregarDto(int ParaPersonagemId, int Quantidade);
public record UsarItemDto(int PersonagemId, int ItemId, int? X, int? Y);
public record DesequiparDto(string Slot);
public record CondicaoDto(string Tipo, int? Turnos);
public record InvocarDto(int Quantidade, int? X, int? Y);
public record NomeDto(string? Nome);
public record VotacaoDto(string Pergunta, List<string> Opcoes);
public record VotoDto(int Opcao);
public record TempoDto(int Segundos);
public record AgendaDto(DateTime? Quando, string? Observacao);
public record PresencaDto(string Resposta);

/// <summary>
/// Rotas das ferramentas da mesa: diário, wiki, revelar, ambiente, névoa,
/// superfícies, testes, inventário, bestiário, encontros, votação, agenda,
/// exportar e importar.
/// </summary>
public static class EndpointsMesa
{
    public static void Mapear(WebApplication app)
    {
        var mesa = app.MapGroup("/api/mesas/{id}");

        // ------------------------------------------------------------ upload genérico (mestre)
        mesa.MapPost("/upload", async (string id, HttpContext ctx, MesaStore store) =>
        {
            var m = store.Obter(id);
            if (m == null) return Results.NotFound();
            if (!Identificar(m, ctx).Mestre) return Results.Json(new { mensagem = "Só o mestre pode enviar imagens aqui." }, statusCode: 403);
            var form = await ctx.Request.ReadFormAsync();
            var arq = form.Files.FirstOrDefault();
            if (arq == null || arq.Length == 0) return Results.BadRequest(new { mensagem = "Nenhuma imagem enviada." });
            if (arq.Length > 15 * 1024 * 1024) return Results.BadRequest(new { mensagem = "Imagem maior que 15 MB." });
            var ext = Path.GetExtension(arq.FileName).ToLowerInvariant();
            if (ext is not (".png" or ".jpg" or ".jpeg" or ".webp" or ".gif")) return Results.BadRequest(new { mensagem = "Use PNG, JPG, WEBP ou GIF." });
            var pasta = Path.Combine(store.PastaUploads, id, "imagens");
            Directory.CreateDirectory(pasta);
            var nome = $"{Guid.NewGuid():N}{ext}";
            await using (var fs = File.Create(Path.Combine(pasta, nome))) await arq.CopyToAsync(fs);
            return Results.Ok(new { url = $"/uploads/{id}/imagens/{nome}" });
        }).DisableAntiforgery();

        // ================================================================ DIÁRIO
        mesa.MapPost("/diario", (string id, PaginaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            // sessão nova: as anteriores vão para o arquivo
            foreach (var antiga in m.Diario) antiga.Arquivada = true;
            m.Diario.Add(new PaginaDiario
            {
                Id = m.NovoId(), Titulo = Limitar(string.IsNullOrWhiteSpace(dto.Titulo) ? $"Sessão {m.Diario.Count + 1}" : dto.Titulo, 80),
                Texto = Limitar(dto.Texto ?? "", 20000), Data = dto.Data ?? DateTime.UtcNow
            });
        }));
        mesa.MapPut("/diario/{pid:int}", (string id, int pid, PaginaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Diario.FirstOrDefault(x => x.Id == pid) ?? throw new RegraException("Página não encontrada.");
            if (dto.Titulo != null) p.Titulo = Limitar(dto.Titulo, 80);
            if (dto.Texto != null) p.Texto = Limitar(dto.Texto, 20000);
            if (dto.Data != null) p.Data = dto.Data.Value;
        }));
        mesa.MapPost("/diario/{pid:int}/arquivar", (string id, int pid, ArquivarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Diario.FirstOrDefault(x => x.Id == pid) ?? throw new RegraException("Página não encontrada.");
            p.Arquivada = dto.Arquivada;
        }));
        mesa.MapDelete("/diario/{pid:int}", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Diario.RemoveAll(x => x.Id == pid);
        }));
        mesa.MapPost("/diario/{pid:int}/comentarios", (string id, int pid, TextoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            if (!q.Mestre && q.Jogador == null) throw new UnauthorizedAccessException("Entre na mesa primeiro.");
            if (string.IsNullOrWhiteSpace(dto.Texto)) return;
            var p = m.Diario.FirstOrDefault(x => x.Id == pid) ?? throw new RegraException("Página não encontrada.");
            p.Comentarios.Add(new Comentario { Autor = q.Jogador?.Nome ?? "Mestre", Cor = q.Jogador?.Cor, Texto = Limitar(dto.Texto, 2000) });
        }));
        // manda uma linha da crônica para a página mais recente (cria uma se não houver)
        mesa.MapPost("/diario/destacar", (string id, DestacarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var e = m.Log.FirstOrDefault(x => x.Id == dto.EntradaId) ?? throw new RegraException("Essa linha não está mais na crônica.");
            var pagina = m.Diario.Where(x => !x.Arquivada).OrderByDescending(x => x.Data).FirstOrDefault()
                         ?? m.Diario.OrderByDescending(x => x.Data).FirstOrDefault();
            if (pagina == null)
            {
                pagina = new PaginaDiario { Id = m.NovoId(), Titulo = "Sessão 1" };
                m.Diario.Add(pagina);
            }
            if (!pagina.Destaques.Contains(e.Texto)) pagina.Destaques.Add(e.Texto);
        }));

        // ================================================================ WIKI
        mesa.MapPost("/wiki", (string id, VerbeteDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var v = new Verbete { Id = m.NovoId() };
            CopiarVerbete(dto, v);
            m.Wiki.Add(v);
        }));
        mesa.MapPut("/wiki/{vid:int}", (string id, int vid, VerbeteDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var v = m.Wiki.FirstOrDefault(x => x.Id == vid) ?? throw new RegraException("Verbete não encontrado.");
            bool eraOculto = !v.Visivel;
            CopiarVerbete(dto, v);
            if (eraOculto && v.Visivel) MotorCombate.Registrar(m, "narracao", $"📖 Novo na wiki: {v.Nome}.").Som = "pagina";
        }));
        mesa.MapDelete("/wiki/{vid:int}", (string id, int vid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Wiki.RemoveAll(x => x.Id == vid);
        }));

        // ================================================================ REVELAR
        mesa.MapPost("/revelar", (string id, RevelarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.Mostrar(m, Limitar(dto.Titulo ?? "", 80), Limitar(dto.Texto ?? "", 4000), dto.Imagem,
                (dto.Para ?? new()).Where(j => m.Jogadores.Any(x => x.Id == j)).ToList());
        }));

        // ================================================================ BAÚ DO MESTRE
        mesa.MapPost("/bau", (string id, EventoBauDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Bau.Count >= Bau.Maximo) throw new RegraException($"O baú já tem {Bau.Maximo} eventos. Apague algum antes.");
            var ev = new EventoBau { Id = m.NovoId() };
            CopiarEvento(m, dto, ev);
            m.Bau.Add(ev);
        }));
        mesa.MapPut("/bau/{eid:int}", (string id, int eid, EventoBauDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var ev = m.Bau.FirstOrDefault(x => x.Id == eid) ?? throw new RegraException("Esse evento não está mais no baú.");
            CopiarEvento(m, dto, ev);
        }));
        mesa.MapDelete("/bau/{eid:int}", (string id, int eid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Bau.RemoveAll(x => x.Id == eid);
        }));
        mesa.MapPost("/bau/{eid:int}/revelar", (string id, int eid, RevelarEventoDto dto, HttpContext ctx, MesaStore store, Dados dados) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.Revelar(m, dados, eid, dto.Todos, dto.PersonagemIds, dto.Teste, dto.Dificuldade ?? 13);
        }));
        mesa.MapPost("/revelar/responder", (string id, ResponderDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var j = q.Jogador ?? throw new RegraException("Só quem está jogando pode escolher.");
            Bau.Responder(m, j, dto.RevelacaoId, dto.Opcao);
        }));
        mesa.MapPost("/revelar/{rid:int}/entregar", (string id, int rid, EntregarItemDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.EntregarPeloMestre(m, rid, dto.PersonagemId);
        }));
        mesa.MapDelete("/revelar", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.Fechar(m, null);
        }));
        mesa.MapDelete("/revelar/{rid:int}", (string id, int rid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            Bau.Fechar(m, rid);
        }));

        // ================================================================ AMBIENTE, CLIMA, NÉVOA, SUPERFÍCIES
        var ambientes = new[] { "", "chuva", "fogueira", "vento", "taverna", "floresta", "masmorra" };
        mesa.MapPut("/ambiente", (string id, ValorTextoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Ambiente = ambientes.Contains(dto.Valor ?? "") ? dto.Valor ?? "" : "";
        }));
        var climas = new[] { "", "noite", "chuva", "neblina", "neve", "crepusculo" };
        mesa.MapPut("/mapa/clima", (string id, ClimaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Clima = climas.Contains(dto.Clima ?? "") ? dto.Clima ?? "" : "";
        }));
        mesa.MapPut("/mapa/nevoa", (string id, NevoaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Nevoa = dto.Ativa;
            if (dto.Densidade != null) m.Mapa.NevoaDensidade = NevoaGuerra.Normalizar(dto.Densidade);
        }));
        mesa.MapPost("/mapa/revelar", (string id, RevelarCasasDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            foreach (var c in dto.Casas.Take(2000))
            {
                var pos = new Pos(c.X, c.Y);
                if (!m.Mapa.Dentro(pos.X, pos.Y)) continue;
                if (dto.Revelar) { if (!m.Mapa.Reveladas.Contains(pos)) m.Mapa.Reveladas.Add(pos); }
                else m.Mapa.Reveladas.Remove(pos);
            }
        }));
        mesa.MapPost("/mapa/revelar-tudo", (string id, NevoaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Reveladas.Clear();
            if (dto.Ativa)
                for (int x = 0; x < m.Mapa.Largura; x++) for (int y = 0; y < m.Mapa.Altura; y++) m.Mapa.Reveladas.Add(new Pos(x, y));
        }));
        mesa.MapPost("/mapa/superficie", (string id, SuperficieDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (!m.Mapa.Dentro(dto.X, dto.Y) || m.Mapa.Bloqueado(dto.X, dto.Y)) return;
            if (m.Mapa.SuperficieEm(dto.X, dto.Y) is { } s) m.Mapa.Superficies.Remove(s);
            if (Efeitos.SuperficieValida(dto.Tipo))
                m.Mapa.Superficies.Add(new Superficie { X = dto.X, Y = dto.Y, Tipo = dto.Tipo!, Rodadas = Efeitos.Superficies[dto.Tipo!].Rodadas });
        }));
        mesa.MapDelete("/mapa/superficies", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Mapa.Superficies.Clear();
        }));

        // ================================================================ LOJA
        mesa.MapPut("/loja", (string id, LojaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (dto.Nome != null) m.Loja.Nome = Caderno.Titulo(dto.Nome, "Loja");
            if (dto.Aberta is bool ab && ab != m.Loja.Aberta)
            {
                m.Loja.Aberta = ab;
                MotorCombate.Registrar(m, "narracao", ab ? $"🛒 {m.Loja.Nome} abriu! Os heróis podem comprar pela aba Loja." : $"🛒 {m.Loja.Nome} fechou.");
            }
        }));
        mesa.MapPost("/loja/itens", (string id, ItemLojaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (!ExisteParaLoja(m, dto.Tipo, dto.RefId)) throw new RegraException("Esse item não existe mais.");
            if (m.Loja.Itens.Any(i => i.Tipo == dto.Tipo && i.RefId == dto.RefId)) throw new RegraException("Já está na loja.");
            if (m.Loja.Itens.Count >= 80) throw new RegraException("A loja já está cheia (80 coisas).");
            m.Loja.Itens.Add(new ItemLoja { Id = m.NovoId(), Tipo = dto.Tipo!, RefId = dto.RefId, Preco = Math.Clamp(dto.Preco ?? 10, 0, 100000), Estoque = dto.Estoque is int e ? Math.Clamp(e, 0, 999) : null });
        }));
        mesa.MapPut("/loja/itens/{iid:int}", (string id, int iid, ItemLojaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var it = m.Loja.Itens.FirstOrDefault(i => i.Id == iid) ?? throw new RegraException("Não está na loja.");
            if (dto.Preco is int p) it.Preco = Math.Clamp(p, 0, 100000);
            // estoque: número = quantos; -1 = sem limite
            if (dto.Estoque is int e) it.Estoque = e < 0 ? null : Math.Clamp(e, 0, 999);
        }));
        mesa.MapDelete("/loja/itens/{iid:int}", (string id, int iid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Loja.Itens.RemoveAll(i => i.Id == iid);
        }));
        mesa.MapPost("/loja/comprar", (string id, ComprarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = m.Personagem(dto.PersonagemId) ?? throw new RegraException("Personagem não encontrado.");
            if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
            if (!m.Loja.Aberta && !q.Mestre) throw new RegraException("A loja está fechada.");
            if (m.Combate?.Ativo == true && m.Combate.Ordem.Contains(p.Id)) throw new RegraException("Ninguém faz compras no meio da luta.");
            var it = m.Loja.Itens.FirstOrDefault(i => i.Id == dto.ItemId) ?? throw new RegraException("Isso não está mais à venda.");
            if (it.Estoque == 0) throw new RegraException("Esgotado.");
            if (!ExisteParaLoja(m, it.Tipo, it.RefId)) throw new RegraException("Esse item não existe mais.");
            if (it.Tipo == "skill" && p.SkillIds.Contains(it.RefId)) throw new RegraException($"{p.Nome} já conhece [{m.Skill(it.RefId)!.Nome}].");
            if (p.Ouro < it.Preco) throw new RegraException($"{p.Nome} tem {p.Ouro} de ouro; custa {it.Preco}.");
            string nome;
            if (it.Tipo == "skill")
            {
                var s = m.Skill(it.RefId)!;
                if (p.SkillIds.Contains(s.Id)) throw new RegraException($"{p.Nome} já conhece [{s.Nome}].");
                p.SkillIds.Add(s.Id);
                nome = s.Nome;
            }
            else
            {
                AdicionarItem(m, p, it.Tipo, it.RefId, 1);
                nome = it.Tipo == "equipamento" ? m.Equipamento(it.RefId)!.Nome : m.Consumiveis.First(c => c.Id == it.RefId).Nome;
            }
            p.Ouro -= it.Preco;
            if (it.Estoque is int e) it.Estoque = e - 1;
            MotorCombate.Registrar(m, "sistema", $"🛒 {p.Nome} {(it.Tipo == "skill" ? "aprendeu" : "comprou")} [{nome}] por {it.Preco} de ouro (sobram {p.Ouro}).");
        }));

        // ================================================================ LADOS DO COMBATE
        mesa.MapPost("/lados", (string id, LadoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Lados.Count >= Lados.MaxExtras) throw new RegraException($"No máximo {Lados.MaxExtras} lados além de Heróis e Inimigos.");
            var nome = Caderno.Titulo(dto.Nome, "Novo lado");
            if (nome.Length > 30) nome = nome[..30];
            m.Lados.Add(new Lado { Id = $"l{m.NovoId()}", Nome = nome, Cor = Lados.CorValida(dto.Cor) ? dto.Cor! : "#8e44ad" });
        }));
        mesa.MapPut("/lados/{lid}", (string id, string lid, LadoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var l = m.Lados.FirstOrDefault(l => l.Id == lid) ?? throw new RegraException("Lado não encontrado.");
            if (dto.Nome != null) { l.Nome = Caderno.Titulo(dto.Nome, l.Nome); if (l.Nome.Length > 30) l.Nome = l.Nome[..30]; }
            if (Lados.CorValida(dto.Cor)) l.Cor = dto.Cor!;
        }));
        mesa.MapDelete("/lados/{lid}", (string id, string lid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var l = m.Lados.FirstOrDefault(l => l.Id == lid) ?? throw new RegraException("Lado não encontrado.");
            m.Lados.Remove(l);
            // quem era desse lado volta para o padrão (NPC em Inimigos, herói em Heróis)
            foreach (var p in m.Personagens.Where(p => p.Lado == lid)) p.Lado = null;
            foreach (var p in m.Modelos.Where(p => p.Lado == lid)) p.Lado = null;
        }));
        // troca rápida pelo boneco, também no meio do combate (o mercenário que muda de lado)
        mesa.MapPut("/personagens/{pid:int}/lado", (string id, int pid, ValorTextoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (!string.IsNullOrEmpty(dto.Valor) && !Lados.Existe(m, dto.Valor)) throw new RegraException("Lado não encontrado.");
            p.Lado = Lados.Validar(m, p, dto.Valor);
            foreach (var cria in m.Personagens.Where(c => c.InvocadoPor == p.Id)) cria.Lado = p.Lado;
            MotorCombate.Registrar(m, "sistema", $"🚩 {p.Nome} agora luta com: {Lados.Nome(m, Lados.De(p))}.");
            if (m.Combate?.Ativo == true) ctx.RequestServices.GetService<MotorCombate>()?.VerificarVitoria(m);
        }));

        // ================================================================ NOTAS DO MESTRE
        // tópicos com notas dentro; o texto salva sozinho (o cliente manda um pouco depois de parar de digitar)
        mesa.MapPost("/notas/topicos", (string id, ValorTextoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var nome = Caderno.Titulo(dto.Valor, "Novo tópico");
            if (m.Topicos.Any(t => string.Equals(t.Nome, nome, StringComparison.OrdinalIgnoreCase)))
                throw new RegraException($"Já existe o tópico \"{nome}\".");
            Caderno.Topico(m, nome);
        }));
        mesa.MapPut("/notas/topicos/{tid:int}", (string id, int tid, ValorTextoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var t = m.Topicos.FirstOrDefault(t => t.Id == tid) ?? throw new RegraException("Tópico não encontrado.");
            var nome = Caderno.Titulo(dto.Valor, t.Nome);
            if (m.Topicos.Any(o => o.Id != tid && string.Equals(o.Nome, nome, StringComparison.OrdinalIgnoreCase)))
                throw new RegraException($"Já existe o tópico \"{nome}\".");
            t.Nome = nome;
        }));
        mesa.MapDelete("/notas/topicos/{tid:int}", (string id, int tid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Topicos.RemoveAll(t => t.Id == tid) == 0) throw new RegraException("Tópico não encontrado.");
        }));
        mesa.MapPost("/notas", (string id, NovaNotaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            // sem tópico (caderno vazio): vai para "Geral"
            var t = dto.TopicoId is int tid ? m.Topicos.FirstOrDefault(t => t.Id == tid) ?? throw new RegraException("Tópico não encontrado.")
                : Caderno.Topico(m, "Geral");
            Caderno.NovaNota(m, t, dto.Titulo ?? "").Texto = Limitar(dto.Texto ?? "", Caderno.MaxTexto);
        }));
        mesa.MapPut("/notas/{nid:int}", (string id, int nid, NotaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var (t, n) = Caderno.Achar(m, nid);
            if (dto.Titulo != null) n.Titulo = Caderno.Titulo(dto.Titulo, n.Titulo);
            if (dto.Texto != null) n.Texto = Limitar(dto.Texto, Caderno.MaxTexto);
            if (dto.Fixada is bool f && f != n.Fixada)
            {
                if (f && m.Topicos.Sum(x => x.Notas.Count(y => y.Fixada)) >= Caderno.MaxFixadas)
                    throw new RegraException($"No máximo {Caderno.MaxFixadas} notas fixadas. Desafixe uma antes.");
                n.Fixada = f;
            }
            if (dto.TopicoId is int novo && novo != t.Id)
            {
                var destino = m.Topicos.FirstOrDefault(x => x.Id == novo) ?? throw new RegraException("Tópico não encontrado.");
                if (destino.Notas.Count >= Caderno.MaxNotasPorTopico) throw new RegraException($"\"{destino.Nome}\" já está cheio.");
                t.Notas.Remove(n);
                destino.Notas.Add(n);
            }
        }));
        mesa.MapDelete("/notas/{nid:int}", (string id, int nid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var (t, n) = Caderno.Achar(m, nid);
            t.Notas.Remove(n);
        }));

        // ================================================================ TESTES DE ATRIBUTO
        mesa.MapPost("/testes", (string id, TesteDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var alvos = (dto.PersonagemIds is { Count: > 0 } ids ? ids : m.Personagens.Where(p => !p.Npc).Select(p => p.Id).ToList())
                .Where(pid => m.Personagem(pid) != null).Distinct().ToList();
            if (alvos.Count == 0) throw new RegraException("Escolha quem faz o teste.");
            string? cond = string.IsNullOrWhiteSpace(dto.Condicao) ? null : dto.Condicao;
            if (cond != null && !Efeitos.Condicoes.ContainsKey(cond)) throw new RegraException("Condição desconhecida.");
            if (cond != null && m.Combate?.Ativo != true) throw new RegraException("Condição no teste só vale durante o combate. Inicie o combate ou peça o teste sem condição.");
            var t = new PedidoTeste { Id = m.NovoId(), Atributo = dto.Atributo, Dificuldade = Math.Clamp(dto.Dificuldade, 2, 30), Motivo = Limitar(dto.Motivo ?? "", 120), Pendentes = alvos,
                CondicaoFalha = cond, TurnosCondicao = cond == null ? 0 : Math.Clamp(dto.Turnos ?? 0, 0, 10) };
            m.Testes.Add(t);
            string falha = "";
            if (cond != null)
            {
                var def = Efeitos.Condicoes[cond];
                int turnos = t.TurnosCondicao > 0 ? t.TurnosCondicao : def.Turnos;
                falha = $"\n   Se falhar: {def.Emoji} {def.Nome.ToLowerInvariant()} por {turnos} turno{(turnos == 1 ? "" : "s")}";
            }
            MotorCombate.Registrar(m, "narracao",
                $"🎯 Teste de {Regras.Sigla(t.Atributo)} (dificuldade {t.Dificuldade}){(t.Motivo != "" ? $": {t.Motivo}" : "")}\n" +
                $"   Para: {string.Join(", ", alvos.Select(a => m.Personagem(a)!.Nome))}" + falha).Som = "pagina";
        }));
        mesa.MapPost("/testes/{tid:int}/rolar", (string id, int tid, RolarTesteDto dto, HttpContext ctx, MesaStore store, Dados dados, MotorCombate motor) => Mutacao(store, id, ctx, (m, q) =>
        {
            var t = m.Testes.FirstOrDefault(x => x.Id == tid) ?? throw new RegraException("Esse teste já acabou.");
            var p = m.Personagem(dto.PersonagemId) ?? throw new RegraException("Personagem não encontrado.");
            if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
            if (!t.Pendentes.Contains(p.Id)) throw new RegraException($"{p.Nome} não precisa fazer esse teste.");
            {
                // D&D: d20 + modificador contra a CD; 20 natural passa, 1 natural falha
                int md = RegrasDnd.ModDe(p, t.Atributo, m);
                var d = dados.Rolar(1, 20, md, rotulo: $"Teste de {Regras.Sigla(t.Atributo)} · {p.Nome}", skin: MotorCombate.SkinDe(m, p));
                int nat = d.Naturais[0];
                bool ok = nat == 20 || (nat != 1 && d.Total >= t.Dificuldade);
                var ed = MotorCombate.Registrar(m, "rolagem",
                    $"🎯 {p.Nome} — teste de {Regras.Sigla(t.Atributo)}{(t.Motivo != "" ? $" ({t.Motivo})" : "")}\n" +
                    $"╰─ d20 [{nat}] {RegrasDnd.Sinal(md)} = {d.Total} contra CD {t.Dificuldade} → " +
                    (ok ? (nat == 20 ? "✅ 20 natural!" : "✅ Passou!") : (nat == 1 ? "❌ 1 natural!" : "❌ Falhou.")), new() { d }, p);
                ed.Som = ok ? "buff" : "maldicao";
                // falhou: a condição que o mestre escolheu pega, pelo tempo que ele escolheu
                if (!ok && t.CondicaoFalha != null && p.NoTabuleiro
                    && motor.AplicarCondicao(m, p, t.CondicaoFalha, t.TurnosCondicao > 0 ? t.TurnosCondicao : null) is { } lc)
                    ed.Texto += $"\n   {lc}";
                t.Pendentes.Remove(p.Id);
                if (t.Pendentes.Count == 0) m.Testes.Remove(t);
            }
        }));
        mesa.MapDelete("/testes/{tid:int}", (string id, int tid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Testes.RemoveAll(x => x.Id == tid);
        }));

        // ================================================================ CONSUMÍVEIS (catálogo do mestre)
        mesa.MapPost("/consumiveis", (string id, Consumivel dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var c = new Consumivel { Id = m.NovoId() };
            CopiarConsumivel(dto, c);
            m.Consumiveis.Add(c);
        }));
        mesa.MapPut("/consumiveis/{cid:int}", (string id, int cid, Consumivel dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            CopiarConsumivel(dto, m.Consumiveis.FirstOrDefault(x => x.Id == cid) ?? throw new RegraException("Item não encontrado."));
        }));
        mesa.MapDelete("/consumiveis/{cid:int}", (string id, int cid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Consumiveis.RemoveAll(x => x.Id == cid);
            foreach (var p in m.Personagens) p.Inventario.RemoveAll(i => i.Tipo == "consumivel" && i.RefId == cid);
        }));

        // ================================================================ INVENTÁRIO
        mesa.MapPost("/personagens/{pid:int}/inventario", (string id, int pid, DarItemDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            string nome = dto.Tipo == "equipamento"
                ? (m.Equipamento(dto.RefId)?.Nome ?? throw new RegraException("Equipamento não encontrado."))
                : (m.Consumiveis.FirstOrDefault(c => c.Id == dto.RefId)?.Nome ?? throw new RegraException("Item não encontrado."));
            int qtd = Math.Clamp(dto.Quantidade, 1, 99);
            AdicionarItem(m, p, dto.Tipo == "equipamento" ? "equipamento" : "consumivel", dto.RefId, qtd);
            MotorCombate.Registrar(m, "sistema", $"🎒 {p.Nome} recebeu {qtd}× {nome}.", autor: p);
        }));
        mesa.MapPost("/personagens/{pid:int}/ouro", (string id, int pid, QuantidadeDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            p.Ouro = Math.Max(0, p.Ouro + dto.Quantidade);
            MotorCombate.Registrar(m, "sistema", dto.Quantidade >= 0 ? $"🪙 {p.Nome} recebeu {dto.Quantidade} de ouro." : $"🪙 {p.Nome} gastou {-dto.Quantidade} de ouro.", autor: p);
        }));
        mesa.MapPost("/personagens/{pid:int}/inventario/{iid:int}/equipar", (string id, int pid, int iid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = Dono(m, q, pid);
            ForaDeCombate(m, p);
            var item = p.Inventario.FirstOrDefault(i => i.Id == iid && i.Tipo == "equipamento") ?? throw new RegraException("Item não encontrado na mochila.");
            var eq = m.Equipamento(item.RefId) ?? throw new RegraException("Esse item não existe mais.");
            EquiparDnd(m, p, item, eq, ctx.Request.Query["mao"] == "secundaria");
        }));
        mesa.MapPost("/personagens/{pid:int}/desequipar", (string id, int pid, DesequiparDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = Dono(m, q, pid);
            ForaDeCombate(m, p);
            // slots: arma, secundaria, armadura, amuleto, magico:{id}
            int? eid = dto.Slot switch
            {
                "arma" => p.ArmaId, "armadura" => p.ArmaduraId, "secundaria" => p.SecundariaId,
                _ when dto.Slot.StartsWith("magico:") && int.TryParse(dto.Slot[7..], out var mid) && p.MagicosIds.Contains(mid) => mid,
                _ => p.AmuletoId
            };
            if (eid == null) return;
            if (dto.Slot == "arma") p.ArmaId = null; else if (dto.Slot == "armadura") p.ArmaduraId = null;
            else if (dto.Slot == "secundaria") p.SecundariaId = null; else if (dto.Slot.StartsWith("magico:")) p.MagicosIds.Remove(eid.Value);
            else p.AmuletoId = null;
            AdicionarItem(m, p, "equipamento", eid.Value, 1);
            p.VidaAtual = Math.Min(p.VidaAtual, Regras.VidaMax(p, m));
        }));
        mesa.MapPost("/personagens/{pid:int}/inventario/{iid:int}/entregar", (string id, int pid, int iid, EntregarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = Dono(m, q, pid);
            ForaDeCombate(m, p);
            var para = m.Personagem(dto.ParaPersonagemId) ?? throw new RegraException("Para quem?");
            var item = p.Inventario.FirstOrDefault(i => i.Id == iid) ?? throw new RegraException("Item não encontrado na mochila.");
            int qtd = Math.Clamp(dto.Quantidade, 1, item.Quantidade);
            item.Quantidade -= qtd;
            if (item.Quantidade <= 0) p.Inventario.Remove(item);
            AdicionarItem(m, para, item.Tipo, item.RefId, qtd);
            MotorCombate.Registrar(m, "sistema", $"🤝 {p.Nome} entregou {qtd}× {NomeItem(m, item)} para {para.Nome}.", autor: p);
        }));
        mesa.MapPost("/personagens/{pid:int}/inventario/{iid:int}/descartar", (string id, int pid, int iid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var p = Dono(m, q, pid);
            var item = p.Inventario.FirstOrDefault(i => i.Id == iid) ?? throw new RegraException("Item não encontrado na mochila.");
            if (--item.Quantidade <= 0) p.Inventario.Remove(item);
        }));
        mesa.MapPost("/usar-item", (string id, UsarItemDto dto, HttpContext ctx, MesaStore store, MotorCombate motor) => Mutacao(store, id, ctx, true, (m, q) =>
        {
            Dono(m, q, dto.PersonagemId);
            motor.UsarItem(m, dto.PersonagemId, dto.ItemId, dto.X is int x && dto.Y is int y ? new Pos(x, y) : null);
        }));

        // ================================================================ CONDIÇÕES E XP (mestre)
        mesa.MapPost("/personagens/{pid:int}/condicao", (string id, int pid, CondicaoDto dto, HttpContext ctx, MesaStore store, MotorCombate motor) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            if (m.Combate?.Ativo != true) throw new RegraException("Condições só valem durante o combate.");
            if (dto.Tipo == "nenhuma")
            {
                m.Combate.Estado(p.Id).Condicoes.Clear();
                MotorCombate.Registrar(m, "sistema", $"🌿 O mestre tirou as condições de {p.Nome}.", autor: p);
                return;
            }
            var l = motor.AplicarCondicao(m, p, dto.Tipo, dto.Turnos) ?? throw new RegraException("Condição desconhecida.");
            MotorCombate.Registrar(m, "efeito", $"🖐️ {l}", autor: p);
        }));
        mesa.MapPost("/personagens/{pid:int}/xp", (string id, int pid, QuantidadeDto dto, HttpContext ctx, MesaStore store, MotorCombate motor) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            MotorCombate.Registrar(m, "sistema", $"✨ {p.Nome} ganhou {dto.Quantidade} XP.", autor: p);
            motor.DarXp(m, p, Math.Clamp(dto.Quantidade, -10000, 10000));
        }));

        // ================================================================ BESTIÁRIO
        mesa.MapPost("/modelos/de/{pid:int}", (string id, int pid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
            var modelo = Copia(p);
            modelo.Id = m.NovoId();
            modelo.Nome = SemNumero(p.Nome);
            modelo.X = modelo.Y = null; modelo.JogadorId = null; modelo.Npc = true;
            modelo.VidaAtual = Regras.VidaMax(modelo, m);
            m.Modelos.Add(modelo);
        }));
        mesa.MapDelete("/modelos/{mid:int}", (string id, int mid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Modelos.RemoveAll(x => x.Id == mid);
        }));
        mesa.MapPost("/modelos/{mid:int}/invocar", (string id, int mid, InvocarDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var modelo = m.Modelos.FirstOrDefault(x => x.Id == mid) ?? throw new RegraException("Modelo não encontrado.");
            int qtd = Math.Clamp(dto.Quantidade, 1, 12);
            var perto = new Pos(dto.X ?? m.Mapa.Largura - 3, dto.Y ?? m.Mapa.Altura / 2);
            int ja = m.Personagens.Count(p => SemNumero(p.Nome) == modelo.Nome);
            for (int i = 0; i < qtd; i++)
            {
                var n = Copia(modelo);
                n.Id = m.NovoId();
                n.Nome = qtd == 1 && ja == 0 ? modelo.Nome : $"{modelo.Nome} {ja + i + 1}";
                n.VidaAtual = Regras.VidaMax(n, m); n.Dnd.Morto = false;
                // um por vez, para a criatura grande não cair em cima da anterior
                if (CasasLivresPerto(m, perto, n.Tam).FirstOrDefault() is { } livre) { n.X = livre.X; n.Y = livre.Y; }
                m.Personagens.Add(n);
            }
            MotorCombate.Registrar(m, "narracao", $"👹 {(qtd == 1 ? modelo.Nome : $"{qtd}× {modelo.Nome}")} apareceu!").Som = "sombra";
        }));

        // ================================================================ ENCONTROS SALVOS
        mesa.MapPost("/encontros", (string id, NomeDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var mapa = JsonSerializer.Deserialize<Mapa>(JsonSerializer.Serialize(m.Mapa, MesaStore.Json), MesaStore.Json)!;
            m.Encontros.Add(new Encontro
            {
                Id = m.NovoId(), Nome = Limitar(string.IsNullOrWhiteSpace(dto.Nome) ? $"Encontro {m.Encontros.Count + 1}" : dto.Nome, 60),
                Mapa = mapa,
                Inimigos = m.Personagens.Where(p => p.Npc && p.NoTabuleiro && p.Vivo).Select(Copia).ToList()
            });
        }));
        mesa.MapPost("/encontros/{eid:int}/carregar", (string id, int eid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            if (m.Combate?.Ativo == true) throw new RegraException("Encerre o combate antes de trocar de encontro.");
            var e = m.Encontros.FirstOrDefault(x => x.Id == eid) ?? throw new RegraException("Encontro não encontrado.");
            CarregarEncontro(m, e);
            MotorCombate.Registrar(m, "narracao", $"🗺️ Cenário: {e.Nome}.").Som = "pagina";
        }));
        mesa.MapDelete("/encontros/{eid:int}", (string id, int eid, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Encontros.RemoveAll(x => x.Id == eid);
        }));

        // ================================================================ VOTAÇÃO
        mesa.MapPost("/votacao", (string id, VotacaoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var opcoes = dto.Opcoes.Where(o => !string.IsNullOrWhiteSpace(o)).Select(o => Limitar(o.Trim(), 60)).Take(6).ToList();
            if (opcoes.Count < 2) throw new RegraException("Coloque pelo menos 2 opções.");
            m.Votacao = new Votacao { Id = m.NovoId(), Pergunta = Limitar(dto.Pergunta ?? "", 160), Opcoes = opcoes };
            MotorCombate.Registrar(m, "narracao", $"🗳️ Votação: {m.Votacao.Pergunta}\n   " + string.Join(" · ", opcoes)).Som = "pagina";
        }));
        mesa.MapPost("/votacao/votar", (string id, VotoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var j = q.Jogador ?? throw new UnauthorizedAccessException("Entre na mesa para votar.");
            var v = m.Votacao is { Aberta: true } vv ? vv : throw new RegraException("Não há votação aberta.");
            if (dto.Opcao < 0 || dto.Opcao >= v.Opcoes.Count) throw new RegraException("Opção inválida.");
            v.Votos[j.Id] = dto.Opcao;
        }));
        mesa.MapPost("/votacao/encerrar", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            var v = m.Votacao ?? throw new RegraException("Não há votação.");
            v.Aberta = false;
            var contagem = v.Opcoes.Select((o, i) => (o, n: v.Votos.Values.Count(x => x == i))).OrderByDescending(x => x.n).ToList();
            MotorCombate.Registrar(m, "narracao", $"🗳️ Resultado: {v.Pergunta}\n" +
                string.Join("\n", contagem.Select((c, i) => $"   {(i == 0 ? "🏆" : "•")} {c.o}: {c.n} voto{(c.n == 1 ? "" : "s")}"))).Som = "pagina";
        }));
        mesa.MapDelete("/votacao", (string id, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.Votacao = null;
        }));

        // ================================================================ TEMPO DE TURNO E AGENDA
        mesa.MapPut("/tempo-turno", (string id, TempoDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            m.TempoTurno = dto.Segundos <= 0 ? 0 : Math.Clamp(dto.Segundos, 15, 600);
            if (m.Combate != null) m.Combate.TurnoComecouEm = DateTime.UtcNow;
        }));
        mesa.MapPut("/agenda", (string id, AgendaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            bool mudouData = m.Agenda.Quando != dto.Quando;
            m.Agenda.Quando = dto.Quando;
            m.Agenda.Observacao = Limitar(dto.Observacao ?? "", 300);
            if (mudouData) m.Agenda.Presencas.Clear();
        }));
        mesa.MapPost("/agenda/presenca", (string id, PresencaDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            var j = q.Jogador ?? throw new UnauthorizedAccessException("Entre na mesa primeiro.");
            if (dto.Resposta is not ("vou" or "talvez" or "nao")) throw new RegraException("Responda vou, talvez ou não.");
            m.Agenda.Presencas[j.Id] = dto.Resposta;
        }));

        // ================================================================ EXPORTAR E IMPORTAR
        // backup completo da mesa (só o mestre)
        mesa.MapGet("/exportar", (string id, HttpContext ctx, MesaStore store) => Tratar(async () =>
        {
            var json = await store.Ler(id, m =>
            {
                if (!Identificar(m, ctx).Mestre) throw new UnauthorizedAccessException("Só o mestre pode exportar.");
                return JsonSerializer.Serialize(m, MesaStore.Json);
            });
            return Results.File(System.Text.Encoding.UTF8.GetBytes(json), "application/json", $"mesa-{id}.json");
        }));

        // biblioteca: skills, itens, consumíveis e bestiário para levar a outra mesa
        mesa.MapGet("/biblioteca", (string id, HttpContext ctx, MesaStore store) => Tratar(async () =>
        {
            var json = await store.Ler(id, m =>
            {
                if (!Identificar(m, ctx).Mestre) throw new UnauthorizedAccessException("Só o mestre pode exportar.");
                return JsonSerializer.Serialize(new Biblioteca(m.Skills, m.Equipamentos, m.Consumiveis, m.Modelos), MesaStore.Json);
            });
            return Results.File(System.Text.Encoding.UTF8.GetBytes(json), "application/json", $"biblioteca-{id}.json");
        }));
        mesa.MapPost("/biblioteca", (string id, Biblioteca dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            q.ExigirMestre();
            // ids novos para não colidir, e as referências dos modelos acompanham
            var mapaSkill = new Dictionary<int, int>();
            var mapaEquip = new Dictionary<int, int>();
            var mapaCons = new Dictionary<int, int>();
            foreach (var s in dto.Skills ?? new()) { var n = s; mapaSkill[s.Id] = n.Id = m.NovoId(); m.Skills.Add(n); }
            foreach (var e in dto.Equipamentos ?? new()) { var n = e; mapaEquip[e.Id] = n.Id = m.NovoId(); m.Equipamentos.Add(n); }
            foreach (var c in dto.Consumiveis ?? new()) { var n = c; mapaCons[c.Id] = n.Id = m.NovoId(); m.Consumiveis.Add(n); }
            foreach (var p in dto.Modelos ?? new())
            {
                p.Id = m.NovoId();
                p.SkillIds = p.SkillIds.Where(mapaSkill.ContainsKey).Select(x => mapaSkill[x]).ToList();
                p.ArmaId = p.ArmaId is int a && mapaEquip.TryGetValue(a, out var na) ? na : null;
                p.ArmaduraId = p.ArmaduraId is int b && mapaEquip.TryGetValue(b, out var nb) ? nb : null;
                p.AmuletoId = p.AmuletoId is int c && mapaEquip.TryGetValue(c, out var nc) ? nc : null;
                p.Inventario = new(); p.X = p.Y = null; p.JogadorId = null; p.Npc = true;
                m.Modelos.Add(p);
            }
            MotorCombate.Registrar(m, "sistema",
                $"📦 Biblioteca importada: {dto.Skills?.Count ?? 0} skills, {dto.Equipamentos?.Count ?? 0} equipamentos, {dto.Consumiveis?.Count ?? 0} consumíveis, {dto.Modelos?.Count ?? 0} monstros.");
        }));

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

        // criar uma mesa nova a partir de um backup
        app.MapPost("/api/mesas/importar", async (HttpContext ctx, MesaStore store) =>
        {
            try
            {
                var m = await JsonSerializer.DeserializeAsync<Mesa>(ctx.Request.Body, MesaStore.Json)
                        ?? throw new RegraException("Arquivo vazio.");
                var nova = await store.Importar(m);
                return Results.Ok(new { nova.Id, nova.CodigoMestre });
            }
            catch (JsonException) { return Results.BadRequest(new { mensagem = "Esse arquivo não é um backup de mesa." }); }
            catch (RegraException ex) { return Results.BadRequest(new { mensagem = ex.Message }); }
        });
    }

    // ==================================================================== ajudantes

    public record Biblioteca(List<Skill>? Skills, List<Equipamento>? Equipamentos, List<Consumivel>? Consumiveis, List<Personagem>? Modelos);

    private static Personagem Dono(Mesa m, Quem q, int pid)
    {
        var p = m.Personagem(pid) ?? throw new RegraException("Personagem não encontrado.");
        if (!q.PodeControlar(p)) throw new UnauthorizedAccessException("Esse personagem não é seu.");
        return p;
    }

    private static void ForaDeCombate(Mesa m, Personagem p)
    {
        if (m.Combate?.Ativo == true && m.Combate.Ordem.Contains(p.Id))
            throw new RegraException("Não dá para mexer na mochila no meio do combate (só usar consumíveis).");
    }

    private static bool ExisteParaLoja(Mesa m, string? tipo, int refId) => tipo switch
    {
        "equipamento" => m.Equipamento(refId) != null,
        "consumivel" => m.Consumiveis.Any(c => c.Id == refId),
        "skill" => m.Skill(refId) is { Proposta: false, Sistema: Sistemas.Dnd },
        _ => false,
    };

    private static void AdicionarItem(Mesa m, Personagem p, string tipo, int refId, int qtd)
    {
        var ja = p.Inventario.FirstOrDefault(i => i.Tipo == tipo && i.RefId == refId);
        if (ja != null) ja.Quantidade = Math.Min(999, ja.Quantidade + qtd);
        else p.Inventario.Add(new ItemInventario { Id = m.NovoId(), Tipo = tipo, RefId = refId, Quantidade = qtd });
    }

    private static string NomeItem(Mesa m, ItemInventario i) => i.Tipo == "equipamento"
        ? m.Equipamento(i.RefId)?.Nome ?? "item"
        : m.Consumiveis.FirstOrDefault(c => c.Id == i.RefId)?.Nome ?? "item";

    /// <summary>Põe o mapa e os inimigos do encontro no tabuleiro (inimigos inteiros, como foram preparados).</summary>
    internal static void CarregarEncontro(Mesa m, Encontro e)
    {
        m.Mapa = JsonSerializer.Deserialize<Mapa>(JsonSerializer.Serialize(e.Mapa, MesaStore.Json), MesaStore.Json)!;
            // tira os NPCs do tabuleiro atual e coloca os do encontro
            m.Personagens.RemoveAll(p => p.Npc && p.NoTabuleiro);
            foreach (var ini in e.Inimigos)
            {
                var n = Copia(ini);
                n.Id = m.NovoId();
                n.VidaAtual = Regras.VidaMax(n, m); n.Dnd.Morto = false;
                n.Lado = Lados.Validar(m, n, n.Lado); // o lado pode ter sido apagado depois de salvar o encontro
                m.Personagens.Add(n);
            }
            // heróis que ficaram em cima de pedra ou fora do mapa vão para a esquerda
            foreach (var h in m.Personagens.Where(p => !p.Npc && p.NoTabuleiro))
            {
                bool ruim = !m.Mapa.Dentro(h.X!.Value, h.Y!.Value) || m.Mapa.Bloqueado(h.X.Value, h.Y.Value) ||
                            m.Personagens.Any(o => o.Id != h.Id && o.Vivo && Grade.Corpo(h.Ancora, h.Tam).Any(o.Ocupa));
                if (ruim && CasasLivresPerto(m, new Pos(1, m.Mapa.Altura / 2)).FirstOrDefault() is { } c) { h.X = c.X; h.Y = c.Y; }
                else if (ruim) h.X = h.Y = null;
            }
    }

    private static Personagem Copia(Personagem p) =>
        JsonSerializer.Deserialize<Personagem>(JsonSerializer.Serialize(p, MesaStore.Json), MesaStore.Json)!;

    private static string SemNumero(string nome) => System.Text.RegularExpressions.Regex.Replace(nome, @"\s+\d+$", "");

    /// <summary>Casas livres em volta de um ponto, das mais perto para as mais longe.</summary>
    private static IEnumerable<Pos> CasasLivresPerto(Mesa m, Pos centro, int tam = 1)
    {
        var todas = new List<Pos>();
        for (int x = 0; x < m.Mapa.Largura; x++)
            for (int y = 0; y < m.Mapa.Altura; y++)
                if (MotorCombate.CabeAli(m, new Pos(x, y), tam)) todas.Add(new Pos(x, y));
        return todas.OrderBy(p => Grade.Distancia(p, centro));
    }

    private static void CopiarEvento(Mesa m, EventoBauDto d, EventoBau ev)
    {
        ev.Titulo = Limitar(string.IsNullOrWhiteSpace(d.Titulo) ? "Evento sem título" : d.Titulo.Trim(), 80);
        ev.Texto = Limitar(d.Texto ?? "", 4000);
        ev.Imagem = string.IsNullOrWhiteSpace(d.Imagem) ? null : d.Imagem;
        // índice do botão do item conta só entre os preenchidos
        var brutas = (d.Opcoes ?? new()).Select(o => Limitar((o ?? "").Trim(), 40)).ToList();
        int? botao = d.BotaoItem is int b && b >= 0 && b < brutas.Count && brutas[b] != "" ? brutas.Take(b).Count(o => o != "") : null;
        ev.Opcoes = brutas.Where(o => o != "").Take(Bau.MaxOpcoes).ToList();
        if (d.ItemId is int iid && d.ItemTipo is "equipamento" or "consumivel")
        {
            bool existe = d.ItemTipo == "equipamento" ? m.Equipamento(iid) != null : m.Consumiveis.Any(c => c.Id == iid);
            if (!existe) throw new RegraException("Esse item não existe na mesa.");
            ev.ItemTipo = d.ItemTipo; ev.ItemId = iid;
            ev.BotaoItem = botao is int x && x < ev.Opcoes.Count ? x : null;
        }
        else { ev.ItemTipo = null; ev.ItemId = null; ev.BotaoItem = null; }
    }

    private static void CopiarVerbete(VerbeteDto d, Verbete v)
    {
        v.Tipo = d.Tipo is "npc" or "lugar" or "faccao" or "item" or "outro" ? d.Tipo : "outro";
        v.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Sem nome" : d.Nome.Trim(), 80);
        v.Imagem = string.IsNullOrWhiteSpace(d.Imagem) ? null : d.Imagem;
        v.Texto = Limitar(d.Texto ?? "", 20000);
        v.Segredo = Limitar(d.Segredo ?? "", 20000);
        v.Visivel = d.Visivel;
    }

    /// <summary>
    /// Equipar no D&D: arma na mão principal (ou na secundária, se leve), escudo na mão livre, armadura no corpo e
    /// itens mágicos em uso (até 3 sintonizados). O que sai do lugar volta para a mochila.
    /// </summary>
    private static void EquiparDnd(Mesa m, Personagem p, ItemInventario item, Equipamento eq, bool naSecundaria)
    {
        var devolver = new List<int>();
        var principal = m.Equipamento(p.ArmaId);
        switch (eq.Tipo)
        {
            case TipoEquipamento.Arma when naSecundaria:
                if (!eq.Tem("leve")) throw new RegraException($"Na outra mão só vai arma leve (ou um escudo).");
                if (principal?.Tem("duasMaos") == true) throw new RegraException($"[{principal.Nome}] usa as duas mãos.");
                if (p.SecundariaId is int s1) devolver.Add(s1);
                p.SecundariaId = eq.Id;
                break;
            case TipoEquipamento.Arma:
                if (p.ArmaId is int a1) devolver.Add(a1);
                p.ArmaId = eq.Id;
                if (eq.Tem("duasMaos") && p.SecundariaId is int s2) { devolver.Add(s2); p.SecundariaId = null; }
                break;
            case TipoEquipamento.Escudo:
                if (principal?.Tem("duasMaos") == true) throw new RegraException($"[{principal.Nome}] usa as duas mãos: não dá para usar escudo junto.");
                if (p.SecundariaId is int s3) devolver.Add(s3);
                p.SecundariaId = eq.Id;
                break;
            case TipoEquipamento.Armadura:
                if (p.ArmaduraId is int r1) devolver.Add(r1);
                p.ArmaduraId = eq.Id;
                break;
            default: // item mágico
                if (p.MagicosIds.Contains(eq.Id)) throw new RegraException($"{p.Nome} já está usando [{eq.Nome}].");
                if (eq.Sintonizacao && RegrasDnd.Sintonizados(p, m) >= RegrasDnd.SintonizacaoMax)
                    throw new RegraException($"{p.Nome} já está sintonizado com {RegrasDnd.SintonizacaoMax} itens. Tire um antes.");
                if (p.MagicosIds.Count >= 6) throw new RegraException("Itens mágicos demais em uso (máximo 6).");
                p.MagicosIds.Add(eq.Id);
                break;
        }
        if (--item.Quantidade <= 0) p.Inventario.Remove(item);
        foreach (var d in devolver) AdicionarItem(m, p, "equipamento", d, 1);
        p.VidaAtual = Math.Min(p.VidaAtual, Regras.VidaMax(p, m));
    }

    private static void CopiarConsumivel(Consumivel d, Consumivel c)
    {
        c.Imagem = Endpoints.ImagemDeItem(d.Imagem);
        c.Nome = Limitar(string.IsNullOrWhiteSpace(d.Nome) ? "Item sem nome" : d.Nome.Trim(), 40);
        c.Descricao = Limitar(d.Descricao ?? "", 500);
        c.Efeito = d.Efeito is "Cura" or "Dano" or "Buff" or "Remedio" or "Livro" ? d.Efeito : "Cura";
        c.SkillId = c.Efeito == "Livro" ? d.SkillId : null;
        c.Quantidade = Math.Clamp(d.Quantidade, 1, 6);
        c.Faces = Math.Clamp(d.Faces, 2, 12);
        c.Alcance = Math.Clamp(d.Alcance, 0, 8);
        c.Raio = Math.Clamp(d.Raio, 0, 2);
        c.Atributo = d.Atributo;
        c.Valor = Math.Clamp(d.Valor, -Regras.BuffValorMax, Regras.BuffValorMax);
        c.Duracao = Math.Clamp(d.Duracao, 1, Regras.BuffDuracaoMax);
        c.Condicao = Efeitos.CondicaoValida(d.Condicao) ? d.Condicao : "";
        c.Superficie = Efeitos.SuperficieValida(d.Superficie) ? d.Superficie : "";
        // D&D: pergaminho lança uma magia uma vez; bônus fixo no dado; ação ou bônus; resistência para dano
        if (d.Efeito == "Pergaminho") { c.Efeito = "Pergaminho"; c.SkillId = d.SkillId; }
        c.Quantidade = Math.Clamp(d.Quantidade, 1, 20);
        c.Alcance = Math.Clamp(d.Alcance, 0, 30);
        c.Raio = Math.Clamp(d.Raio, 0, 4);
        c.BonusFixo = Math.Clamp(d.BonusFixo, 0, 30);
        c.Uso = d.Uso == "bonus" ? "bonus" : "acao";
        c.Cd = c.Efeito == "Dano" ? Math.Clamp(d.Cd, 0, 25) : 0;
        c.Resistencia = d.Resistencia;
        c.MetadeSePassar = d.MetadeSePassar;
    }
}

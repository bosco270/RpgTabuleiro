using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas das notas do mestre (tópicos e anotações).</summary>
public static partial class EndpointsMesa
{
    private static void MapearNotas(RouteGroupBuilder mesa)
    {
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
    }
}

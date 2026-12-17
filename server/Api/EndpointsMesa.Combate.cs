using System.Text.Json;
using RpgTabuleiro.Dominio;
using RpgTabuleiro.Infra;
using static RpgTabuleiro.Api.Endpoints;

namespace RpgTabuleiro.Api;

/// <summary>Rotas de apoio ao combate: lados, testes de atributo, condições e XP.</summary>
public static partial class EndpointsMesa
{
    private static void MapearCombate(RouteGroupBuilder mesa)
    {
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
        // aparência (raça, cabelo, roupa...): quem controla o personagem preenche, para o texto da imagem e a ficha
        mesa.MapPut("/personagens/{pid:int}/aparencia", (string id, int pid, Dictionary<string, string> dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            Controla(m, q, pid);
            m.Personagem(pid)!.Aparencia = Aparencia.Limpar(dto);
        }));
        // personalidade, origem e anotações (aba Personagem da ficha)
        mesa.MapPut("/personagens/{pid:int}/detalhes", (string id, int pid, DetalhesDto dto, HttpContext ctx, MesaStore store) => Mutacao(store, id, ctx, (m, q) =>
        {
            Controla(m, q, pid);
            var p = m.Personagem(pid)!;
            p.Detalhes = Aparencia.Limpar(dto.Detalhes, Aparencia.CamposDetalhes);
            p.Anotacoes = Limitar((dto.Anotacoes ?? "").Trim(), Aparencia.AnotacoesMax);
        }));

        // concentração (5e): soltar por vontade própria, sem gastar ação (dono ou mestre)
        mesa.MapPost("/personagens/{pid:int}/concentracao/soltar", (string id, int pid, HttpContext ctx, MesaStore store, MotorCombate motor) => Mutacao(store, id, ctx, desfazivel: true, acao: (m, q) =>
        {
            Controla(m, q, pid);
            motor.SoltarConcentracao(m, pid);
        }));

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
    }
}

namespace RpgTabuleiro.Dominio;

// Saque dos inimigos e o quadro do fim do combate.
public partial class MotorCombate
{
    // =============================================================== NÚMEROS DO COMBATE

    /// <summary>
    /// Conta dano e cura para o quadro do fim. Quem fez é quem está jogando agora
    /// (as criaturas invocadas contam para quem chamou). Dano em aliado não conta.
    /// </summary>
    private static void Contar(Mesa m, Personagem alvo, int dano, int cura)
    {
        var c = m.Combate;
        if (c is not { Ativo: true }) return;
        if (dano > 0 && alvo.InvocadoPor == null) c.Stats(alvo.Id).Recebido += dano;
        if ((c.AutorForcado ?? c.AtualId) is not int atorId || m.Personagem(atorId) is not { } ator) return;
        int quem = ator.InvocadoPor ?? ator.Id;
        if (dano > 0 && ator.Id != alvo.Id && !Regras.Aliados(ator, alvo)) c.Stats(quem).Dano += dano;
        if (cura > 0 && Regras.Aliados(ator, alvo)) c.Stats(quem).Cura += cura;
    }

    private void GerarResumo(Mesa m, bool? vitoria)
    {
        var c = m.Combate!;
        var r = new ResumoCombate { Id = m.NovoId(), Vitoria = vitoria, Rodadas = c.Rodada, Saques = c.Saques.ToList() };
        foreach (var id in c.Ordem)
        {
            var p = m.Personagem(id);
            if (p == null || p.InvocadoPor != null) continue;
            var s = c.Estatisticas.GetValueOrDefault(id) ?? new EstatCombate();
            r.Linhas.Add(new LinhaResumo
            {
                PersonagemId = id, Nome = p.Nome, Cor = p.Cor, Npc = p.Npc, Caiu = !p.Vivo,
                Dano = s.Dano, Recebido = s.Recebido, Cura = s.Cura, Abates = s.Abates, Xp = s.Xp
            });
        }
        // destaque: o herói que mais pesou (dano + cura + derrubadas)
        var melhor = r.Linhas.Where(l => !l.Npc).OrderByDescending(l => l.Dano + l.Cura + l.Abates * 10).FirstOrDefault();
        if (melhor != null && melhor.Dano + melhor.Cura > 0)
        {
            var partes = new List<string>();
            if (melhor.Dano > 0) partes.Add($"{melhor.Dano} de dano");
            if (melhor.Cura > 0) partes.Add($"{melhor.Cura} de cura");
            if (melhor.Abates > 0) partes.Add($"{melhor.Abates} inimigo{(melhor.Abates > 1 ? "s" : "")} derrubado{(melhor.Abates > 1 ? "s" : "")}");
            r.Destaque = $"{melhor.Nome}: {string.Join(", ", partes)}";
        }
        m.Resumo = r;
    }

    /// <summary>O resumo em texto, para guardar no diário.</summary>
    public static string ResumoEmTexto(ResumoCombate r)
    {
        var t = new System.Text.StringBuilder();
        t.AppendLine((r.Vitoria switch { true => "🏆 Vitória", false => "💀 Derrota", _ => "🏳️ Combate encerrado" }) + $" em {r.Rodadas} rodada{(r.Rodadas == 1 ? "" : "s")}");
        if (r.Destaque != "") t.AppendLine($"⭐ Destaque — {r.Destaque}");
        foreach (var l in r.Linhas.Where(l => !l.Npc))
            t.AppendLine($"{l.Nome}{(l.Caiu ? " (caiu)" : "")}: ⚔️ {l.Dano} · 🛡️ {l.Recebido} · 💚 {l.Cura} · ☠️ {l.Abates}{(l.Xp > 0 ? $" · ✨ {l.Xp} XP" : "")}");
        if (r.Saques.Count > 0) t.AppendLine("💰 " + string.Join("; ", r.Saques));
        return t.ToString().TrimEnd();
    }

    // =============================================================== SAQUE

    /// <summary>O inimigo cai e o que tinha na mochila (ouro e itens) fica num saquinho na casa dele.</summary>
    private static void SoltarSaque(Mesa m, Personagem npc)
    {
        if (!npc.NoTabuleiro || (npc.Ouro <= 0 && npc.Inventario.Count == 0)) return;
        int x = npc.X!.Value, y = npc.Y!.Value;
        var s = m.Mapa.Saques.FirstOrDefault(k => k.X == x && k.Y == y);
        if (s == null) m.Mapa.Saques.Add(s = new Saque { Id = m.NovoId(), X = x, Y = y, De = npc.Nome });
        s.Ouro += npc.Ouro;
        foreach (var i in npc.Inventario) Juntar(m, s.Itens, i.Tipo, i.RefId, i.Quantidade);
        var texto = DescreverSaque(m, npc.Ouro, npc.Inventario);
        npc.Ouro = 0; npc.Inventario = new();
        m.Combate?.Saques.Add($"{npc.Nome}: {texto}");
        Registrar(m, "efeito", $"💰 {npc.Nome} deixou cair: {texto}. Pare em cima para pegar.", autor: npc).Som = "moeda";
    }

    /// <summary>Quem para em cima de um saquinho leva tudo para a mochila.</summary>
    internal static string? PegarSaque(Mesa m, Personagem p)
    {
        if (!p.NoTabuleiro || p.InvocadoPor != null) return null;
        var s = m.Mapa.Saques.FirstOrDefault(k => k.X == p.X && k.Y == p.Y);
        if (s == null) return null;
        p.Ouro += s.Ouro;
        foreach (var i in s.Itens) Juntar(m, p.Inventario, i.Tipo, i.RefId, i.Quantidade);
        m.Mapa.Saques.Remove(s);
        return $"🎒 {p.Nome} pegou: {DescreverSaque(m, s.Ouro, s.Itens)}.";
    }

    private static void Juntar(Mesa m, List<ItemInventario> lista, string tipo, int refId, int qtd)
    {
        var ja = lista.FirstOrDefault(i => i.Tipo == tipo && i.RefId == refId);
        if (ja != null) ja.Quantidade += qtd;
        else lista.Add(new ItemInventario { Id = m.NovoId(), Tipo = tipo, RefId = refId, Quantidade = qtd });
    }

    public static string DescreverSaque(Mesa m, int ouro, IEnumerable<ItemInventario> itens)
    {
        var partes = new List<string>();
        if (ouro > 0) partes.Add($"{ouro} ouro");
        foreach (var i in itens)
        {
            var nome = i.Tipo == "equipamento" ? m.Equipamentos.FirstOrDefault(e => e.Id == i.RefId)?.Nome : m.Consumiveis.FirstOrDefault(c => c.Id == i.RefId)?.Nome;
            partes.Add((i.Quantidade > 1 ? $"{i.Quantidade}× " : "") + (nome ?? "item"));
        }
        return partes.Count == 0 ? "nada" : string.Join(", ", partes);
    }
}

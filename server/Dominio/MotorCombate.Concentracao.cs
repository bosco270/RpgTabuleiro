namespace RpgTabuleiro.Dominio;

// Concentração, como no 5e: quem usa uma skill que exige concentração mantém só uma por vez. O efeito dela
// (buff, condição, superfície) carrega o id de quem concentra e some de todo mundo quando a concentração acaba:
// outra skill de concentração, dano com teste de CON falho (CD 10 ou metade do dano), cair, ficar atordoado,
// sair do tabuleiro ou soltar por vontade própria.
public partial class MotorCombate
{
    /// <summary>Começa a concentrar numa skill (larga a anterior). Devolve o id para marcar os efeitos.</summary>
    private int? ComecarConcentracao(Mesa m, Personagem p, Skill s)
    {
        if (!s.Concentracao || m.Combate?.Ativo != true) return null;
        var est = m.Combate.Estado(p.Id);
        if (est.Concentrando is { } antes) EncerrarConcentracao(m, p, $"🧠 {p.Nome} larga [{antes.Nome}] para se concentrar em [{s.Nome}].");
        est.Concentrando = new Concentracao { SkillId = s.Id, Nome = s.Nome };
        return p.Id;
    }

    /// <summary>Quem está concentrado tomou dano: o teste roda no fim da ação (ConferirConcentracao).</summary>
    private static void MarcarDanoConcentracao(Mesa m, Personagem alvo, int dano)
    {
        if (dano > 0 && m.Combate?.Ativo == true && m.Combate.Estados.TryGetValue(alvo.Id, out var e) && e.Concentrando != null)
            m.Combate.DanoNaConcentracao.Add((alvo.Id, dano));
    }

    /// <summary>
    /// Roda depois de toda ação: um teste de CON para cada dano que quem concentra tomou, e o fim da concentração
    /// de quem caiu, ficou atordoado, saiu do tabuleiro ou já não tem efeito nenhum no ar.
    /// </summary>
    public void ConferirConcentracao(Mesa m)
    {
        var c = m.Combate;
        if (c?.Ativo != true) return;
        var pendentes = c.DanoNaConcentracao.ToList();
        c.DanoNaConcentracao.Clear();
        foreach (var (id, dano) in pendentes)
        {
            var p = m.Personagem(id);
            if (p == null || !p.Vivo || c.Estado(id).Concentrando is not { } conc) continue;
            int cd = Math.Max(10, dano / 2);
            var (r, todas, _) = RolarD20(m, p, RegrasDnd.Resistencia(p, Atributo.Con, m), $"Concentração (CON) · {p.Nome}", 0, 0);
            var teste = $"d20 [{r.Naturais[0]}] {RegrasDnd.Sinal(r.Bonus)} = {r.Total} contra CD {cd}";
            if (r.Total >= cd) Registrar(m, "efeito", $"🧠 {p.Nome} segura a concentração em [{conc.Nome}]: CON {teste}.", todas, p);
            else
            {
                Registrar(m, "efeito", $"💥 {p.Nome} perde a concentração: CON {teste}.", todas, p).Som = "maldicao";
                EncerrarConcentracao(m, p, null);
            }
        }
        foreach (var (id, est) in c.Estados.Where(kv => kv.Value.Concentrando != null).ToList())
        {
            var p = m.Personagem(id);
            string? motivo = p == null || !p.Vivo ? "caiu" : !p.NoTabuleiro ? "saiu do tabuleiro"
                : est.Condicoes.Any(x => x.Tipo == "atordoado") ? "está atordoado" : null;
            if (p == null || (motivo == null && TemEfeito(m, id))) continue;
            if (motivo != null) EncerrarConcentracao(m, p, $"💥 {p.Nome} {motivo} e perde a concentração.");
            else est.Concentrando = null; // o efeito já acabou sozinho (tempo, resistência): nada a avisar
        }
    }

    /// <summary>O jogador (ou o mestre) solta a concentração por vontade própria. No 5e não gasta ação.</summary>
    public void SoltarConcentracao(Mesa m, int personagemId)
    {
        var p = m.Personagem(personagemId) ?? throw new RegraException("Personagem não encontrado.");
        if (m.Combate?.Ativo != true || m.Combate.Estado(p.Id).Concentrando is not { } conc)
            throw new RegraException($"{p.Nome} não está concentrado em nada.");
        EncerrarConcentracao(m, p, $"🧠 {p.Nome} solta a concentração em [{conc.Nome}].");
    }

    private static bool TemEfeito(Mesa m, int id) =>
        m.Combate!.Estados.Values.Any(e => e.Buffs.Any(b => b.Concentracao == id) || e.Condicoes.Any(x => x.Concentracao == id))
        || m.Mapa.Superficies.Any(s => s.Concentracao == id);

    /// <summary>Tira de todo mundo o que veio da concentração dele e avisa na crônica.</summary>
    private void EncerrarConcentracao(Mesa m, Personagem p, string? aviso)
    {
        var c = m.Combate!;
        var est = c.Estado(p.Id);
        var conc = est.Concentrando;
        est.Concentrando = null;
        if (conc == null) return;
        var livres = new List<string>();
        foreach (var (id, e) in c.Estados)
        {
            int antes = e.Buffs.Count + e.Condicoes.Count;
            e.Buffs.RemoveAll(b => b.Concentracao == p.Id);
            e.Condicoes.RemoveAll(x => x.Concentracao == p.Id);
            if (e.Buffs.Count + e.Condicoes.Count < antes && m.Personagem(id) is { } q) livres.Add(q.Nome);
        }
        int casas = m.Mapa.Superficies.RemoveAll(s => s.Concentracao == p.Id);
        var fim = $"   ✨ [{conc.Nome}] acaba" + (livres.Count > 0 ? $" ({string.Join(", ", livres)})" : "") + (casas > 0 ? ", e o chão volta ao normal" : "") + ".";
        Registrar(m, "efeito", aviso == null ? fim.TrimStart() : $"{aviso}\n{fim}", autor: p);
    }
}

namespace RpgTabuleiro.Dominio;

/// <summary>
/// O baú do mestre: revela um evento preparado para todos ou para alguns heróis,
/// com um teste opcional (ex.: Sabedoria CD 13 para perceber algo). O teste é rolado
/// pelo sistema e só o mestre vê os dados; quem falha não fica sabendo que havia algo.
/// </summary>
public static class Bau
{
    public const int Maximo = 200;
    public const int MaxOpcoes = 3;
    public const int MaxGuardadas = 40;

    /// <summary>Mostra uma revelação (carta, imagem, texto) na tela. Para vazio = todos.</summary>
    public static Revelacao Mostrar(Mesa m, string titulo, string texto, string? imagem, List<int> para, EventoBau? ev = null)
    {
        var r = new Revelacao { Id = m.NovoId(), Titulo = titulo, Texto = texto, Imagem = imagem, Para = para,
            EventoId = ev?.Id, Opcoes = ev?.Opcoes.ToList() ?? new(),
            ItemTipo = ev?.ItemTipo, ItemId = ev?.ItemId, BotaoItem = ev?.BotaoItem };
        m.Revelacoes.Add(r);
        // guarda as recentes para reler; as abertas ficam sempre
        while (m.Revelacoes.Count(x => !x.Aberta) > MaxGuardadas) m.Revelacoes.Remove(m.Revelacoes.First(x => !x.Aberta));
        var e = MotorCombate.Registrar(m, "narracao", $"🖼️ O mestre revelou: {(string.IsNullOrWhiteSpace(titulo) ? "algo" : titulo)}.");
        e.Som = "pagina";
        e.RevelacaoId = r.Id;
        if (para.Count > 0) { e.Privado = true; e.Jogadores = para.ToList(); }
        return r;
    }

    /// <summary>
    /// Play de um evento. <paramref name="todos"/> = todos os heróis (e quem assiste, se não houver teste);
    /// senão, só os <paramref name="personagemIds"/>. Com <paramref name="teste"/>, cada herói rola d20 + atributo
    /// contra a CD e só os que passam veem. Devolve os nomes de quem viu.
    /// </summary>
    public static List<string> Revelar(Mesa m, Dados dados, int eventoId, bool todos, List<int>? personagemIds, Atributo? teste, int cd)
    {
        var ev = m.Bau.FirstOrDefault(x => x.Id == eventoId) ?? throw new RegraException("Esse evento não está mais no baú.");
        var herois = todos
            ? m.Personagens.Where(p => !p.Npc && p.InvocadoPor == null).ToList()
            : (personagemIds ?? new()).Distinct().Select(m.Personagem).Where(p => p is { Npc: false }).Select(p => p!).ToList();
        if (!todos && herois.Count == 0) throw new RegraException("Escolha para quem revelar.");

        // sem teste e para todos: aparece para a mesa inteira
        if (teste == null && todos)
        {
            Mostrar(m, ev.Titulo, ev.Texto, ev.Imagem, new(), ev);
            ev.Revelacoes.Add(new UsoBau { Para = "todos" });
            return herois.Select(h => h.Nome).ToList();
        }

        var viram = herois;
        if (teste is Atributo at)
        {
            cd = Math.Clamp(cd, 2, 30);
            viram = new();
            var linhas = new List<string>();
            var rolagens = new List<Rolagem>();
            foreach (var h in herois)
            {
                int md = RegrasDnd.ModDe(h, at, m);
                var d = dados.Rolar(1, 20, md, rotulo: $"{Regras.Sigla(at)} · {h.Nome}", skin: MotorCombate.SkinDe(m, h));
                int nat = d.Naturais[0];
                bool ok = nat == 20 || (nat != 1 && d.Total >= cd);
                if (ok) viram.Add(h);
                rolagens.Add(d);
                linhas.Add($"   {h.Nome}: d20 [{nat}] {RegrasDnd.Sinal(md)} = {d.Total} → {(ok ? "✅ percebeu" : "❌ não percebeu")}");
            }
            // só o mestre vê: quem falhou nem fica sabendo que havia um teste
            var e = MotorCombate.Registrar(m, "narracao",
                $"🔒 Teste secreto de {Regras.Sigla(at)} CD {cd} para \"{ev.Titulo}\"\n{string.Join("\n", linhas)}", rolagens);
            e.Privado = true;
            e.Jogadores = new();
        }

        var jogadores = viram.Where(h => h.JogadorId is int j && m.Jogadores.Any(x => x.Id == j))
            .Select(h => h.JogadorId!.Value).Distinct().ToList();
        if (jogadores.Count == 0)
        {
            ev.Revelacoes.Add(new UsoBau { Para = "ninguém" });
            var e = MotorCombate.Registrar(m, "narracao", viram.Count == 0
                ? $"🔒 Ninguém percebeu \"{ev.Titulo}\"."
                : $"🔒 \"{ev.Titulo}\": {string.Join(", ", viram.Select(h => h.Nome))} sem jogador na mesa, nada foi mostrado.");
            e.Privado = true;
            e.Jogadores = new();
            return new();
        }
        Mostrar(m, ev.Titulo, ev.Texto, ev.Imagem, jogadores, ev);
        var nomes = viram.Where(h => h.JogadorId is int j && jogadores.Contains(j)).Select(h => h.Nome).ToList();
        ev.Revelacoes.Add(new UsoBau { Para = string.Join(", ", nomes) });
        return nomes;
    }

    /// <summary>
    /// O jogador clica num dos botões do evento. Uma resposta por jogador; o mestre recebe o aviso
    /// (e o próprio jogador vê na crônica dele). O que acontece depois é com o mestre.
    /// </summary>
    public static string Responder(Mesa m, Jogador j, int revelacaoId, int opcao)
    {
        var r = m.Revelacoes.FirstOrDefault(x => x.Id == revelacaoId) ?? throw new RegraException("Essa revelação não existe mais.");
        if (!r.Aberta) throw new RegraException("O mestre já encerrou esta escolha.");
        if (r.Para.Count > 0 && !r.Para.Contains(j.Id)) throw new RegraException("Isso não foi mostrado para você.");
        if (opcao < 0 || opcao >= r.Opcoes.Count) throw new RegraException("Essa escolha não existe.");
        if (r.Respostas.ContainsKey(j.Id)) throw new RegraException("Você já escolheu.");
        var meus = m.Personagens.Where(p => p.JogadorId == j.Id && !p.Npc && p.InvocadoPor == null).ToList();
        bool pegaItem = opcao == r.BotaoItem && r.ItemId != null;
        if (pegaItem)
        {
            if (r.ItemCom != null) throw new RegraException($"{r.ItemCom} já pegou o item. Escolha outra opção.");
            if (meus.Count == 0) throw new RegraException("Você precisa de um herói para pegar o item.");
            if (!ItemExiste(m, r.ItemTipo, r.ItemId!.Value)) throw new RegraException("Esse item não existe mais na mesa.");
        }
        r.Respostas[j.Id] = opcao;
        var herois = meus.Select(p => p.Nome).ToList();
        var quem = herois.Count > 0 ? $"{j.Nome} ({string.Join(", ", herois)})" : j.Nome;
        var linha = $"{quem}: {r.Opcoes[opcao]}";
        if (pegaItem) linha += $" → 🎁 {Entregar(m, r, meus[0])}";
        if (r.EventoId is int eid && m.Bau.FirstOrDefault(x => x.Id == eid) is { } ev && ev.Revelacoes.Count > 0)
            ev.Revelacoes[^1].Respostas.Add(linha);
        var e = MotorCombate.Registrar(m, "narracao", $"👉 {quem} escolheu: {r.Opcoes[opcao]} (em \"{(r.Titulo == "" ? "revelação" : r.Titulo)}\")");
        e.Privado = true;
        e.Jogadores = new() { j.Id };
        e.Som = "pagina";
        return linha;
    }

    /// <summary>O mestre entrega o item do card a um herói (quando não há botão, ou se quiser dar a outro).</summary>
    public static string EntregarPeloMestre(Mesa m, int revelacaoId, int personagemId)
    {
        var r = m.Revelacoes.FirstOrDefault(x => x.Id == revelacaoId) ?? throw new RegraException("Essa revelação não existe mais.");
        if (r.ItemId == null) throw new RegraException("Essa revelação não tem item.");
        if (r.ItemCom != null) throw new RegraException($"{r.ItemCom} já ficou com o item.");
        var p = m.Personagem(personagemId) is { Npc: false } h ? h : throw new RegraException("Escolha um herói.");
        if (!ItemExiste(m, r.ItemTipo, r.ItemId.Value)) throw new RegraException("Esse item não existe mais na mesa.");
        return Entregar(m, r, p);
    }

    private static bool ItemExiste(Mesa m, string? tipo, int id) =>
        tipo == "equipamento" ? m.Equipamento(id) != null : m.Consumiveis.Any(c => c.Id == id);

    /// <summary>Põe o item na mochila, marca a revelação e avisa a mesa. Devolve "Medalhão do Sino foi para Bram".</summary>
    private static string Entregar(Mesa m, Revelacao r, Personagem p)
    {
        var tipo = r.ItemTipo == "equipamento" ? "equipamento" : "consumivel";
        var id = r.ItemId!.Value;
        var ja = p.Inventario.FirstOrDefault(i => i.Tipo == tipo && i.RefId == id);
        if (ja != null) ja.Quantidade = Math.Min(999, ja.Quantidade + 1);
        else p.Inventario.Add(new ItemInventario { Id = m.NovoId(), Tipo = tipo, RefId = id, Quantidade = 1 });
        r.ItemCom = p.Nome;
        var nome = tipo == "equipamento" ? m.Equipamento(id)!.Nome : m.Consumiveis.First(c => c.Id == id).Nome;
        var e = MotorCombate.Registrar(m, "narracao", $"🎁 {nome} foi para a mochila de {p.Nome}.");
        e.Som = "moeda";
        if (r.Para.Count > 0) { e.Privado = true; e.Jogadores = r.Para.ToList(); }
        return $"{nome} foi para {p.Nome}";
    }

    /// <summary>"Fechar para todos": some da tela e as escolhas acabam. Sem id, fecha todas as abertas.</summary>
    public static void Fechar(Mesa m, int? revelacaoId)
    {
        foreach (var r in m.Revelacoes.Where(x => x.Aberta && (revelacaoId == null || x.Id == revelacaoId)))
            r.Aberta = false;
    }

    /// <summary>Quem pode ver esta revelação (o mestre vê todas).</summary>
    public static bool Ve(Revelacao r, bool mestre, int? jogadorId) =>
        mestre || r.Para.Count == 0 || (jogadorId is int j && r.Para.Contains(j));
}

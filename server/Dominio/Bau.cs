namespace RpgTabuleiro.Dominio;

/// <summary>
/// O baú do mestre: revela um evento preparado para todos ou para alguns heróis,
/// com um teste opcional (ex.: Sabedoria CD 13 para perceber algo). O teste é rolado
/// pelo sistema e só o mestre vê os dados; quem falha não fica sabendo que havia algo.
/// </summary>
public static class Bau
{
    public const int Maximo = 200;

    /// <summary>Mostra uma revelação (carta, imagem, texto) na tela. Para vazio = todos.</summary>
    public static Revelacao Mostrar(Mesa m, string titulo, string texto, string? imagem, List<int> para)
    {
        m.Revelacao = new Revelacao { Id = m.NovoId(), Titulo = titulo, Texto = texto, Imagem = imagem, Para = para };
        var e = MotorCombate.Registrar(m, "narracao", $"🖼️ O mestre revelou: {(string.IsNullOrWhiteSpace(titulo) ? "algo" : titulo)}.");
        e.Som = "pagina";
        if (para.Count > 0) { e.Privado = true; e.Jogadores = para.ToList(); }
        return m.Revelacao;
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
            Mostrar(m, ev.Titulo, ev.Texto, ev.Imagem, new());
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
        Mostrar(m, ev.Titulo, ev.Texto, ev.Imagem, jogadores);
        var nomes = viram.Where(h => h.JogadorId is int j && jogadores.Contains(j)).Select(h => h.Nome).ToList();
        ev.Revelacoes.Add(new UsoBau { Para = string.Join(", ", nomes) });
        return nomes;
    }
}

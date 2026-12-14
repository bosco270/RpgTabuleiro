namespace RpgTabuleiro.Dominio;

/// <summary>Caderno do mestre: tópicos e notas (dois níveis só, de propósito: uma mesa entre amigos não precisa de mais).</summary>
public static class Caderno
{
    public const int MaxTopicos = 40, MaxNotasPorTopico = 150, MaxTexto = 50000, MaxTitulo = 80, MaxFixadas = 3;

    /// <summary>O tópico com esse nome (sem diferenciar maiúsculas), criado se não existir.</summary>
    public static TopicoNotas Topico(Mesa m, string nome)
    {
        var t = m.Topicos.FirstOrDefault(t => string.Equals(t.Nome, nome, StringComparison.OrdinalIgnoreCase));
        if (t != null) return t;
        if (m.Topicos.Count >= MaxTopicos) throw new RegraException($"No máximo {MaxTopicos} tópicos.");
        t = new TopicoNotas { Id = m.NovoId(), Nome = nome };
        m.Topicos.Add(t);
        return t;
    }

    public static Nota NovaNota(Mesa m, TopicoNotas t, string titulo)
    {
        if (t.Notas.Count >= MaxNotasPorTopico) throw new RegraException($"No máximo {MaxNotasPorTopico} notas por tópico.");
        var n = new Nota { Id = m.NovoId(), Titulo = Titulo(titulo, "Nova nota") };
        t.Notas.Add(n);
        return n;
    }

    public static (TopicoNotas topico, Nota nota) Achar(Mesa m, int notaId) =>
        m.Topicos.SelectMany(t => t.Notas.Select(n => (t, n))).FirstOrDefault(x => x.n.Id == notaId) is var (t, n) && n != null
            ? (t, n) : throw new RegraException("Nota não encontrada.");

    public static string Titulo(string? s, string padrao)
    {
        var t = (s ?? "").Trim().ReplaceLineEndings(" ");
        if (t.Length > MaxTitulo) t = t[..MaxTitulo];
        return t.Length == 0 ? padrao : t;
    }

    /// <summary>Ajuste 4: o texto único das anotações antigas vira a nota "Anotações gerais" no tópico "Geral".</summary>
    public static void Migrar(Mesa m)
    {
        if (string.IsNullOrWhiteSpace(m.NotasMestre)) { m.NotasMestre = ""; return; }
        NovaNota(m, Topico(m, "Geral"), "Anotações gerais").Texto = m.NotasMestre;
        m.NotasMestre = "";
    }
}

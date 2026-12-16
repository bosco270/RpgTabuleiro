namespace RpgTabuleiro.Dominio;

// D&D: consumíveis (poções, pergaminhos, bombas) e descanso curto e longo.
public partial class MotorCombate
{
    // ------------------------------------------------------------ consumíveis

    /// <summary>Poção, bomba, frasco... no D&D: cura com bônus fixo; dano com teste de resistência (CD do item).</summary>
    private void DndUsarConsumivel(Mesa m, Personagem p, Consumivel c, List<Pos> area, List<Personagem> atingidos, bool emCombate)
    {
        var skin = SkinDe(m, p);
        if (c.Efeito == "Cura")
        {
            // cura também levanta herói caído que esteja na área
            var alvos = atingidos.Where(a => Regras.Aliados(a, p)).ToList();
            foreach (var cel in area) if (CaidoEm(m, cel) is { } caido && Regras.Aliados(caido, p) && !alvos.Contains(caido)) alvos.Add(caido);
            if (alvos.Count == 0) alvos.Add(p);
            var r = dados.Rolar(c.Quantidade, c.Faces, c.BonusFixo, piso: PisoSorte(m, p, c.Faces), rotulo: $"{c.Nome} · {p.Nome}", skin: skin);
            var linhas = new List<string>();
            foreach (var a in alvos)
            {
                int max = Regras.VidaMax(a, m);
                bool caido = a.VidaAtual <= 0;
                int curado = Math.Min(r.Total, max - a.VidaAtual);
                a.VidaAtual += curado;
                Contar(m, a, 0, curado);
                if (caido && a.Vivo) Levantar(a);
                linhas.Add($"💚 {a.Nome}: +{curado} → {a.VidaAtual}/{max} HP" + (caido && a.Vivo ? " (levantou!)" : ""));
            }
            Registrar(m, "cura", $"🧪 {p.Nome} usou [{c.Nome}]!\n╰─ Cura: {r.Formatado()}{(c.BonusFixo > 0 ? $" +{c.BonusFixo}" : "")} → {r.Total}\n" + string.Join("\n", linhas),
                new() { r }, p).Som = "cura";
        }
        else
        {
            var alvos = atingidos.Where(a => a.Id != p.Id).ToList();
            var dano = dados.Rolar(c.Quantidade, c.Faces, c.BonusFixo, piso: PisoSorte(m, p, c.Faces), rotulo: $"{c.Nome} · {p.Nome}", skin: skin);
            var rolagens = new List<Rolagem> { dano };
            var linhas = new List<string>();
            var impactos = new List<(Personagem, Narrador.Impacto)>();
            foreach (var a in alvos)
            {
                int valor = dano.Total;
                string linha;
                if (c.Cd > 0)
                {
                    var (r, todas, _) = RolarD20(m, a, RegrasDnd.Resistencia(a, c.Resistencia, m), $"Resistência · {a.Nome}", 0, 0);
                    rolagens.AddRange(todas);
                    bool passou = r.Total >= c.Cd;
                    if (passou) { valor = c.MetadeSePassar ? dano.Total / 2 : 0; m.Combate?.Resistiram.Add(a.Id); }
                    linha = $"{a.Nome}: resistência d20 [{r.Naturais[0]}] {RegrasDnd.Sinal(r.Bonus)} = {r.Total} contra CD {c.Cd}" +
                            (passou ? (c.MetadeSePassar ? $" → passou, metade: 💥 {valor}" : " → passou, nada") : $" → falhou: 💥 {valor}");
                }
                else linha = $"{a.Nome}: 💥 {valor}";
                linhas.Add(linha);
                if (valor > 0 && emCombate) impactos.Add((a, Ferir(m, a, valor)));
            }
            Registrar(m, "acao", $"🧪 {p.Nome} usou [{c.Nome}]!\n╭─ Dano: {dano.Formatado()}{(c.BonusFixo > 0 ? $" +{c.BonusFixo} = {dano.Total}" : "")}\n" +
                (linhas.Count == 0 ? "╰─ ...não atingiu ninguém." : string.Join("\n", linhas.Select((l, i) => (i == linhas.Count - 1 ? "╰─ " : "├─ ") + l))) +
                (alvos.Count > 0 ? "\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n" + string.Join("\n", alvos.Select(a => LinhaVida(a, m))) : ""),
                rolagens, p).Som = c.Superficie == "fogo" ? "fogo" : "impacto";
            DepoisDoDano(m, impactos);
        }
        if (emCombate && p.NoTabuleiro)
            EfeitosDeArea(m, c.Superficie == "fogo" ? "fogo" : "", c.Condicao, c.Superficie, area,
                c.Efeito == "Dano" ? atingidos.Where(a => a.Id != p.Id && !(m.Combate?.Resistiram.Contains(a.Id) ?? false)).ToList() : atingidos);
    }

    // ------------------------------------------------------------ descanso

    /// <summary>Descanso curto: cada herói gasta dados de vida até ficar quase cheio.</summary>
    public void DescansoCurto(Mesa m)
    {
        if (m.Combate?.Ativo == true) throw new RegraException("Não dá pra descansar no meio do combate.");
        var linhas = new List<string>();
        var rolagens = new List<Rolagem>();
        foreach (var p in m.Personagens.Where(x => !x.Dnd.Morto)) RegrasDnd.RecuperarUsos(p, m, longo: false);
        foreach (var p in m.Personagens.Where(x => !x.Npc && x.InvocadoPor == null && !x.Dnd.Morto && x.Vivo))
        {
            int max = Regras.VidaMax(p, m), ganhou = 0, usados = 0;
            int con = RegrasDnd.Mod(p.Dnd.Con);
            while (p.VidaAtual < max && p.Dnd.DadosVidaUsados < p.Level && max - p.VidaAtual >= p.Dnd.DadoVida / 2)
            {
                var r = dados.Rolar(1, p.Dnd.DadoVida, con, piso: PisoSorte(m, p, p.Dnd.DadoVida), rotulo: $"Dado de vida · {p.Nome}", skin: SkinDe(m, p));
                rolagens.Add(r);
                int cura = Math.Min(Math.Max(1, r.Total), max - p.VidaAtual);
                p.VidaAtual += cura; ganhou += cura; usados++;
                p.Dnd.DadosVidaUsados++;
            }
            if (usados > 0) linhas.Add($"💚 {p.Nome}: {usados} dado{(usados > 1 ? "s" : "")} de vida, +{ganhou} → {p.VidaAtual}/{max} HP");
        }
        Registrar(m, "narracao", "☕ Descanso curto: os usos de descanso curto voltaram para todos (inimigos também). Os heróis podem gastar dados de vida para se curar." + (linhas.Count > 0 ? "\n" + string.Join("\n", linhas) : "\nNinguém precisou (ou tinha) dados de vida."),
            rolagens.Count > 0 ? rolagens : null);
    }

    /// <summary>Descanso longo: vida cheia, espaços de magia de volta, metade dos dados de vida.</summary>
    /// <summary>
    /// Descanso longo: o tempo passa para todo mundo. Heróis, NPCs e inimigos vivos voltam com vida, espaços de magia e
    /// usos cheios; herói caído levanta. Quem morreu (inimigo a 0 de vida, ou herói com 3 falhas) continua morto.
    /// </summary>
    public static void DescansoLongo(Mesa m)
    {
        int inimigos = 0;
        foreach (var p in m.Personagens.Where(x => !x.Dnd.Morto && (x.VidaAtual > 0 || !x.Npc)))
        {
            if (p.Npc) inimigos++;
            p.VidaAtual = Regras.VidaMax(p, m);
            p.Dnd.EspacosUsados = Enumerable.Repeat(0, 9).ToList();
            RegrasDnd.RecuperarUsos(p, m, longo: true);
            p.Dnd.DadosVidaUsados = Math.Max(0, p.Dnd.DadosVidaUsados - Math.Max(1, p.Level / 2));
            Levantar(p);
        }
        Registrar(m, "narracao", "🔥 Descanso longo: o tempo passou para todo mundo. Vida cheia, espaços de magia e usos de volta" +
            (inimigos > 0 ? $" para o grupo e também para os {inimigos} NPCs e inimigos que estão vivos." : " para o grupo."));
    }
}

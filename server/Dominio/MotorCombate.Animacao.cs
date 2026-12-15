namespace RpgTabuleiro.Dominio;

// O "roteiro" de animação de cada ação: a tela usa para fazer o boneco dar o bote,
// trocar de pose, mostrar o efeito do elemento nas casas e o número de dano/cura em cada um.
public partial class MotorCombate
{
    // Elementos que são golpe com arma (pose de golpe); o resto é magia (pose de conjurar).
    private static readonly HashSet<string> ElementosDeGolpe = new() { "", "corte", "impacto", "flecha", "estocada" };

    public void Atacar(Mesa m, int personagemId, Pos alvoPos, bool secundaria = false)
    {
        var antes = Antes(m);
        if (secundaria) DndAtacar(m, personagemId, alvoPos, true);
        else AtacarSemAnimar(m, personagemId, alvoPos);
        if (m.Personagem(personagemId) is { } p) Animar(m, antes, "ataque", p, new() { alvoPos }, "golpe");
    }

    public void UsarSkill(Mesa m, int personagemId, int skillId, Pos alvoPos)
    {
        var antes = Antes(m);
        var p = m.Personagem(personagemId);
        var skill = m.Skill(skillId);
        // a área é calculada antes de usar: depois disso o mapa pode mudar (gelo, explosão)
        List<Pos> casas = new() { alvoPos };
        if (p is { NoTabuleiro: true } && skill != null && skill.Categoria is not (CategoriaSkill.Teleporte or CategoriaSkill.Invocacao))
        {
            var origem = new Pos(p.X!.Value, p.Y!.Value);
            var area = Grade.Area(m.Mapa, skill, origem, alvoPos);
            // a primeira casa é o centro do efeito: a mira (explosão) ou, se a mira não faz parte
            // da área (linha, cone), a casa mais perto de quem usa, para a onda sair dele
            casas = area.Contains(alvoPos)
                ? area.OrderBy(c => c == alvoPos ? 0 : 1).ToList()
                : area.OrderBy(c => Grade.Distancia(origem, c)).ToList();
        }
        var de = p is { NoTabuleiro: true } ? new Pos(p.X!.Value, p.Y!.Value) : (Pos?)null;
        UsarSkillSemAnimar(m, personagemId, skillId, alvoPos);
        if (p == null || skill == null) return;
        string pose = skill.Categoria == CategoriaSkill.Dano && ElementosDeGolpe.Contains(skill.Som) ? "golpe" : "cast";
        // vários projéteis: o efeito aparece em cada alvo que levou um
        if (m.Combate?.Projeteis.Count > 0) casas = m.Combate.Projeteis.Distinct().ToList();
        Animar(m, antes, "skill", p, casas, pose, de, skill.VisualCor, skill.VisualForma);
    }

    public void UsarItem(Mesa m, int personagemId, int itemId, Pos? alvoPos)
    {
        var antes = Antes(m);
        var p = m.Personagem(personagemId);
        var de = p is { NoTabuleiro: true } ? new Pos(p.X!.Value, p.Y!.Value) : (Pos?)null;
        UsarItemSemAnimar(m, personagemId, itemId, alvoPos);
        if (p == null || de == null) return;
        Animar(m, antes, "item", p, new() { alvoPos ?? de }, "golpe", de);
    }

    private static (int ultimoId, Dictionary<int, int> vida) Antes(Mesa m)
    {
        m.Combate?.Erros.Clear();
        m.Combate?.Resistiram.Clear();
        m.Combate?.Projeteis.Clear();
        m.VidaDeNivel.Clear();
        return (m.Log.Count > 0 ? m.Log[^1].Id : 0, m.Personagens.ToDictionary(x => x.Id, x => x.VidaAtual));
    }

    /// <summary>Pendura o roteiro na primeira linha que a ação escreveu na crônica.</summary>
    private static void Animar(Mesa m, (int ultimoId, Dictionary<int, int> vida) antes, string tipo, Personagem autor, List<Pos> casas, string pose, Pos? de = null,
        string? cor = null, string? forma = null)
    {
        var entrada = m.Log.FirstOrDefault(e => e.Id > antes.ultimoId && e.Tipo is "acao" or "cura" or "buff" or "movimento");
        if (entrada == null || entrada.Animacao != null) return;
        var vida = new Dictionary<int, int>();
        foreach (var x in m.Personagens)
            if (antes.vida.TryGetValue(x.Id, out var v) && x.VidaAtual - v - m.VidaDeNivel.GetValueOrDefault(x.Id) is var dv && dv != 0) vida[x.Id] = dv;
        entrada.Animacao = new Animacao
        {
            Tipo = tipo,
            AutorId = autor.Id,
            De = de ?? (autor.NoTabuleiro ? new Pos(autor.X!.Value, autor.Y!.Value) : null),
            Casas = casas,
            Elemento = entrada.Som,
            Cor = cor,
            Forma = forma,
            Projeteis = m.Combate?.Projeteis.ToList() ?? new(),
            Pose = pose,
            Vida = vida,
            Critico = entrada.Rolagens.Any(r => r.Faces == 20 && r.Naturais.FirstOrDefault() == 20 && !r.Rotulo.Contains("descartado") && r.Rotulo.StartsWith("Acerto")),
            Errou = m.Combate?.Erros.Distinct().ToList() ?? new(),
            Resistiu = m.Combate?.Resistiram.Distinct().ToList() ?? new(),
        };
    }
}

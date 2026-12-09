namespace RpgTabuleiro.Dominio;

/// <summary>
/// Geometria do tabuleiro: distância, caminho, linha de visão e áreas.
/// O arquivo web/src/jogo/grade.ts faz exatamente as mesmas contas
/// para a tela mostrar a prévia (se mudar aqui, mude lá também).
/// </summary>
public static class Grade
{
    /// <summary>
    /// Distância em casas com a regra da "diagonal alternada":
    /// a 1ª diagonal custa 1, a 2ª custa 2, a 3ª custa 1...
    /// Fica igual a: maior lado + metade do menor.
    /// </summary>
    public static int Distancia(int x1, int y1, int x2, int y2)
    {
        int dx = Math.Abs(x1 - x2), dy = Math.Abs(y1 - y2);
        return Math.Max(dx, dy) + Math.Min(dx, dy) / 2;
    }

    public static int Distancia(Pos a, Pos b) => Distancia(a.X, a.Y, b.X, b.Y);

    // ---------------------- Corpos maiores que uma casa ----------------------
    // Criatura grande ocupa um quadrado de t×t casas; a posição dela é a casa de cima à esquerda.

    /// <summary>As casas do corpo de tamanho t com a ponta em a.</summary>
    public static IEnumerable<Pos> Corpo(Pos a, int t)
    {
        for (int dx = 0; dx < t; dx++) for (int dy = 0; dy < t; dy++) yield return new Pos(a.X + dx, a.Y + dy);
    }

    /// <summary>Distância entre dois corpos: da casa mais perto de um até a casa mais perto do outro.</summary>
    public static int DistanciaCorpos(Pos a, int ta, Pos b, int tb)
    {
        int dx = Math.Max(0, Math.Max(a.X - (b.X + tb - 1), b.X - (a.X + ta - 1)));
        int dy = Math.Max(0, Math.Max(a.Y - (b.Y + tb - 1), b.Y - (a.Y + ta - 1)));
        return Math.Max(dx, dy) + Math.Min(dx, dy) / 2;
    }

    /// <summary>A casa do corpo mais perto de um ponto (de onde sai o golpe ou a magia).</summary>
    public static Pos MaisPerto(Pos a, int ta, Pos alvo) =>
        new(Math.Clamp(alvo.X, a.X, a.X + ta - 1), Math.Clamp(alvo.Y, a.Y, a.Y + ta - 1));

    /// <summary>
    /// Melhor par de casas entre dois corpos para um ataque: o mais perto que tem linha de visão.
    /// Sem nenhum par com visão, devolve o mais perto e visao = false.
    /// </summary>
    public static (Pos de, Pos ate, int dist, bool visao) MelhorPar(Mapa mapa, Pos a, int ta, Pos b, int tb)
    {
        (Pos, Pos, int, bool)? semVisao = null, comVisao = null;
        foreach (var x in Corpo(a, ta))
            foreach (var y in Corpo(b, tb))
            {
                int d = Distancia(x, y);
                if (semVisao == null || d < semVisao.Value.Item3) semVisao = (x, y, d, false);
                if ((comVisao == null || d < comVisao.Value.Item3) && LinhaDeVisao(mapa, x, y)) comVisao = (x, y, d, true);
            }
        return comVisao ?? semVisao!.Value;
    }

    /// <summary>O corpo de tamanho t cabe com a ponta em a (dentro do mapa e sem obstáculo)?</summary>
    public static bool Cabe(Mapa mapa, Pos a, int t) => Corpo(a, t).All(c => mapa.Dentro(c.X, c.Y) && !mapa.Bloqueado(c.X, c.Y));

    // ---------------------- Caminho ----------------------

    public record Caminho(List<Pos> Passos, int Custo);

    /// <summary>
    /// Menor caminho (Dijkstra). Não atravessa obstáculos nem casas
    /// ocupadas por inimigos; aliados podem ser atravessados, mas não
    /// dá para parar em cima deles. Não corta quina de obstáculo.
    /// </summary>
    public static Caminho? MenorCaminho(Mapa mapa, Pos origem, Pos destino,
        ISet<Pos> bloqueiosInimigos, ISet<Pos> ocupadas, int tam = 1)
    {
        if (!Cabe(mapa, destino, tam)) return null;
        if (Corpo(destino, tam).Any(c => bloqueiosInimigos.Contains(c) || ocupadas.Contains(c)) && destino != origem) return null;
        if (origem == destino) return new Caminho(new List<Pos> { origem }, 0);

        var custos = CustosAPartirDe(mapa, origem, bloqueiosInimigos, out var anterior, tam);
        // melhor paridade que chega no destino
        (int x, int y, int p) melhor = (-1, -1, -1);
        int melhorCusto = int.MaxValue;
        for (int p = 0; p < 2; p++)
            if (custos.TryGetValue((destino.X, destino.Y, p), out var c) && c < melhorCusto)
            { melhorCusto = c; melhor = (destino.X, destino.Y, p); }
        if (melhor.p < 0) return null;

        var passos = new List<Pos>();
        var atual = melhor;
        while (true)
        {
            passos.Add(new Pos(atual.x, atual.y));
            if (!anterior.TryGetValue(atual, out var ant)) break;
            atual = ant;
        }
        passos.Reverse();
        return new Caminho(passos, melhorCusto);
    }

    /// <summary>Custo mínimo para chegar em cada casa (para mostrar onde dá pra andar).</summary>
    public static Dictionary<Pos, int> Alcancaveis(Mapa mapa, Pos origem, ISet<Pos> bloqueiosInimigos, ISet<Pos> ocupadas, int custoMaximo, int tam = 1)
    {
        var custos = CustosAPartirDe(mapa, origem, bloqueiosInimigos, out _, tam);
        var r = new Dictionary<Pos, int>();
        foreach (var ((x, y, _), c) in custos)
        {
            var pos = new Pos(x, y);
            if (c > custoMaximo || (pos != origem && Corpo(pos, tam).Any(ocupadas.Contains))) continue;
            if (!r.TryGetValue(pos, out var atual) || c < atual) r[pos] = c;
        }
        return r;
    }

    private static Dictionary<(int, int, int), int> CustosAPartirDe(Mapa mapa, Pos origem,
        ISet<Pos> bloqueios, out Dictionary<(int x, int y, int p), (int x, int y, int p)> anterior, int tam = 1)
    {
        // corpo grande: a ponta só passa onde o corpo inteiro cabe
        bool Obstaculo(int x, int y) => tam == 1 ? !mapa.Dentro(x, y) || mapa.Bloqueado(x, y) : !Cabe(mapa, new Pos(x, y), tam);
        bool Inimigo(int x, int y) => tam == 1 ? bloqueios.Contains(new Pos(x, y)) : Corpo(new Pos(x, y), tam).Any(bloqueios.Contains);
        // terreno difícil (lama): entrar custa o dobro
        var dificeis = mapa.Superficies.Where(s => Efeitos.Dificil(s.Tipo)).Select(s => new Pos(s.X, s.Y)).ToHashSet();
        bool Dificil(int x, int y) => dificeis.Count > 0 && (tam == 1 ? dificeis.Contains(new Pos(x, y)) : Corpo(new Pos(x, y), tam).Any(dificeis.Contains));
        var dist = new Dictionary<(int, int, int), int>();
        anterior = new();
        var fila = new PriorityQueue<(int x, int y, int p), int>();
        dist[(origem.X, origem.Y, 0)] = 0;
        fila.Enqueue((origem.X, origem.Y, 0), 0);

        while (fila.TryDequeue(out var u, out var du))
        {
            if (dist[u] < du) continue;
            for (int dx = -1; dx <= 1; dx++)
            for (int dy = -1; dy <= 1; dy++)
            {
                if (dx == 0 && dy == 0) continue;
                int nx = u.x + dx, ny = u.y + dy;
                if (Obstaculo(nx, ny)) continue;
                if (Inimigo(nx, ny)) continue;

                bool diagonal = dx != 0 && dy != 0;
                if (diagonal && (tam == 1 ? mapa.Bloqueado(u.x + dx, u.y) || mapa.Bloqueado(u.x, u.y + dy)
                                          : Obstaculo(u.x + dx, u.y) || Obstaculo(u.x, u.y + dy))) continue;

                int passo = diagonal ? (u.p == 0 ? 1 : 2) : 1;
                if (Dificil(nx, ny)) passo *= 2;
                int np = diagonal ? 1 - u.p : u.p;
                var v = (nx, ny, np);
                int dv = du + passo;
                if (!dist.TryGetValue(v, out var atual) || dv < atual)
                {
                    dist[v] = dv;
                    anterior[v] = u;
                    fila.Enqueue(v, dv);
                }
            }
        }
        return dist;
    }

    // ------------------- Linha de visão -------------------

    /// <summary>Casas na reta entre a e b (Bresenham), incluindo as pontas.</summary>
    public static List<Pos> Reta(Pos a, Pos b)
    {
        var r = new List<Pos>();
        int x0 = a.X, y0 = a.Y, x1 = b.X, y1 = b.Y;
        int dx = Math.Abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
        int dy = -Math.Abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
        int err = dx + dy;
        while (true)
        {
            r.Add(new Pos(x0, y0));
            if (x0 == x1 && y0 == y1) break;
            int e2 = 2 * err;
            if (e2 >= dy) { err += dy; x0 += sx; }
            if (e2 <= dx) { err += dx; y0 += sy; }
        }
        return r;
    }

    /// <summary>Objetos altos no meio do caminho bloqueiam a visão (personagens, cercas e buracos não).</summary>
    public static bool LinhaDeVisao(Mapa mapa, Pos a, Pos b)
    {
        var reta = Reta(a, b);
        for (int i = 1; i < reta.Count - 1; i++)
            if (mapa.BloqueiaVisao(reta[i].X, reta[i].Y)) return false;
        return true;
    }

    /// <summary>
    /// Uma das 8 direções (reto ou diagonal) mais perto de onde o jogador mirou.
    /// A linha nunca "entorta": sempre anda o mesmo passo.
    /// </summary>
    public static (int dx, int dy) Direcao8(Pos origem, Pos alvo)
    {
        double ang = Math.Atan2(alvo.Y - origem.Y, alvo.X - origem.X);
        double passo = Math.Round(ang / (Math.PI / 4)) * (Math.PI / 4);
        return ((int)Math.Round(Math.Cos(passo)), (int)Math.Round(Math.Sin(passo)));
    }

    // ------------------------ Áreas ------------------------

    /// <summary>Casas atingidas por uma skill lançada de <paramref name="origem"/> mirando <paramref name="alvo"/>.</summary>
    public static List<Pos> Area(Mapa mapa, Skill s, Pos origem, Pos alvo)
    {
        var r = new List<Pos>();
        switch (s.Formato)
        {
            case FormatoArea.Alvo:
                r.Add(alvo);
                break;

            case FormatoArea.Raio:
                int raio = Math.Max(0, s.TamanhoArea);
                for (int x = alvo.X - raio; x <= alvo.X + raio; x++)
                for (int y = alvo.Y - raio; y <= alvo.Y + raio; y++)
                {
                    var c = new Pos(x, y);
                    if (!mapa.Dentro(x, y) || mapa.Solido(x, y)) continue;
                    if (Distancia(alvo, c) <= raio && LinhaDeVisao(mapa, alvo, c)) r.Add(c);
                }
                break;

            case FormatoArea.Linha:
            {
                if (alvo == origem) break;
                var (dx, dy) = Direcao8(origem, alvo);
                int comprimento = Math.Max(1, s.Alcance);
                for (int i = 1; ; i++)
                {
                    var c = new Pos(origem.X + dx * i, origem.Y + dy * i);
                    if (!mapa.Dentro(c.X, c.Y) || mapa.Solido(c.X, c.Y)) break;
                    if (Distancia(origem, c) > comprimento) break;
                    // na diagonal, não passa espremida entre duas coisas sólidas
                    if (dx != 0 && dy != 0 && mapa.Solido(c.X - dx, c.Y) && mapa.Solido(c.X, c.Y - dy)) break;
                    r.Add(c);
                    if (mapa.BloqueiaVisao(c.X, c.Y)) break; // arbusto: pega quem está nele e para
                }
                break;
            }

            case FormatoArea.Livre:
            {
                if (alvo == origem) break;
                foreach (var o in s.Hitbox)
                {
                    var (dx, dy) = Girar(o.X, o.Y, Direcao4(origem, alvo));
                    var c = new Pos(origem.X + dx, origem.Y + dy);
                    if (c == origem || !mapa.Dentro(c.X, c.Y) || mapa.Solido(c.X, c.Y)) continue;
                    if (!LinhaDeVisao(mapa, origem, c)) continue;
                    if (!r.Contains(c)) r.Add(c);
                }
                break;
            }

            case FormatoArea.Cone:
            {
                int dx = alvo.X - origem.X, dy = alvo.Y - origem.Y;
                if (dx == 0 && dy == 0) break;
                double angulo = Math.Atan2(dy, dx);
                int tam = Math.Max(1, s.TamanhoArea);
                for (int x = origem.X - tam; x <= origem.X + tam; x++)
                for (int y = origem.Y - tam; y <= origem.Y + tam; y++)
                {
                    var c = new Pos(x, y);
                    if (c == origem || !mapa.Dentro(x, y) || mapa.Solido(x, y)) continue;
                    if (Distancia(origem, c) > tam) continue;
                    double a = Math.Atan2(y - origem.Y, x - origem.X);
                    double diff = Math.Abs(Math.IEEERemainder(a - angulo, 2 * Math.PI));
                    if (diff <= Math.PI / 4 + 1e-9 && LinhaDeVisao(mapa, origem, c)) r.Add(c);
                }
                break;
            }
        }
        return r;
    }

    /// <summary>Para onde a mira aponta, em 4 direções: 0 cima, 1 direita, 2 baixo, 3 esquerda.</summary>
    public static int Direcao4(Pos origem, Pos alvo)
    {
        int dx = alvo.X - origem.X, dy = alvo.Y - origem.Y;
        if (Math.Abs(dx) > Math.Abs(dy)) return dx > 0 ? 1 : 3;
        return dy > 0 ? 2 : 0;
    }

    /// <summary>Gira uma casa desenhada "olhando para cima" para a direção dada (passos de 90°).</summary>
    public static (int dx, int dy) Girar(int x, int y, int direcao) => direcao switch
    {
        1 => (-y, x),
        2 => (-x, -y),
        3 => (y, -x),
        _ => (x, y),
    };

    /// <summary>A casa escolhida é um alvo válido para essa skill?</summary>
    public static string? ValidarMira(Mapa mapa, Skill s, Pos origem, Pos alvo)
    {
        if (!mapa.Dentro(alvo.X, alvo.Y)) return "Fora do tabuleiro.";
        if (s.Formato is FormatoArea.Linha or FormatoArea.Cone or FormatoArea.Livre)
            return origem == alvo ? "Escolha uma direção." : null;

        int d = Distancia(origem, alvo);
        if (d > s.Alcance) return $"Fora de alcance ({d}/{s.Alcance} casas).";
        if (!LinhaDeVisao(mapa, origem, alvo)) return "Algo bloqueia a visão.";
        return null;
    }
}

using Microsoft.EntityFrameworkCore;

namespace RpgTabuleiro.Infra;

/// <summary>
/// O banco (PostgreSQL): contas e mesas. A mesa inteira fica num documento jsonb, do jeito que o motor
/// já trabalha; as colunas ao lado (dono, nome, datas) são para listar e apagar sem abrir o documento.
/// Imagens enviadas continuam em arquivo no disco (data/uploads/{mesa}).
/// </summary>
public class Banco(DbContextOptions<Banco> opcoes) : DbContext(opcoes)
{
    public DbSet<Conta> Contas => Set<Conta>();
    public DbSet<MesaRegistro> Mesas => Set<MesaRegistro>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<Conta>(e =>
        {
            e.ToTable("contas");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            // convidado (jogador que entrou só com o nome) não tem e-mail: null não conflita no índice único
            e.Property(x => x.Email).HasColumnName("email").HasMaxLength(Infra.Contas.EmailMax);
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.Nome).HasColumnName("nome").HasMaxLength(Infra.Contas.NomeMax).IsRequired();
            e.Property(x => x.SenhaHash).HasColumnName("senha_hash").IsRequired();
            e.Property(x => x.Admin).HasColumnName("admin");
            e.Property(x => x.CriadaEm).HasColumnName("criada_em");
            e.Property(x => x.FalhasSeguidas).HasColumnName("falhas_seguidas");
            e.Property(x => x.BloqueadaAte).HasColumnName("bloqueada_ate");
            e.Property(x => x.Carimbo).HasColumnName("carimbo").HasMaxLength(32).IsRequired();
            e.Property(x => x.CotaMb).HasColumnName("cota_mb").HasDefaultValue(Espaco.CotaPadraoMb);
            e.Property(x => x.Aprovada).HasColumnName("aprovada");
            e.Property(x => x.Suspensa).HasColumnName("suspensa");
            e.Property(x => x.UltimoAcesso).HasColumnName("ultimo_acesso");
            e.Ignore(x => x.Convidado);
        });
        b.Entity<MesaRegistro>(e =>
        {
            e.ToTable("mesas");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").HasMaxLength(16);
            e.Property(x => x.DonoId).HasColumnName("dono_id");
            e.HasOne<Conta>().WithMany().HasForeignKey(x => x.DonoId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.DonoId);
            e.Property(x => x.Nome).HasColumnName("nome").HasMaxLength(120).IsRequired();
            e.Property(x => x.Documento).HasColumnName("documento").HasColumnType("jsonb").IsRequired();
            e.Property(x => x.CriadaEm).HasColumnName("criada_em");
            e.Property(x => x.AtualizadaEm).HasColumnName("atualizada_em");
        });
    }
}

public class Conta
{
    public Guid Id { get; set; } = Guid.NewGuid();
    /// <summary>Sempre minúsculo e sem espaços nas pontas (Contas.NormalizarEmail). Null: convidado.</summary>
    public string? Email { get; set; }
    /// <summary>Jogador que entrou só com o nome, pelo convite: não cria mesa e só entra pelo cookie deste navegador.</summary>
    public bool Convidado => Email == null;
    public string Nome { get; set; } = "";
    public string SenhaHash { get; set; } = "";
    public bool Admin { get; set; }
    public DateTimeOffset CriadaEm { get; set; } = DateTimeOffset.UtcNow;
    /// <summary>Senhas erradas seguidas; zera ao acertar.</summary>
    public int FalhasSeguidas { get; set; }
    public DateTimeOffset? BloqueadaAte { get; set; }
    /// <summary>Muda quando a senha muda: as sessões abertas com o carimbo antigo caem.</summary>
    public string Carimbo { get; set; } = Guid.NewGuid().ToString("N");
    /// <summary>Espaço do plano, em MB (Espaco.PlanosMb). Quem muda é o administrador.</summary>
    public int CotaMb { get; set; } = Espaco.CotaPadraoMb;
    /// <summary>
    /// Conta nova espera o administrador aprovar para criar mesas (enquanto o jogo é experimental).
    /// Sem aprovação entra, joga nas mesas em que foi convidada e mexe na própria conta.
    /// </summary>
    public bool Aprovada { get; set; }
    /// <summary>Suspensa pelo administrador: não entra e as sessões abertas caem. Nada é apagado.</summary>
    public bool Suspensa { get; set; }
    /// <summary>Última vez que usou o jogo (atualiza no máximo a cada poucos minutos). Null: nunca desde que começou a contar.</summary>
    public DateTimeOffset? UltimoAcesso { get; set; }
}

public class MesaRegistro
{
    public string Id { get; set; } = "";
    public Guid DonoId { get; set; }
    public string Nome { get; set; } = "";
    public string Documento { get; set; } = "{}";
    public DateTimeOffset CriadaEm { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset AtualizadaEm { get; set; } = DateTimeOffset.UtcNow;
}

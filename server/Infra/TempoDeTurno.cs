using RpgTabuleiro.Dominio;

namespace RpgTabuleiro.Infra;

/// <summary>
/// Confere a cada 2 segundos se alguém estourou o tempo de turno
/// (quando o mestre liga o limite) e passa a vez sozinho.
/// </summary>
public class TempoDeTurno(MesaStore store, MotorCombate motor, ILogger<TempoDeTurno> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken parar)
    {
        while (!parar.IsCancellationRequested)
        {
            try
            {
                foreach (var id in store.Ids.ToList())
                {
                    var m = store.Obter(id);
                    var c = m?.Combate;
                    if (m == null || c?.Ativo != true || m.TempoTurno <= 0) continue;
                    if ((DateTime.UtcNow - c.TurnoComecouEm).TotalSeconds < m.TempoTurno + 1) continue;
                    await store.Mutar(id, mm => motor.PassarPorTempo(mm));
                }
            }
            catch (Exception ex) { log.LogWarning(ex, "Falha ao conferir o tempo de turno"); }
            await Task.Delay(2000, parar);
        }
    }
}

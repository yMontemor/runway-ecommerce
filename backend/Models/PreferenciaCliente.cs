namespace RunWay.Api.Models;

public class PreferenciaCliente
{
    public int Id { get; set; }

    public int ClienteId { get; set; }

    public int? NumeracaoHabitual { get; set; }

    public string? ObjetivoPrincipal { get; set; }

    public string? TerrenoPreferido { get; set; }

    public string MarcasPreferidasJson { get; set; } = "[]";

    public decimal? OrcamentoMaximo { get; set; }

    public DateTimeOffset DataAtualizacao { get; set; } = DateTimeOffset.UtcNow;

    public Cliente Cliente { get; set; } = null!;
}

namespace RunWay.Api.Models;

public class Produto
{
    public int Id { get; set; }

    public string Codigo { get; set; } = string.Empty;

    public string Nome { get; set; } = string.Empty;

    public string Marca { get; set; } = string.Empty;

    public string Categoria { get; set; } = string.Empty;

    public decimal Preco { get; set; }

    public string Descricao { get; set; } = string.Empty;

    public string ImagemUrl { get; set; } = string.Empty;

    public bool Ativo { get; set; } = true;

    public int? PesoGramas { get; set; }

    public decimal? DropMm { get; set; }

    public string? Cor { get; set; }

    public string TecnologiasJson { get; set; } = "[]";

    public string CategoriasSecundariasJson { get; set; } = "[]";

    public ICollection<ProdutoVariacao> Variacoes { get; set; } = new List<ProdutoVariacao>();
}

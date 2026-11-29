namespace RunWay.Api.DTOs.Produtos;

public class ProdutoResponseDto
{
    public int Id { get; set; }
    public string Codigo { get; set; } = string.Empty;
    public string Nome { get; set; } = string.Empty;
    public string Marca { get; set; } = string.Empty;
    public string Categoria { get; set; } = string.Empty;
    public decimal Preco { get; set; }
    public string Descricao { get; set; } = string.Empty;
    public string ImagemUrl { get; set; } = string.Empty;
    public bool Ativo { get; set; }
    public int? PesoGramas { get; set; }
    public decimal? DropMm { get; set; }
    public string? Cor { get; set; }
    public List<string> Tecnologias { get; set; } = new();
    public List<string> CategoriasSecundarias { get; set; } = new();
    public List<ProdutoVariacaoResponseDto> Variacoes { get; set; } = new();
}

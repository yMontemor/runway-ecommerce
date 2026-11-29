namespace RunWay.Api.DTOs.Chatbot;

public class PreferenciaClienteDto
{
    public int? NumeracaoHabitual { get; set; }
    public string? ObjetivoPrincipal { get; set; }
    public string? TerrenoPreferido { get; set; }
    public List<string> MarcasPreferidas { get; set; } = new();
    public decimal? OrcamentoMaximo { get; set; }
    public DateTimeOffset DataAtualizacao { get; set; }
}

public class AtualizarPreferenciaRequestDto
{
    public int? NumeracaoHabitual { get; set; }
    public string? ObjetivoPrincipal { get; set; }
    public string? TerrenoPreferido { get; set; }
    public List<string>? MarcasPreferidas { get; set; }
    public decimal? OrcamentoMaximo { get; set; }
}

public class ItemHistoricoCompraChatbotDto
{
    public string CodigoPedido { get; set; } = string.Empty;
    public DateTimeOffset DataPedido { get; set; }
    public string StatusPedido { get; set; } = string.Empty;
    public string CodigoProduto { get; set; } = string.Empty;
    public string NomeProduto { get; set; } = string.Empty;
    public string Marca { get; set; } = string.Empty;
    public string Categoria { get; set; } = string.Empty;
    public int Tamanho { get; set; }
    public int Quantidade { get; set; }
    public decimal PrecoUnitario { get; set; }
}

public class TrocaResumoChatbotDto
{
    public string CodigoTroca { get; set; } = string.Empty;
    public string CodigoPedido { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public string Motivo { get; set; } = string.Empty;
    public DateTimeOffset DataSolicitacao { get; set; }
}

public class ContextoClienteChatbotDto
{
    public string CodigoCliente { get; set; } = string.Empty;
    public string PrimeiroNome { get; set; } = string.Empty;
    public string Genero { get; set; } = string.Empty;
    public PreferenciaClienteDto? Preferencias { get; set; }
    public List<ItemHistoricoCompraChatbotDto> HistoricoCompras { get; set; } = new();
    public List<TrocaResumoChatbotDto> TrocasRecentes { get; set; } = new();
}

public class CriarConversaRequestDto
{
    public string CodigoCliente { get; set; } = string.Empty;
    public string? CodigoConversa { get; set; }
}

public class AvaliacaoChatbotResponseDto
{
    public int Id { get; set; }
    public int MensagemId { get; set; }
    public string CodigoCliente { get; set; } = string.Empty;
    public bool Util { get; set; }
    public string? Comentario { get; set; }
    public DateTimeOffset DataAvaliacao { get; set; }
}

public class MensagemChatbotDto
{
    public int Id { get; set; }
    public string Remetente { get; set; } = string.Empty;
    public string Conteudo { get; set; } = string.Empty;
    public string? VersaoModelo { get; set; }
    public List<string> ProdutosRecomendados { get; set; } = new();
    public DateTimeOffset DataEnvio { get; set; }
    public AvaliacaoChatbotResponseDto? Avaliacao { get; set; }
}

public class ConversaChatbotResponseDto
{
    public int Id { get; set; }
    public string Codigo { get; set; } = string.Empty;
    public string CodigoCliente { get; set; } = string.Empty;
    public DateTimeOffset DataInicio { get; set; }
    public DateTimeOffset DataUltimaInteracao { get; set; }
    public List<MensagemChatbotDto> Mensagens { get; set; } = new();
}

public class RegistrarTurnoRequestDto
{
    public string CodigoCliente { get; set; } = string.Empty;
    public string? CodigoConversa { get; set; }
    public string PerguntaUsuario { get; set; } = string.Empty;
    public string RespostaAssistente { get; set; } = string.Empty;
    public string? VersaoModelo { get; set; }
    public List<string>? ProdutosRecomendados { get; set; }
}

public class TurnoChatbotResponseDto
{
    public string CodigoConversa { get; set; } = string.Empty;
    public int MensagemUsuarioId { get; set; }
    public int MensagemAssistenteId { get; set; }
    public DateTimeOffset DataEnvio { get; set; }
}

public class AvaliarMensagemRequestDto
{
    public string CodigoCliente { get; set; } = string.Empty;
    public bool Util { get; set; }
    public string? Comentario { get; set; }
}

public class ResponderChatbotRequestDto
{
    public string CodigoCliente { get; set; } = string.Empty;
    public string? CodigoConversa { get; set; }
    public string Pergunta { get; set; } = string.Empty;
}

public class ResponderChatbotResponseDto
{
    public string CodigoConversa { get; set; } = string.Empty;
    public int MensagemUsuarioId { get; set; }
    public int MensagemAssistenteId { get; set; }
    public string Resposta { get; set; } = string.Empty;
    public string VersaoModelo { get; set; } = string.Empty;
    public long DuracaoMs { get; set; }
    public List<string> ProdutosRecomendados { get; set; } = new();
    public DateTimeOffset DataEnvio { get; set; }
}

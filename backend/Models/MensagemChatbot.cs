namespace RunWay.Api.Models;

public class MensagemChatbot
{
    public const string RemetenteUser = "USER";
    public const string RemetenteAssistant = "ASSISTANT";

    public int Id { get; set; }

    public int ConversaId { get; set; }

    public string Remetente { get; set; } = RemetenteUser;

    public string Conteudo { get; set; } = string.Empty;

    public string? VersaoModelo { get; set; }

    public string ProdutosRecomendadosJson { get; set; } = "[]";

    public DateTimeOffset DataEnvio { get; set; } = DateTimeOffset.UtcNow;

    public ConversaChatbot Conversa { get; set; } = null!;

    public AvaliacaoChatbot? Avaliacao { get; set; }
}

namespace RunWay.Api.Models;

public class ConversaChatbot
{
    public int Id { get; set; }

    public string Codigo { get; set; } = string.Empty;

    public int ClienteId { get; set; }

    public DateTimeOffset DataInicio { get; set; } = DateTimeOffset.UtcNow;

    public DateTimeOffset DataUltimaInteracao { get; set; } = DateTimeOffset.UtcNow;

    public Cliente Cliente { get; set; } = null!;

    public ICollection<MensagemChatbot> Mensagens { get; set; } = new List<MensagemChatbot>();
}

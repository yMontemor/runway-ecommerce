namespace RunWay.Api.Models;

public class AvaliacaoChatbot
{
    public int Id { get; set; }

    public int MensagemId { get; set; }

    public int ClienteId { get; set; }

    public bool Util { get; set; }

    public string? Comentario { get; set; }

    public DateTimeOffset DataAvaliacao { get; set; } = DateTimeOffset.UtcNow;

    public MensagemChatbot Mensagem { get; set; } = null!;

    public Cliente Cliente { get; set; } = null!;
}

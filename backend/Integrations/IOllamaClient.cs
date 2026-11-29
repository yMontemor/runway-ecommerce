namespace RunWay.Api.Integrations;

public record OllamaChatMessage(string Role, string Content);

public record OllamaChatResult(bool Sucesso, string Conteudo, string? Erro = null, long DuracaoMs = 0);

public interface IOllamaClient
{
    Task<bool> VerificarDisponibilidadeAsync(CancellationToken cancellationToken = default);
    Task<OllamaChatResult> ChatAsync(
        IReadOnlyList<OllamaChatMessage> messages,
        object? jsonSchema = null,
        CancellationToken cancellationToken = default);
}

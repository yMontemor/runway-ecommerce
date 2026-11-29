using RunWay.Api.DTOs.Chatbot;

namespace RunWay.Api.Services;

public interface IChatbotService
{
    Task<ContextoClienteChatbotDto> ObterContextoClienteAsync(string codigoCliente, CancellationToken cancellationToken = default);
    Task<PreferenciaClienteDto> AtualizarPreferenciaAsync(string codigoCliente, AtualizarPreferenciaRequestDto request, CancellationToken cancellationToken = default);
    Task<ConversaChatbotResponseDto> CriarOuObterConversaAsync(CriarConversaRequestDto request, CancellationToken cancellationToken = default);
    Task<ConversaChatbotResponseDto?> ObterConversaAtivaAsync(string codigoCliente, CancellationToken cancellationToken = default);
    Task<ConversaChatbotResponseDto> ObterConversaAsync(string codigoConversa, string codigoCliente, CancellationToken cancellationToken = default);
    Task<TurnoChatbotResponseDto> RegistrarTurnoAsync(RegistrarTurnoRequestDto request, CancellationToken cancellationToken = default);
    Task<ResponderChatbotResponseDto> ResponderComIaAsync(ResponderChatbotRequestDto request, CancellationToken cancellationToken = default);
    Task<AvaliacaoChatbotResponseDto> AvaliarMensagemAsync(int mensagemId, AvaliarMensagemRequestDto request, CancellationToken cancellationToken = default);
}

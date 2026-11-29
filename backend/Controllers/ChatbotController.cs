using Microsoft.AspNetCore.Mvc;
using RunWay.Api.DTOs.Chatbot;
using RunWay.Api.Exceptions;
using RunWay.Api.Services;

namespace RunWay.Api.Controllers;

[ApiController]
[Route("api/chatbot")]
public class ChatbotController : ControllerBase
{
    private readonly IChatbotService _chatbotService;

    public ChatbotController(IChatbotService chatbotService)
    {
        _chatbotService = chatbotService;
    }

    [HttpGet("contexto/{codigoCliente}")]
    [ProducesResponseType(typeof(ContextoClienteChatbotDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObterContexto([FromRoute] string codigoCliente, CancellationToken cancellationToken)
    {
        try
        {
            var contexto = await _chatbotService.ObterContextoClienteAsync(codigoCliente, cancellationToken);
            return Ok(contexto);
        }
        catch (NotFoundException ex)
        {
            return NotFound(new { erro = ex.Message });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { erro = ex.Message });
        }
    }

    [HttpPut("preferencias/{codigoCliente}")]
    [ProducesResponseType(typeof(PreferenciaClienteDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> AtualizarPreferencias(
        [FromRoute] string codigoCliente,
        [FromBody] AtualizarPreferenciaRequestDto request,
        CancellationToken cancellationToken)
    {
        try
        {
            var pref = await _chatbotService.AtualizarPreferenciaAsync(codigoCliente, request, cancellationToken);
            return Ok(pref);
        }
        catch (NotFoundException ex)
        {
            return NotFound(new { erro = ex.Message });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { erro = ex.Message });
        }
    }

    [HttpPost("conversas")]
    [ProducesResponseType(typeof(ConversaChatbotResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> CriarOuObterConversa(
        [FromBody] CriarConversaRequestDto request,
        CancellationToken cancellationToken)
    {
        try
        {
            var conversa = await _chatbotService.CriarOuObterConversaAsync(request, cancellationToken);
            return Ok(conversa);
        }
        catch (NotFoundException ex)
        {
            return NotFound(new { erro = ex.Message });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { erro = ex.Message });
        }
    }

    [HttpGet("clientes/{codigoCliente}/conversa-ativa")]
    [ProducesResponseType(typeof(ConversaChatbotResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObterConversaAtiva(
        [FromRoute] string codigoCliente,
        CancellationToken cancellationToken)
    {
        try
        {
            var conversa = await _chatbotService.ObterConversaAtivaAsync(codigoCliente, cancellationToken);
            if (conversa == null)
            {
                return NoContent();
            }

            return Ok(conversa);
        }
        catch (NotFoundException ex)
        {
            return NotFound(new { erro = ex.Message });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { erro = ex.Message });
        }
    }

    [HttpGet("conversas/{codigoConversa}")]
    [ProducesResponseType(typeof(ConversaChatbotResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ObterConversa(
        [FromRoute] string codigoConversa,
        [FromQuery] string codigoCliente,
        CancellationToken cancellationToken)
    {
        try
        {
            var conversa = await _chatbotService.ObterConversaAsync(codigoConversa, codigoCliente, cancellationToken);
            return Ok(conversa);
        }
        catch (NotFoundException ex)
        {
            return NotFound(new { erro = ex.Message });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { erro = ex.Message });
        }
    }

    [HttpPost("mensagens")]
    [ProducesResponseType(typeof(TurnoChatbotResponseDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RegistrarTurno(
        [FromBody] RegistrarTurnoRequestDto request,
        CancellationToken cancellationToken)
    {
        try
        {
            var turno = await _chatbotService.RegistrarTurnoAsync(request, cancellationToken);
            return Created($"/api/chatbot/conversas/{turno.CodigoConversa}", turno);
        }
        catch (NotFoundException ex)
        {
            return NotFound(new { erro = ex.Message });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { erro = ex.Message });
        }
    }

    [HttpPost("responder")]
    [ProducesResponseType(typeof(ResponderChatbotResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<IActionResult> ResponderComIa(
        [FromBody] ResponderChatbotRequestDto request,
        CancellationToken cancellationToken)
    {
        try
        {
            var resp = await _chatbotService.ResponderComIaAsync(request, cancellationToken);
            return Ok(resp);
        }
        catch (NotFoundException ex)
        {
            return NotFound(new { erro = ex.Message });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { erro = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { erro = ex.Message });
        }
    }

    [HttpPut("mensagens/{mensagemId:int}/avaliacao")]
    [ProducesResponseType(typeof(AvaliacaoChatbotResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> AvaliarMensagem(
        [FromRoute] int mensagemId,
        [FromBody] AvaliarMensagemRequestDto request,
        CancellationToken cancellationToken)
    {
        try
        {
            var avaliacao = await _chatbotService.AvaliarMensagemAsync(mensagemId, request, cancellationToken);
            return Ok(avaliacao);
        }
        catch (NotFoundException ex)
        {
            return NotFound(new { erro = ex.Message });
        }
        catch (ValidationException ex)
        {
            return BadRequest(new { erro = ex.Message });
        }
    }
}

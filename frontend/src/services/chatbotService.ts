const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5035';
export const CHATBOT_RESPONDER_TIMEOUT_MS = 130_000; // Superior aos 120s configurados no backend para o Ollama

export interface PreferenciaClienteDto {
  numeracaoHabitual?: number | null;
  objetivoPrincipal?: string | null;
  terrenoPreferido?: string | null;
  marcasPreferidas: string[];
  orcamentoMaximo?: number | null;
  dataAtualizacao: string;
}

export interface ItemHistoricoCompraChatbotDto {
  codigoPedido: string;
  dataPedido: string;
  statusPedido: string;
  codigoProduto: string;
  nomeProduto: string;
  marca: string;
  categoria: string;
  tamanho: number;
  quantidade: number;
  precoUnitario: number;
}

export interface TrocaResumoChatbotDto {
  codigoTroca: string;
  codigoPedido: string;
  status: string;
  motivo: string;
  dataSolicitacao: string;
}

export interface ContextoClienteChatbotDto {
  codigoCliente: string;
  primeiroNome: string;
  genero: string;
  preferencias?: PreferenciaClienteDto | null;
  historicoCompras: ItemHistoricoCompraChatbotDto[];
  trocasRecentes: TrocaResumoChatbotDto[];
}

export interface AvaliacaoChatbotResponseDto {
  id: number;
  mensagemId: number;
  codigoCliente: string;
  util: boolean;
  comentario?: string | null;
  dataAvaliacao: string;
}

export interface MensagemChatbotDto {
  id: number;
  remetente: 'USER' | 'ASSISTANT' | string;
  conteudo: string;
  versaoModelo?: string | null;
  produtosRecomendados: string[];
  dataEnvio: string;
  avaliacao?: AvaliacaoChatbotResponseDto | null;
}

export interface ConversaChatbotResponseDto {
  id: number;
  codigo: string;
  codigoCliente: string;
  dataInicio: string;
  dataUltimaInteracao: string;
  mensagens: MensagemChatbotDto[];
}

export interface RegistrarTurnoRequestDto {
  codigoCliente: string;
  codigoConversa?: string;
  perguntaUsuario: string;
  respostaAssistente: string;
  versaoModelo?: string;
  produtosRecomendados?: string[];
}

export interface TurnoChatbotResponseDto {
  codigoConversa: string;
  mensagemUsuarioId: number;
  mensagemAssistenteId: number;
  dataEnvio: string;
}

export interface AvaliarMensagemRequestDto {
  codigoCliente: string;
  util: boolean;
  comentario?: string;
}

export interface ResponderChatbotRequestDto {
  codigoCliente: string;
  codigoConversa?: string;
  pergunta: string;
}

export interface ResponderChatbotResponseDto {
  codigoConversa: string;
  mensagemUsuarioId: number;
  mensagemAssistenteId: number;
  resposta: string;
  versaoModelo: string;
  duracaoMs: number;
  produtosRecomendados: string[];
  dataEnvio: string;
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const body = await response.json();
    if (body?.erro) return body.erro;
    if (body?.mensagem) return body.mensagem;
  } catch {
    // ignore parse failure
  }
  return `${fallback} (HTTP ${response.status})`;
}

export const chatbotService = {
  async obterContexto(codigoCliente: string): Promise<ContextoClienteChatbotDto> {
    const response = await fetch(`${API_BASE_URL}/api/chatbot/contexto/${encodeURIComponent(codigoCliente)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' }
    });

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'Erro ao carregar contexto do cliente'));
    }

    return await response.json();
  },

  async obterConversaAtiva(codigoCliente: string): Promise<ConversaChatbotResponseDto | null> {
    const response = await fetch(
      `${API_BASE_URL}/api/chatbot/clientes/${encodeURIComponent(codigoCliente)}/conversa-ativa`,
      {
        method: 'GET',
        headers: { Accept: 'application/json' }
      }
    );

    if (response.status === 204) {
      return null;
    }

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'Erro ao carregar histórico do chatbot'));
    }

    return await response.json();
  },

  async criarOuObterConversa(codigoCliente: string, codigoConversa?: string): Promise<ConversaChatbotResponseDto> {
    const response = await fetch(`${API_BASE_URL}/api/chatbot/conversas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify({ codigoCliente, codigoConversa })
    });

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'Erro ao iniciar conversa'));
    }

    return await response.json();
  },

  async registrarTurno(payload: RegistrarTurnoRequestDto): Promise<TurnoChatbotResponseDto> {
    const response = await fetch(`${API_BASE_URL}/api/chatbot/mensagens`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'Erro ao salvar mensagem no servidor'));
    }

    return await response.json();
  },

  async responder(
    payload: ResponderChatbotRequestDto,
    externalSignal?: AbortSignal
  ): Promise<ResponderChatbotResponseDto> {
    const controller = new AbortController();
    let timedOut = false;

    const timeoutId = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, CHATBOT_RESPONDER_TIMEOUT_MS);

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        window.clearTimeout(timeoutId);
        throw new DOMException('Requisição cancelada.', 'AbortError');
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/chatbot/responder`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(await parseErrorMessage(response, 'Serviço de IA generativa indisponível'));
      }

      return await response.json();
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (timedOut) {
          throw new Error('A IA excedeu o tempo limite de resposta (130s). Tente novamente.');
        }
        throw err;
      }
      throw err;
    } finally {
      window.clearTimeout(timeoutId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  },

  async avaliarMensagem(mensagemId: number, payload: AvaliarMensagemRequestDto): Promise<AvaliacaoChatbotResponseDto> {
    const response = await fetch(`${API_BASE_URL}/api/chatbot/mensagens/${mensagemId}/avaliacao`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(await parseErrorMessage(response, 'Erro ao registrar avaliação'));
    }

    return await response.json();
  }
};

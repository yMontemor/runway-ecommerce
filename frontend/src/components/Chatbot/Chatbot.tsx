import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useApp } from '../../store/AppContext';
import { products as fallbackProducts } from '../../data/products';
import type { Product } from '../../types';
import { chatbotService, type MensagemChatbotDto } from '../../services/chatbotService';
import './Chatbot.css';

interface Message {
  id: string;
  backendId?: number;
  sender: 'bot' | 'user';
  text: string;
  recommendations?: Product[];
  avaliacaoUtil?: boolean | null;
  feedbackStatus?: string | null;
}

const DEFAULT_SUGGESTIONS = [
  'Quero um tênis para treino diário',
  'Quero correr longas distâncias',
  'Quero um tênis para velocidade',
  'Quero opções até R$ 800',
  'Me ajude a escolher'
];

function createWelcomeMessage(firstName?: string): Message {
  const greeting = firstName ? `Olá, ${firstName}!` : 'Olá!';
  return {
    id: 'welcome',
    sender: 'bot',
    text: `${greeting} 👋 Sou o assistente da RunWay. Posso te ajudar a encontrar um tênis do nosso catálogo de acordo com seu tipo de treino, distância, numeração e orçamento. O que você está procurando?`
  };
}

export default function Chatbot() {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    isChatbotOpen: isOpen,
    setIsChatbotOpen: setIsOpen,
    toggleChatbot,
    activeCustomer,
    products: catalogProducts
  } = useApp();

  const showFloatingTrigger = location.pathname === '/' || location.pathname === '/catalogo';
  const [codigoConversa, setCodigoConversa] = useState<string | undefined>(undefined);
  const [suggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);
  const [messages, setMessages] = useState<Message[]>([createWelcomeMessage()]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [evaluatingMsgId, setEvaluatingMsgId] = useState<number | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const activeCustomerIdRef = useRef<string>(activeCustomer?.id || '');
  const catalogProductsRef = useRef<Product[]>(catalogProducts);
  const responderAbortRef = useRef<AbortController | null>(null);
  const activeRequestIdRef = useRef<number>(0);

  useEffect(() => {
    activeCustomerIdRef.current = activeCustomer?.id || '';
  }, [activeCustomer?.id]);

  useEffect(() => {
    catalogProductsRef.current = catalogProducts;
  }, [catalogProducts]);

  useEffect(() => {
    return () => {
      responderAbortRef.current?.abort();
    };
  }, []);

  const resolveRecommendations = useCallback((codigos: string[]): Product[] => {
    if (!codigos || codigos.length === 0) return [];
    const source = catalogProductsRef.current.length > 0 ? catalogProductsRef.current : fallbackProducts;
    return codigos
      .map(cod => source.find(p => p.id === cod))
      .filter((p): p is Product => Boolean(p));
  }, []);

  const mapBackendMessages = useCallback(
    (items: MensagemChatbotDto[]): Message[] => {
      return items.map(m => ({
        id: `srv_${m.id}`,
        backendId: m.id,
        sender: m.remetente === 'USER' ? 'user' : 'bot',
        text: m.conteudo,
        recommendations:
          m.remetente === 'ASSISTANT' ? resolveRecommendations(m.produtosRecomendados) : undefined,
        avaliacaoUtil: m.avaliacao ? m.avaliacao.util : null,
        feedbackStatus: null
      }));
    },
    [resolveRecommendations]
  );

  const loadCustomerConversation = useCallback(
    async (codigoCliente: string, nomeCliente?: string) => {
      const firstName = nomeCliente?.split(' ')[0];
      setCodigoConversa(undefined);
      setApiError(null);

      if (!codigoCliente) {
        setMessages([createWelcomeMessage()]);
        return;
      }

      setIsLoadingHistory(true);
      try {
        const conversa = await chatbotService.obterConversaAtiva(codigoCliente);
        if (activeCustomerIdRef.current !== codigoCliente) {
          return;
        }

        if (conversa && conversa.mensagens.length > 0) {
          setCodigoConversa(conversa.codigo);
          setMessages(mapBackendMessages(conversa.mensagens));
        } else {
          setCodigoConversa(conversa?.codigo);
          setMessages([createWelcomeMessage(firstName)]);
        }
      } catch (err) {
        if (activeCustomerIdRef.current !== codigoCliente) {
          return;
        }
        setMessages([createWelcomeMessage(firstName)]);
        setApiError(err instanceof Error ? err.message : 'Não foi possível carregar o histórico.');
      } finally {
        if (activeCustomerIdRef.current === codigoCliente) {
          setIsLoadingHistory(false);
        }
      }
    },
    [mapBackendMessages]
  );

  // Recarregar conversa sempre que o cliente ativo mudar ou o chatbot for aberto
  useEffect(() => {
    const clienteId = activeCustomer?.id || '';
    responderAbortRef.current?.abort();
    responderAbortRef.current = null;
    setIsTyping(false);

    if (!isOpen) {
      // Limpa estado local imediatamente ao trocar de cliente mesmo com painel fechado
      setCodigoConversa(undefined);
      setMessages([createWelcomeMessage(activeCustomer?.name?.split(' ')[0])]);
      setApiError(null);
      return;
    }

    loadCustomerConversation(clienteId, activeCustomer?.name);
  }, [activeCustomer?.id, activeCustomer?.name, isOpen, loadCustomerConversation]);

  // Escutar eventos do Header e de outros pontos para alternar (toggle) ou abrir o Chatbot
  useEffect(() => {
    const handleToggleChat = () => toggleChatbot();
    const handleOpenChat = () => setIsOpen(true);

    window.addEventListener('toggle-chatbot', handleToggleChat);
    window.addEventListener('open-chatbot', handleOpenChat);

    return () => {
      window.removeEventListener('toggle-chatbot', handleToggleChat);
      window.removeEventListener('open-chatbot', handleOpenChat);
    };
  }, [toggleChatbot, setIsOpen]);

  // Rolar para o final do chat ao receber mensagens
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen, isTyping]);

  const processUserMessage = async (userText: string) => {
    const clienteId = activeCustomer?.id || '';
    if (!clienteId) {
      setApiError('Selecione um cliente ativo para conversar com a IA da RunWay.');
      return;
    }

    responderAbortRef.current?.abort();
    const controller = new AbortController();
    responderAbortRef.current = controller;
    const requestId = ++activeRequestIdRef.current;

    const userMsgId = `msg_${Date.now()}`;
    const userMsg: Message = { id: userMsgId, sender: 'user', text: userText };

    setMessages(prev => [...prev, userMsg]);
    setApiError(null);
    setIsTyping(true);

    try {
      const resp = await chatbotService.responder(
        {
          codigoCliente: clienteId,
          codigoConversa: codigoConversa,
          pergunta: userText
        },
        controller.signal
      );

      if (activeRequestIdRef.current !== requestId || activeCustomerIdRef.current !== clienteId) {
        return;
      }

      setCodigoConversa(resp.codigoConversa);

      const botMsg: Message = {
        id: `srv_${resp.mensagemAssistenteId}`,
        backendId: resp.mensagemAssistenteId,
        sender: 'bot',
        text: resp.resposta,
        recommendations: resolveRecommendations(resp.produtosRecomendados),
        avaliacaoUtil: null,
        feedbackStatus: null
      };

      setMessages(prev => [...prev, botMsg]);
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      if (!isAbort && activeRequestIdRef.current === requestId && activeCustomerIdRef.current === clienteId) {
        setApiError(
          err instanceof Error
            ? err.message
            : 'Serviço de IA generativa (Ollama) indisponível no momento.'
        );
      }
    } finally {
      if (activeRequestIdRef.current === requestId) {
        responderAbortRef.current = null;
        setIsTyping(false);
      }
    }
  };

  const handleEvaluateMessage = async (msg: Message, util: boolean) => {
    const clienteId = activeCustomer?.id || '';
    if (!msg.backendId || !clienteId) return;

    setEvaluatingMsgId(msg.backendId);
    setApiError(null);

    try {
      const resp = await chatbotService.avaliarMensagem(msg.backendId, {
        codigoCliente: clienteId,
        util
      });

      setMessages(prev =>
        prev.map(item =>
          item.backendId === msg.backendId
            ? {
                ...item,
                avaliacaoUtil: resp.util,
                feedbackStatus: resp.util ? 'Marcada como útil' : 'Marcada como não útil'
              }
            : item
        )
      );
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Erro ao registrar avaliação.';
      setApiError(errMsg);
    } finally {
      setEvaluatingMsgId(null);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    processUserMessage(suggestion);
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inputValue.trim() || isTyping) return;

    const userText = inputValue;
    setInputValue('');
    processUserMessage(userText);
  };

  const handleViewProduct = (productId: string) => {
    setIsOpen(false);
    navigate(`/produto/${productId}`);
  };

  // Renderizar texto com quebras de linha e negritos simples
  const renderFormattedText = (text: string) => {
    return text.split('\n').map((line, lineIdx) => {
      const parts = line.split(/(\*\*.*?\*\*)/g);
      return (
        <span key={lineIdx} style={{ display: 'block', minHeight: line === '' ? '0.4rem' : undefined }}>
          {parts.map((part, partIdx) => {
            if (part.startsWith('**') && part.endsWith('**')) {
              return <strong key={partIdx}>{part.slice(2, -2)}</strong>;
            }
            return part;
          })}
        </span>
      );
    });
  };

  const firstName = activeCustomer?.name ? activeCustomer.name.split(' ')[0] : '';

  return (
    <div className="chatbot-wrapper">
      {/* Botão Flutuante Verde Neon */}
      {!isOpen && showFloatingTrigger && (
        <button
          onClick={() => setIsOpen(true)}
          className="chatbot-trigger-btn"
          title="Assistente RunWay"
          type="button"
          aria-label="Abrir assistente"
          data-testid="chatbot-trigger-btn"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
          </svg>
        </button>
      )}

      {/* Painel do Chat */}
      {isOpen && (
        <div className="chatbot-panel" data-testid="chatbot-panel">
          {/* Header */}
          <div className="chatbot-header">
            <div className="chatbot-header-info">
              <span className="bot-avatar-dot"></span>
              <div>
                <h4 className="bot-title">Assistente RunWay</h4>
                <span className="bot-status" data-testid="chatbot-active-customer">
                  {firstName ? `Atendendo ${firstName} (${activeCustomer.id})` : 'Especialista em Corrida'}
                </span>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="chatbot-close-btn"
              type="button"
              aria-label="Fechar assistente"
              data-testid="chatbot-close-btn"
            >
              &times;
            </button>
          </div>

          {apiError && (
            <div className="chatbot-error-banner" role="alert" data-testid="chatbot-error-banner">
              {apiError}
            </div>
          )}

          {/* Área de Mensagens */}
          <div className="chatbot-body" data-testid="chatbot-body">
            {isLoadingHistory && (
              <div className="chat-message bot">
                <div className="message-bubble" style={{ color: 'var(--color-text-secondary)', fontStyle: 'italic', fontSize: '0.75rem' }}>
                  Carregando histórico da conversa...
                </div>
              </div>
            )}

            {messages.map(msg => (
              <div key={msg.id} className={`chat-message ${msg.sender}`} data-testid={`chat-msg-${msg.sender}`}>
                <div className="message-bubble">
                  {renderFormattedText(msg.text)}
                </div>

                {/* Recomendações em Cards */}
                {msg.recommendations && msg.recommendations.length > 0 && (
                  <div className="chat-recommendations">
                    {msg.recommendations.map(prod => (
                      <div key={prod.id} className="chat-prod-card">
                        <img src={prod.image} alt={prod.name} className="chat-prod-img" />
                        <div className="chat-prod-details">
                          <div className="chat-prod-header-line">
                            <span className="chat-prod-brand">{prod.brand}</span>
                            <span className="chat-prod-cat-tag">{prod.categories[0]}</span>
                          </div>
                          <h5 className="chat-prod-name">{prod.name}</h5>
                          <div className="chat-prod-meta-line">
                            <span className="chat-prod-sizes-info">
                              {`Tam. ${Math.min(...prod.sizes)} ao ${Math.max(...prod.sizes)}`}
                            </span>
                            <span className="chat-prod-price">
                              {prod.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleViewProduct(prod.id)}
                            className="chat-prod-view-btn"
                          >
                            VER DETALHES
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Avaliação Útil / Não útil exclusivamente para respostas persistidas do assistente */}
                {msg.sender === 'bot' && msg.backendId && (
                  <div className="chat-feedback-row" data-testid={`chat-feedback-${msg.backendId}`}>
                    <button
                      type="button"
                      className={`chat-feedback-btn ${msg.avaliacaoUtil === true ? 'active-util' : ''}`}
                      onClick={() => handleEvaluateMessage(msg, true)}
                      disabled={evaluatingMsgId === msg.backendId}
                      aria-pressed={msg.avaliacaoUtil === true}
                      data-testid="btn-feedback-util"
                    >
                      👍 Útil
                    </button>
                    <button
                      type="button"
                      className={`chat-feedback-btn ${msg.avaliacaoUtil === false ? 'active-nao-util' : ''}`}
                      onClick={() => handleEvaluateMessage(msg, false)}
                      disabled={evaluatingMsgId === msg.backendId}
                      aria-pressed={msg.avaliacaoUtil === false}
                      data-testid="btn-feedback-nao-util"
                    >
                      👎 Não útil
                    </button>
                    {msg.feedbackStatus && (
                      <span className="chat-feedback-status" data-testid="chat-feedback-status">
                        {msg.feedbackStatus}
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="chat-message bot">
                <div className="message-bubble" style={{ color: 'var(--color-text-secondary)', fontStyle: 'italic', fontSize: '0.75rem' }}>
                  Consultando catálogo da RunWay...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Sugestões de Cliques Rápidos */}
          {suggestions.length > 0 && (
            <div className="chatbot-suggestions">
              {suggestions.map((sug, idx) => (
                <button key={idx} type="button" onClick={() => handleSuggestionClick(sug)}>
                  {sug}
                </button>
              ))}
            </div>
          )}

          {/* Campo de Entrada de Mensagem */}
          <form onSubmit={handleSendText} className="chatbot-footer">
            <input
              type="text"
              placeholder="Digite sua dúvida ou preferência..."
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              disabled={isTyping}
              className="chatbot-input"
              data-testid="chatbot-input"
            />
            <button
              type="submit"
              disabled={isTyping || !inputValue.trim()}
              className="chatbot-send-btn"
              aria-label="Enviar mensagem"
              data-testid="chatbot-send-btn"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <line x1="22" y1="2" x2="11" y2="13"></line>
                <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
              </svg>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/**
 * Suíte E2E: Persistência, Isolamento por Cliente e Avaliação do Chatbot (Fase C)
 * Opera exclusivamente sobre o banco de testes "runway_test", sem alterar pedidos, estoque ou gabaritos gerenciais.
 */

describe('Chatbot — Persistência, Isolamento por Cliente e Avaliação (RNF0044)', () => {
  const API_BASE_URL = 'http://localhost:5036';
  let carlosCodigo = '';
  let mariaCodigo = '';

  before(() => {
    cy.task('confirmarBancoSeguro').then((res: any) => {
      expect(res.seguro).to.be.true;
      expect(res.banco).to.eq('runway_test');
    });

    cy.request(`${API_BASE_URL}/api/clientes`).then((res) => {
      expect(res.status).to.eq(200);
      const clientes = res.body as Array<{ codigo: string; nome: string }>;
      const carlos = clientes.find((c) => c.nome.includes('Carlos Roberto Mendes'));
      const maria = clientes.find((c) => c.nome.includes('Maria Oliveira Santos'));
      expect(carlos, 'Carlos Roberto Mendes deve existir em runway_test').to.exist;
      expect(maria, 'Maria Oliveira Santos deve existir em runway_test').to.exist;
      carlosCodigo = carlos!.codigo;
      mariaCodigo = maria!.codigo;
    });
  });

  it('deve persistir mensagens, recuperar ao reabrir, isolar entre Carlos e Maria, avaliar/alterar voto e tratar erro de API', () => {
    cy.intercept('POST', '**/api/chatbot/responder').as('registrarTurno');
    cy.intercept('PUT', '**/api/chatbot/mensagens/*/avaliacao').as('avaliarMsg');
    cy.intercept('GET', '**/api/chatbot/clientes/*/conversa-ativa').as('obterConversaAtiva');

    cy.visit('/');

    // 1. Selecionar Carlos como cliente ativo
    cy.get('[data-cy="user-dropdown"]').click();
    cy.get(`[data-cy="select-customer-${carlosCodigo}"]`).click();

    // 2. Abrir o chatbot e verificar cliente ativo
    cy.get('[data-testid="chatbot-trigger-btn"]').click();
    cy.get('[data-testid="chatbot-panel"]').should('be.visible');
    cy.get('[data-testid="chatbot-active-customer"]').should('contain.text', `Carlos (${carlosCodigo})`);
    cy.wait('@obterConversaAtiva');

    const perguntaCarlos = `Quero um tênis de trilha no tamanho 42 (${Date.now()})`;
    cy.get('[data-testid="chatbot-input"]').type(perguntaCarlos);
    cy.get('[data-testid="chatbot-send-btn"]').click();

    cy.wait('@registrarTurno', { responseTimeout: 130000 }).then((interception) => {
      expect(interception.response?.statusCode).to.eq(200);
      const botMsgId = interception.response?.body?.mensagemAssistenteId;
      expect(botMsgId).to.be.a('number');

      cy.get('[data-testid="chatbot-body"]').should('contain.text', perguntaCarlos);

      // Mensagem do usuário não deve ter botões de avaliação
      cy.get('[data-testid="chat-msg-user"]').last().within(() => {
        cy.root().should('contain.text', perguntaCarlos);
        cy.get('[data-testid="btn-feedback-util"]').should('not.exist');
        cy.get('[data-testid="btn-feedback-nao-util"]').should('not.exist');
      });

      // Resposta do bot recém-criada deve ter botões Útil e Não útil
      cy.get(`[data-testid="chat-feedback-${botMsgId}"]`).within(() => {
        cy.get('[data-testid="btn-feedback-util"]').should('be.visible').click();
      });
      cy.wait('@avaliarMsg').its('response.statusCode').should('eq', 200);

      cy.get(`[data-testid="chat-feedback-${botMsgId}"]`).within(() => {
        cy.get('[data-testid="btn-feedback-util"]').should('have.class', 'active-util');
        cy.get('[data-testid="chat-feedback-status"]').should('contain.text', 'Marcada como útil');

        // Alterar avaliação para Não útil
        cy.get('[data-testid="btn-feedback-nao-util"]').click();
      });
      cy.wait('@avaliarMsg').its('response.statusCode').should('eq', 200);

      cy.get(`[data-testid="chat-feedback-${botMsgId}"]`).within(() => {
        cy.get('[data-testid="btn-feedback-nao-util"]').should('have.class', 'active-nao-util');
        cy.get('[data-testid="chat-feedback-status"]').should('contain.text', 'Marcada como não útil');
      });

      // 3. Fechar e reabrir o chatbot — histórico e avaliação devem ser recuperados do backend
      cy.get('[data-testid="chatbot-close-btn"]').click();
      cy.get('[data-testid="chatbot-trigger-btn"]').click();
      cy.wait('@obterConversaAtiva');

      cy.get('[data-testid="chatbot-body"]').should('contain.text', perguntaCarlos);
      cy.get(`[data-testid="chat-feedback-${botMsgId}"]`).within(() => {
        cy.get('[data-testid="btn-feedback-nao-util"]').should('have.class', 'active-nao-util');
      });

      // 4. Alternar para Maria — mensagens de Carlos NÃO podem aparecer
      cy.get('[data-testid="chatbot-close-btn"]').click();
      cy.get('[data-cy="user-dropdown"]').click();
      cy.get(`[data-cy="select-customer-${mariaCodigo}"]`).click();

      cy.get('[data-testid="chatbot-trigger-btn"]').click();
      cy.wait('@obterConversaAtiva');
      cy.get('[data-testid="chatbot-active-customer"]').should('contain.text', `Maria (${mariaCodigo})`);
      cy.get('[data-testid="chatbot-body"]').should('not.contain.text', perguntaCarlos);

      const perguntaMaria = `Quero um tênis de velocidade tamanho 38 (${Date.now()})`;
      cy.get('[data-testid="chatbot-input"]').type(perguntaMaria);
      cy.get('[data-testid="chatbot-send-btn"]').click();
      cy.wait('@registrarTurno', { responseTimeout: 130000 }).then((mariaInt) => {
        expect(mariaInt.response?.statusCode).to.eq(200);
        const mariaBotId = mariaInt.response?.body?.mensagemAssistenteId;

        cy.get(`[data-testid="chat-feedback-${mariaBotId}"]`).within(() => {
          cy.get('[data-testid="btn-feedback-util"]').click();
        });
        cy.wait('@avaliarMsg').its('response.statusCode').should('eq', 200);

        // 5. Voltar para Carlos — conversa e avaliação de Carlos voltam isoladas das de Maria
        cy.get('[data-testid="chatbot-close-btn"]').click();
        cy.get('[data-cy="user-dropdown"]').click();
        cy.get(`[data-cy="select-customer-${carlosCodigo}"]`).click();

        cy.get('[data-testid="chatbot-trigger-btn"]').click();
        cy.wait('@obterConversaAtiva');
        cy.get('[data-testid="chatbot-body"]').should('contain.text', perguntaCarlos);
        cy.get('[data-testid="chatbot-body"]').should('not.contain.text', perguntaMaria);
        cy.get(`[data-testid="chat-feedback-${botMsgId}"]`).within(() => {
          cy.get('[data-testid="btn-feedback-nao-util"]').should('have.class', 'active-nao-util');
        });

        // 6. Tratamento de erro de API ao registrar turno
        cy.intercept('POST', '**/api/chatbot/responder', {
          statusCode: 503,
          body: { erro: 'Serviço de IA generativa (Ollama) indisponível.' }
        }).as('registrarTurnoErro');

        cy.get('[data-testid="chatbot-input"]').type('Teste de erro na API');
        cy.get('[data-testid="chatbot-send-btn"]').click();
        cy.wait('@registrarTurnoErro');
        cy.get('[data-testid="chatbot-error-banner"]')
          .should('be.visible')
          .and('contain.text', 'Serviço de IA generativa (Ollama) indisponível.');
      });
    });
  });
});

# RunWay — Obtenção e Uso de Preferências do Cliente (Critério 3.e / RNF0044)

Este documento registra a decisão arquitetural, a implementação efetiva e as limitações da obtenção de preferências dos clientes no chatbot de recomendação do **RunWay** (domínio adaptado de livros para tênis de corrida).

---

## 1. Rastreabilidade aos Requisitos

- **RNF0044 (Item 1):** *"O sistema deve integrar uma IA generativa para oferecer recomendações personalizadas aos clientes com base no histórico de compras e preferências."*
- **Critério 3.e da atividade:** *"O DRS não define como as preferências do cliente são obtidas. O grupo deve decidir, documentar e justificar essa escolha."*

---

## 2. Abordagem Escolhida e Justificativa

O RunWay adota uma **abordagem híbrida**, combinando:
1. **Preferências explícitas persistidas (`PREFERENCIA_CLIENTE`):** capturam atributos que nem sempre estão claros apenas em uma compra anterior (ex.: numeração habitual exata, terreno preferido ou teto de orçamento).
2. **Inferência implícita a partir do histórico real de compras (`PEDIDO` / `ITEM_PEDIDO`):** extrai automaticamente marcas, categorias e modelos já adquiridos pelo cliente em pedidos válidos.

**Justificativa:** No domínio de tênis de corrida, a numeração, o tipo de terreno (asfalto vs. trilha) e o objetivo principal (treino diário, longa distância, velocidade, competição) são determinantes para evitar recomendações incompatíveis. Armazenar esses campos em tabela própria vinculada ao `CLIENTE`, em conjunto com o histórico transacional de pedidos, permite personalização imediata mesmo para clientes com poucas compras, mantendo separação clara entre dados cadastrais e logs conversacionais.

---

## 3. Como as Preferências Explícitas são Obtidas, Cadastradas e Alteradas

- **Estado atual da interface (transparência):** **não existe formulário no frontend** (`frontend/src/`) para que o próprio cliente cadastre ou edite suas preferências pela tela. O frontend apenas consome o DTO de leitura (`PreferenciaClienteDto` em `frontend/src/services/chatbotService.ts`) quando necessário.
- **Cadastro e alteração efetivos:**
  1. **Via API REST no backend:** endpoint `PUT /api/chatbot/preferencias/{codigoCliente}` (`ChatbotController.AtualizarPreferencias` → `ChatbotService.AtualizarPreferenciaAsync`), com validação de numeração (`33` a `48`), orçamento (`> 0`) e registro de auditoria (`AUDITORIA` para `INSERT`/`UPDATE` em `PREFERENCIA_CLIENTE`).
  2. **Via scripts de carga de demonstração:** os perfis de demonstração (`CLI-0005` Carlos e `CLI-0006` Maria no banco `runway`) foram populados via `scripts/seed-perfis-chatbot.js`.

### Campos armazenados em `PREFERENCIA_CLIENTE`

| Coluna / Campo | Tipo | Finalidade |
| :--- | :--- | :--- |
| `numeracao_habitual` | `int?` | Numeração padrão do corredor (validada entre `33` e `48`) |
| `objetivo_principal` | `string?` | Objetivo esportivo (ex.: `TRAIL`, `COMPETIÇÃO`) |
| `terreno_preferido` | `string?` | Terreno principal (ex.: `TRAIL`, `ASFALTO`) |
| `marcas_preferidas` | `jsonb` (`List<string>`) | Lista de marcas preferidas |
| `orcamento_maximo` | `decimal?` | Teto de referência de preço (`> 0`) |
| `dt_atualizacao` | `timestamptz` | Data/hora da última atualização |

---

## 4. Recuperação do Histórico de Compras e Pedidos Válidos

Em `ChatbotService.ObterContextoClienteAsync` (`backend/Services/ChatbotService.cs`, linhas `44-101`):
- **Pedidos considerados válidos:** apenas itens cujo pedido pertence ao cliente e possui um dos status em `StatusPedidosValidos`:
  - `APROVADA`
  - `EM TRANSPORTE`
  - `ENTREGUE`
  - `EM TROCA`
  - `TROCA AUTORIZADA`
  - `TROCADO`
- **Pedidos excluídos:** `EM PROCESSAMENTO`, `CANCELADA` e `REPROVADA` não compõem o histórico de personalização.
- Também são consultadas as até `10` trocas mais recentes (`TROCA`) para contexto de atendimento.

---

## 5. Uso na Recomendação e Diferença para Restrições da Pergunta Atual

Em `ChatbotService.AnalisarRestricoesConsulta`:
1. **Restrições explícitas da pergunta atual** (categoria citada, marca solicitada, orçamento informado, tamanho pedido, pedidos de modelos inéditos ou marcas diferentes) atuam como **filtros objetivos obrigatórios** sobre o catálogo ativo com estoque.
2. **Preferências persistentes (`PREFERENCIA_CLIENTE`) e histórico de compras** atuam apenas como **critérios de ranqueamento (personalização)** quando não conflitam com a solicitação atual:
   - `ObjetivoPrincipal` e `TerrenoPreferido` só pontuam quando o cliente não especificou outra categoria nem demonstrou intenção de iniciante/custo-benefício.
   - `MarcasPreferidas` e marcas do histórico só pontuam quando não há solicitação de marca diferente.
   - `NumeracaoHabitual` só pontua/preenche quando não há outro tamanho explícito (ou quando o cliente pede `"no meu tamanho"`).
   - `OrcamentoMaximo` da preferência só atua como critério brando quando nenhum orçamento foi informado na conversa.
3. **Contextualização enviada ao Ollama (`ConstruirSystemPrompt`):** envia um resumo compacto do perfil (`prefere ...; já comprou: ...`) junto com os candidatos filtrados e ordenados do catálogo.

---

## 6. Vantagens e Limitações da Abordagem

- **Vantagens:** estrutura relacional simples e auditável no PostgreSQL; separação entre filtro obrigatório da conversa e personalização persistente; possibilidade de atualização via API REST sem alterar código ou retreinar o modelo.
- **Limitações:** ausência de tela no frontend para o usuário final editar suas próprias preferências diretamente pela interface web (dependendo atualmente de API REST ou scripts de seed); perfis de demonstração (`CLI-0005` e `CLI-0006`) possuem pedidos gerados para fins acadêmicos (`PED-CHAT-*`).

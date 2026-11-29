# RunWay — Histórico de Avaliações e Limitações Conhecidas

Este documento consolida os resultados das avaliações automatizadas e manuais do chatbot RunWay, diferenciando o comportamento bruto do modelo, a simulação em JavaScript, o backend real em C# e os testes manuais na interface.

---

## 1. Diferenciação das Camadas Avaliadas

1. **Modelo bruto (Camada A da E3 / `test.jsonl`):** resposta direta do `Ollama` (`Qwen3-1.7B Q4_K_M`) sem filtros ou sanitização em C#.
2. **Simulação das validações (Camada B da E3):** script `scripts/avaliar-chatbot-v1-v2.js` reproduzindo em JavaScript as regras da Fase D4, **não** executando o processo ASP.NET Core real.
3. **Backend real (`POST /api/chatbot/responder` em `runway_test`):** execução real de `ChatbotController.cs` + `ChatbotService.cs` + PostgreSQL (`E5.1`, `E5.3`, `E5.6`).
4. **Interface web (`Chatbot.tsx` em `Development` / `runway`):** testes manuais pelo navegador realizados pelo aluno (`E5.2`, `E5.4`, `E5.5`, `E5.7`).

---

## 2. Síntese dos Resultados das Avaliações

| Fase | Tipo / Escopo | Resultados registrados | Observações |
| :--- | :--- | :--- | :--- |
| **E3 (V1 vs V2)** | Automatizada no Ollama (`44` inf. + `41` `test.jsonl`) | Camada A: V1 `72,7%` vs V2 `88,6%`; Camada B (JS): V1 `81,8%` vs V2 `93,2%`; `test.jsonl`: V1 `87,8%` vs V2 `97,6%` | Média warm V2 `7,17s` (`num_predict=128`) |
| **E5.1** | Backend real em `runway_test` (`35` chamadas) | `35/35` aprovadas nos cenários testados; média `7,77s` (`3,44s`–`14,40s`) | Conversas contínuas A, B, C + variações monetárias |
| **E5.3** | Backend real em `runway_test` (`11` chamadas) | `11` chamadas; média `13,52s` (`7,31s`–`18,63s`, `7/11 ≤ 15s`) | Correções de orçamento, marca, comparação e domínio |
| **E5.4** | **Manual na interface** (regressão, `7` testes) | `5` aprovados, `2` parcialmente aprovados, `0` reprovações | — |
| **E5.5** | **Manual na interface** (generalização, `12` testes) | `2` aprovados, `2` parcialmente aprovados, **`8` reprovados** | Evidenciou fragilidade em perguntas livres inéditas |
| **E5.6** | Backend real em `runway_test` (`11` chamadas) | `10` aprovados, `1` parcial (`P3_Colecao_Inedito`), `0` reprovações; média `16,60s` (`7,58s`–`25,86s`, `3/11 ≤ 15s`) | Incluiu feedback `util: true -> false` persistido e recuperado |
| **E5.7** | **Manual na interface** (`7` respostas fornecidas + `1` sem resultado) | `2` aprovados, **`5` reprovados** | Testado com formulações livres na UI |

---

## 3. Limitações Conhecidas

1. **Generalização e interpretação semântica (`E5.5` e `E5.7`):** o modelo `Qwen3-1.7B` quantizado em `Q4_K_M` ainda falha em formulações não previstas nos padrões tratados no backend, podendo:
   - misturar termos do perfil do cliente (ex.: citar *"treinos em trilha"* ao recomendar um modelo inédito de treino diário, observado em `P3_Colecao_Inedito` da `E5.6`);
   - interpretar incorretamente perguntas conceituais ou solicitações compostas em cenários manuais não cobertos pelas regras determinísticas;
   - ocasionalmente mencionar produtos sem gerar card correspondente (ou gerar texto que exige fallback) quando há conflito entre múltiplas restrições.
2. **Personalização vs. histórico:** embora filtros explícitos tenham sido adicionados na `E5.6` para modelos inéditos e marcas diferentes, formulações livres fora das expressões previstas ainda podem não acionar a exclusão determinística.
3. **Continuidade conversacional:** o histórico recente enviado ao Ollama é limitado (`TakeLast(4)` apenas em perguntas classificadas como complementares), o que reduz contaminação entre tópicos, mas pode perder contexto em diálogos muito longos ou com mudanças implícitas de intenção.
4. **Latência em CPU:** executando 100% na CPU (`Intel Core i5-1235U`, `num_thread=6`, `num_predict=224`), prompts mais longos (com `CONHECIMENTO_TECNICO` ou `INSTRUCOES`) elevaram a média para `16,60s` (`E5.6`, máx. `25,86s`). Não há requisito oficial de `15s` no DRS (esse valor foi uma meta interna da Fase D3), e baterias diferentes (`E5.1`, `E5.3`, `E5.6`) não são benchmarks equivalentes.
5. **Diferenças entre ambientes (`Development` vs. `Testing`):** `runway` (`Development`) possui `103` conversas acumuladas e clientes `CLI-0005`/`CLI-0006` (`PED-CHAT-*`), enquanto `runway_test` (`Testing`) possui `CLI-1049`/`CLI-1050` (`PED-E51-*`). Como causa comprovada apenas nas diferenças de dados/histórico; eventuais divergências adicionais de comportamento em perguntas livres refletem a variabilidade do modelo `1.7B` e o histórico ativo da conversa no momento do teste.

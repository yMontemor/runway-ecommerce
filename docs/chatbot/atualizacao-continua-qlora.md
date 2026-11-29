# RunWay — Procedimento de Atualização Contínua e Comparação V1 vs. V2 (RNF0044)

> **Nota Importante:** O registro de avaliações (`👍 Útil` / `👎 Não útil`) pelos clientes no banco `runway` (`AVALIACAO_CHATBOT`) **não altera automaticamente os pesos do modelo em execução**. A evolução do modelo ocorre exclusivamente por meio de um novo ciclo controlado de exportação, curadoria humana e ajuste fino QLoRA.

---

## 1. Fluxo Reutilizável de Atualização Contínua (Ciclo V2 → V3 → Vn)

1. **Exportação anonimizada do banco principal (`runway`):**
   ```bash
   node scripts/export-treinamento-v2.js --out=scratch/dataset_sft_v3/raw
   ```
   * Lê apenas `runway` (somente leitura).
   * Exclui automaticamente clientes e registros provenientes de testes automatizados (`Cypress`).
   * Anonimiza identificadores pessoais via hash SHA-256 irreversível (`corredor_<hash>`), sem exportar nome completo, e-mail, CPF, telefone ou endereço.
   * Separa origem das vendas (`venda_real_rw`, `seed_analise_ped_anl`, `simulacao_demo_ped_chat`).

2. **Curadoria humana obrigatória dos feedbacks:**
   * **Feedbacks positivos (`util = true`):** revisar antes da inclusão no SFT para garantir ausência de exposição de rótulos internos (ex.: `"Seu perfil é TRAIL..."`) ou afirmações técnicas não fundamentadas.
   * **Feedbacks negativos (`util = false`):** **nunca** entram no treino como resposta-alvo; cada pergunta avaliada negativamente recebe uma resposta corrigida manualmente (mantendo rastreabilidade por `avaliacao_id` e `feedback_id`).

3. **Geração versionada do dataset:**
   ```bash
   node scripts/gerar-dataset-sft-v2.js
   ```
   * Gera `train.jsonl`, `val.jsonl`, `test.jsonl`, `dataset_v2_resumo.json` e `relatorio_feedbacks_v2.json` em diretório versionado (`scratch/dataset_sft_v2/`).
   * Garante zero vazamento entre treino, validação e teste independente por `split_group` e hash normalizado das perguntas.

4. **Treinamento QLoRA e versionamento no Ollama:**
   * Executar `scripts/colab_qwen3_1_7b_qlora_v2.ipynb` em GPU T4.
   * Registrar o novo GGUF `Q4_K_M` sob um novo tag/nome no Ollama (ex.: `ollama create runway-qwen3-v2 -f Modelfile`), **preservando o modelo anterior (`runway-qwen3`)** até conclusão da comparação A/B.

---

## 2. Estratégia de Comparação entre V1 (`runway-qwen3`) e V2 (`runway-qwen3-v2`)

Após o treinamento V2, executar avaliação pareada no conjunto independente `scratch/dataset_sft_v2/test.jsonl` (perguntas inéditas ausentes do treino e da validação) comparando:

| Critério | Como Medir | Meta V2 |
| :--- | :--- | :---: |
| **Acurácia de intenção (`TENIS_CORRIDA`, `FORA_DOMINIO`, `PREMISSA_IMPOSSIVEL`)** | Taxa de classificação correta no `test.jsonl` | `>= 95%` |
| **Validade JSON nativa** | % de respostas válidas sem fallback de parsing | `>= 98%` |
| **Fidelidade numérica e técnica** | Ausência de preços/pesos/tecnologias inventadas frente ao `CATALOGO` | `0` alucinações críticas |
| **Respeito a restrições objetivas** | Orçamento inviável, numeração fora da grade (`37-44`) e modelos nunca comprados | `100%` |
| **Latência média em CPU (`num_thread=6`, `num_predict=128`)** | Medição via `POST /api/chatbot/responder` com modelo quente | `<= 15 s` |
| **Taxa de aprovação simulada** | Avaliação humana cega lado a lado (V1 vs V2) nas perguntas inéditas | V2 > V1 |

---

## 3. Comprovação Prática da Atualização Contínua (Auditoria E6.2)

### 3.1. Avaliações participantes do treinamento V2 vs. avaliações posteriores

Consulta somente leitura ao banco principal `runway` (`AVALIACAO_CHATBOT` + `MENSAGEM_CHATBOT`) em 24/11/2026:

- **Participaram do treinamento V2** (conforme `scratch/dataset_sft_v2/relatorio_feedbacks_v2.json`):
  - `avaliacao_id = 3` (`util = true`, `CLI-0005`, `runway-qwen3-qlora`): revisada manualmente para usar o perfil real do cliente antes da inclusão em `train.jsonl`.
  - `avaliacao_id = 4` (`util = false`, `CLI-0005`, `runway-qwen3-qlora`): **não** entrou com a resposta original; recebeu resposta corrigida respeitando o limite de `R$ 300,00` antes da inclusão em `train.jsonl`.
  - `avaliacao_id = 5` (`util = true`, `CLI-0005`, `runway-qwen3-qlora`): revisada para remover exposição de rótulos internos antes da inclusão em `train.jsonl`.
- **Avaliação posterior ao treinamento V2:**
  - `avaliacao_id = 6` (`util = true`, `CLI-0006`, `msg_id = 308`, `versao_modelo = 'runway-qwen3-v2-qlora'`, `dt_avaliacao = 2026-11-24T18:15:37.426Z`): registrada já sobre uma resposta do modelo V2.

### 3.2. Recuperação comprovada pelo pipeline de exportação

Execução em modo somente leitura sobre `runway` para diretório temporário (sem sobrescrever `scratch/dataset_sft_v2/`):

```bash
node scripts/export-treinamento-v2.js --out=scratch/auditoria_e6_2_export
```

Resultado obtido em `scratch/auditoria_e6_2_export/export_v2_sintese.json`:
- `catalogo`: `20`
- `perfis`: `4`
- `itens_venda_validos`: `147`
- `feedbacks_reais`: `4` (incluindo as 3 avaliações anteriores `id = 3, 4, 5` **e** a nova avaliação `id = 6` gerada na V2).

### 3.3. Etapas automatizadas vs. intervenção humana para uma futura versão V3

- **Automatizadas:** registro de novas vendas (`PEDIDO`), interação no chat (`CONVERSA_CHATBOT`/`MENSAGEM_CHATBOT`), clique em `👍 Útil`/`👎 Não útil` (`AVALIACAO_CHATBOT`) e extração anonimizada via `scripts/export-treinamento-v2.js`.
- **Dependentes de intervenção humana:**
  1. Curadoria dos novos `feedback_id` exportados (aprovar positivos sem ruído e redigir resposta corrigida para qualquer `util = false`).
  2. Inclusão/atualização dos exemplos curados em `scripts/gerar-dataset-sft-v2.js` (ou equivalente V3) e execução do script de split.
  3. Execução do treino QLoRA no Google Colab, exportação GGUF `Q4_K_M`, criação da nova tag no Ollama (`ollama create`) e atualização de `Ollama:Model` em `backend/appsettings.json`.

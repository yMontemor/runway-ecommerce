# RunWay — Inventário de Evidências dos Treinamentos (V1 e V2)

Este inventário reúne exclusivamente os dados, configurações e artefatos efetivamente verificados no repositório e no Ollama local em 24/11/2026.

---

## 1. Comparativo Geral (V1 vs. V2)

| Item | Treinamento V1 (`runway-qwen3`) | Treinamento V2 (`runway-qwen3-v2`) |
| :--- | :--- | :--- |
| **Modelo-base** | `Qwen/Qwen3-1.7B` | `Qwen/Qwen3-1.7B` |
| **Técnica / Bibliotecas** | QLoRA 4-bit (`unsloth`, `trl`, `transformers`) | QLoRA 4-bit (`unsloth`, `trl`, `transformers`) |
| **Notebook** | `scripts/colab_qwen3_1_7b_qlora.ipynb` | `scripts/colab_qwen3_1_7b_qlora_v2.ipynb` |
| **Configuração LoRA** | `r=16`, `lora_alpha=32`, `lora_dropout=0`, `bias='none'`, módulos `q_proj, k_proj, v_proj, o_proj, gate_proj, up_proj, down_proj` | Idêntica à V1 |
| **Hiperparâmetros SFT** | `max_seq_length=2048`, `epochs=3`, `batch_size=2`, `grad_accum=4`, `lr=2e-4`, `optim='adamw_8bit'`, `seed=42` | Idênticos à V1 + `train_on_responses_only` (perda apenas nos tokens do assistente) |
| **Dataset / Divisão** | `76` exemplos (`63` treino / `13` validação) — `scratch/dataset_sft/dataset_resumo.json` | `314` exemplos (`212` treino / `61` validação / `41` teste) — `scratch/dataset_sft_v2/dataset_v2_resumo.json` |
| **Vendas no treino** | `1` (`venda_real`) | `22` (`10` `venda_interface_teste_manual` + `12` `venda_simulada_demonstracao`) |
| **Feedbacks no treino** | `0` | `3` humanos (`2` positivos revisados `id=3,5`; `1` negativo corrigido `id=4`) |
| **Arquivo GGUF (`Q4_K_M`)** | `scripts/ollama/Qwen3-1.7B.Q4_K_M.gguf` (`1.107.409.312` bytes) | `scripts/ollama/Qwen3-1.7B-RunWay-V2.Q4_K_M.gguf` (`1.107.409.312` bytes) |
| **SHA-256 do GGUF** | `74CB0D73F99FE978E36F182BE81CBB2FA188BB85A2E7AC6097CFA09D4D10A50A` | `B541BEE9839C52F64695C9461E8849C8E18B4935345D198AB77012713EC1E568` |
| **Modelo no Ollama** | `runway-qwen3:latest` (ID `0596d3fefa6d`) | `runway-qwen3-v2:latest` (ID `e98fdb917974`) |
| **Modelfile** | `scripts/ollama/Modelfile.template` | `scripts/ollama/Modelfile.v2` |

---

## 2. Composição Verificada do Dataset V2 (`scratch/dataset_sft_v2/`)

- **Total:** `314` exemplos (`train.jsonl`: `212`, `val.jsonl`: `61`, `test.jsonl`: `41`, `vazamento_entre_conjuntos`: `0`).
- **Intenções no treino (`212`):** `TENIS_CORRIDA` (`180`), `FORA_DOMINIO` (`20`), `PREMISSA_IMPOSSIVEL` (`12`).
- **Origens no treino (`212`):** `feedback_humano_positivo_revisado` (`2`), `feedback_humano_negativo_corrigido` (`1`), `massa_academica_analise` (`3`), `venda_interface_teste_manual` (`10`), `venda_simulada_demonstracao` (`12`), `sintetico_catalogo_v1_revisado` (`37`), `sintetico_catalogo_v2` (`98`), `sintetico_linguagem_figurada_v2` (`2`), `sintetico_multiturno_v2` (`4`), `sintetico_restricao_v2` (`7`), `sintetico_ambiguo_v2` (`4`), `sintetico_fora_dominio_v2` (`20`), `sintetico_impossivel_v2` (`12`).

---

## 3. Métricas Comparativas Disponíveis Localmente (Fase E3)

Fonte: `scratch/avaliacao_chatbot_e3/resumo_metricas_e3.json` e `relatorio_comparativo_e3.md`:
- **Bateria principal (Camada A — resposta bruta, n=44):**
  - V1: `JSON 44/44`, `Intenção 32/44 (72,7%)`, `Aprovação geral 32/44 (72,7%)`, `Tempo médio warm 6,42s`.
  - V2: `JSON 44/44`, `Intenção 40/44 (90,9%)`, `Aprovação geral 39/44 (88,6%)`, `Tempo médio warm 7,17s`.
- **Conjunto independente (`test.jsonl`, n=41, inferência direta no Ollama):**
  - V1: `36/41 (87,8%)` (`0/3` em `PREMISSA_IMPOSSIVEL`).
  - V2: `40/41 (97,6%)` (`3/3` em `PREMISSA_IMPOSSIVEL`).

---

## 4. Evidências Ausentes Localmente (A Recuperar do Google Colab)

Os notebooks `scripts/colab_qwen3_1_7b_qlora.ipynb` e `scripts/colab_qwen3_1_7b_qlora_v2.ipynb` armazenados no repositório estão **sem outputs salvos nas células**, e os diretórios intermediários dos adaptadores (`runway_qwen3_lora`, `runway_qwen3_v2_lora`) não estão no disco local. Portanto, **não constam localmente** e devem ser recuperados no histórico/prints do Google Colab caso solicitados na apresentação:
- Modelo exato da GPU alocada pelo Colab (ex.: T4);
- Quantidade exata de parâmetros totais, treináveis e percentual de parâmetros treináveis impressos por `model.print_trainable_parameters()`;
- Quantidade total de passos (`global_step`), tempo total de execução do `trainer.train()`, e valores de `training loss` e `validation loss` por época.

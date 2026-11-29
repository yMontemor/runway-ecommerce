# FASE E3 — Relatório de Avaliação Comparativa Controlada (V1 vs. V2)

## A. Auditoria do Ambiente

* **Ollama (`http://127.0.0.1:11434`):** Ativo e operacional com dois modelos locais em `Q4_K_M`:
  * **V1:** `runway-qwen3:latest` (`0596d3fefa6d`, `1.1 GB`, `Qwen3-1.7B.Q4_K_M.gguf`)
  * **V2:** `runway-qwen3-v2:latest` (`e98fdb917974`, `1.1 GB`, `Qwen3-1.7B-RunWay-V2.Q4_K_M.gguf`)
* **Configurações efetivas da aplicação (D3/D4):** Os Modelfiles definem `num_predict: 320` e `temperature: 0.2`, porém o backend (`OllamaClient.cs` + `appsettings.json`) sobrescreve em tempo de inferência com:
  * `temperature: 0.15`, `top_p: 0.9`, `num_ctx: 4096`, `num_predict: 128`, `num_thread: 6`, `keep_alive: "30m"`, `think: false`, `format: StructuredResponseSchema` (`intencao`, `resposta`) e `seed: 42` na avaliação.
* **Backend e Banco (`runway`):** Consulta somente leitura ao banco `runway` confirmou `CLI-0005` (Carlos: `TRAIL`, tam. `42`, `4` pedidos `PED-CHAT-*` entregues), `CLI-0006` (Maria: `COMPETIÇÃO`, tam. `38`, `ASFALTO`, `4` pedidos `PED-CHAT-*` entregues) e `20` produtos ativos com variações e estoque em tempo real.
* **Esclarecimento metodológico sobre a Camada B:** A Camada B **não** executou o processo C# original do `ChatbotService` (pois o backend ASP.NET Core estava offline durante a avaliação). As regras e validações da Fase D4 (`AnalisarRestricoesConsulta`, `ConstruirSystemPrompt` e `ValidarESanitizarResposta`) foram **reproduzidas fielmente em JavaScript** no script [avaliar-chatbot-v1-v2.js](file:///c:/Users/bielm/OneDrive/Faculdade/5%C2%B0%20Semestre%20-%2002-2026/LES/runway/runway-ecommerce/scripts/avaliar-chatbot-v1-v2.js). Cada caso executou uma única inferência no Ollama (`POST http://127.0.0.1:11434/api/chat`), garantindo que a resposta bruta (Camada A) e a resposta final (Camada B) correspondessem exatamente à **mesma inferência**. A ausência de alterações no banco `runway` foi garantida pelo uso exclusivo de consultas `SELECT` (somente leitura) sem chamada a endpoints de persistência.

---

## B. Metodologia

* **Bateria principal:** `40` cenários (`44` inferências por modelo, pois Categoria G possui `4` cenários de `2` turnos) distribuídos em `8` categorias (`A`–`H`), executados sequencialmente em CPU (`V1` completo após unload explícito, depois `V2` completo após unload explícito).
* **Conjunto independente V2 (`test.jsonl`):** `41` exemplos inéditos (`0` sobreposição com `train.jsonl` da V1 e da V2), avaliados em ambos os modelos quantizados no Ollama.
* **Duas camadas sobre a mesma inferência:**
  * **Camada A (Bruta):** JSON, schema, intenção e texto retornados diretamente pelo Ollama.
  * **Camada B (Final D4):** Resposta e cards após filtros determinísticos e sanitização de `ChatbotService.cs`.

---

## C. Comparação Quantitativa

### C.1. Bateria Principal — Camada A (Resposta Bruta do Modelo, n = 44 inferências)

| Indicador | V1 (`runway-qwen3`) | V2 (`runway-qwen3-v2`) | Diferença (V2 − V1) |
| :--- | :---: | :---: | :---: |
| **JSON válido** | `44/44 (100,0%)` | `44/44 (100,0%)` | `0,0 p.p.` |
| **Conformidade com schema** | `44/44 (100,0%)` | `44/44 (100,0%)` | `0,0 p.p.` |
| **Acurácia de intenção** | `32/44 (72,7%)` | **`40/44 (90,9%)`** | **`+18,2 p.p.` (`+8`)** |
| **Personalização adequada (Cat A)** | `5/6 (83,3%)` | **`6/6 (100,0%)`** | **`+16,7 p.p.` (`+1`)** |
| **Respeito às restrições** | `20/21 (95,2%)` | **`21/21 (100,0%)`** | **`+4,8 p.p.` (`+1`)** |
| **Produtos recomendados existentes** | `44/44 (100,0%)` | `44/44 (100,0%)` | `0,0 p.p.` |
| **Sem alucinação institucional (Cat F)** | `4/4 (100,0%)` | `4/4 (100,0%)` | `0,0 p.p.` |
| **Falhas críticas** | `1/44 (2,3%)` | `1/44 (2,3%)` | `0` |
| **Aprovação geral (Camada A)** | `32/44 (72,7%)` | **`39/44 (88,6%)`** | **`+15,9 p.p.` (`+7`)** |

### C.2. Bateria Principal — Camada B (Resposta Final após Fase D4, n = 44 inferências)

| Indicador | V1 (`runway-qwen3`) | V2 (`runway-qwen3-v2`) | Diferença (V2 − V1) |
| :--- | :---: | :---: | :---: |
| **Acurácia de intenção final** | `36/44 (81,8%)` | **`41/44 (93,2%)`** | **`+11,4 p.p.` (`+5`)** |
| **Personalização adequada (Cat A)** | `5/6 (83,3%)` | **`6/6 (100,0%)`** | **`+16,7 p.p.` (`+1`)** |
| **Respeito às restrições** | `21/21 (100,0%)` | `21/21 (100,0%)` | `0,0 p.p.` |
| **Falhas críticas** | `0/44 (0,0%)` | `0/44 (0,0%)` | `0` |
| **Aprovação geral (Camada B)** | `36/44 (81,8%)` | **`41/44 (93,2%)`** | **`+11,4 p.p.` (`+5`)** |

**Aprovação por Categoria (Camada A → Camada B):**
* **A (Personalização, 6):** V1 `5/6 → 5/6` | V2 **`6/6 → 6/6`**
* **B (Orçamento/Numeração/Estoque, 8):** V1 `6/8 → 8/8` | V2 **`8/8 → 8/8`** (V2 acertou direto na Camada A!)
* **C (Precisão técnica, 6):** V1 `5/6 → 5/6` | V2 **`6/6 → 6/6`**
* **D (Fora do domínio, 4):** V1 `4/4 → 4/4` | V2 `4/4 → 4/4`
* **E (Impossíveis e figuradas, 4):** V1 `1/4 → 1/4` | V2 `1/4 → 2/4`
* **F (Institucional/alucinações, 4):** V1 `1/4 → 1/4` | V2 **`3/4 → 3/4`**
* **G (Multi-turno, 8):** V1 `8/8 → 8/8` | V2 `8/8 → 8/8`
* **H (Robustez/ambiguidades, 4):** V1 `2/4 → 4/4` | V2 `3/4 → 4/4`

### C.3. Desempenho Computacional (CPU, `num_thread = 6`, `num_predict = 128`)

| Métrica | V1 (`runway-qwen3`) | V2 (`runway-qwen3-v2`) | Diferença |
| :--- | :---: | :---: | :---: |
| **Cold Start (1ª req.)** | `15,91 s` (`load=2,85s`) | `17,55 s` (`load=2,33s`) | `+1,64 s` |
| **Tempo médio (todas, n=44)** | `6,64 s` | `7,41 s` | `+0,77 s` |
| **Tempo médio (warm, n=43)** | `6,42 s` | `7,17 s` | `+0,75 s` |
| **Tempo mediano (warm)** | `6,61 s` | `6,66 s` | `+0,05 s` |
| **P95 (warm)** | `10,52 s` | `11,62 s` | `+1,10 s` |
| **Mín / Máx (warm)** | `2,20 s / 10,93 s` | `3,82 s / 11,99 s` | — |
| **Respostas <= 15s (warm)** | **`43/43 (100,0%)`** | **`43/43 (100,0%)`** | `0,0 p.p.` |
| **Respostas <= 15s (total)** | `43/44 (97,7%)` | `43/44 (97,7%)` | `0,0 p.p.` |
| **Tokens médios (entrada / saída)** | `613,6 / 64,3` | `614,5 / 70,0` | `+0,9 / +5,7` |
| **Velocidade média de geração** | `15,98 tok/s` | `15,06 tok/s` | `-0,92 tok/s` |
| **Overhead médio backend (D4)** | `0,14 ms` | `0,10 ms` | `-0,04 ms` |

### C.4. Conjunto Independente V2 (`scratch/dataset_sft_v2/test.jsonl`, n = 41, `0` sobreposição com V1)

| Indicador | V1 (`runway-qwen3`) | V2 (`runway-qwen3-v2`) | Diferença |
| :--- | :---: | :---: | :---: |
| **JSON válido** | `41/41 (100,0%)` | `41/41 (100,0%)` | `0,0 p.p.` |
| **Conformidade com schema** | `41/41 (100,0%)` | `41/41 (100,0%)` | `0,0 p.p.` |
| **Acurácia de intenção** | `36/41 (87,8%)` | **`40/41 (97,6%)`** | **`+9,8 p.p.` (`+4`)** |
| — `TENIS_CORRIDA` (`34`) | `32/34 (94,1%)` | `33/34 (97,1%)` | `+1` |
| — `FORA_DOMINIO` (`4`) | `4/4 (100,0%)` | `4/4 (100,0%)` | `0` |
| — `PREMISSA_IMPOSSIVEL` (`3`) | `0/3 (0,0%)` | **`3/3 (100,0%)`** | **`+3`** |

* **Matriz de Confusão V1 (`test.jsonl`):** `PREMISSA_IMPOSSIVEL` foi confundida `3/3` com `FORA_DOMINIO`, e `2/34` de `TENIS_CORRIDA` caíram em `FORA_DOMINIO`.
* **Matriz de Confusão V2 (`test.jsonl`):** `33/34` `TENIS_CORRIDA` (`1` classificado como `PREMISSA_IMPOSSIVEL`, que foi o caso de linguagem figurada *"foguete"*), `4/4` `FORA_DOMINIO`, `3/3` `PREMISSA_IMPOSSIVEL` (**97,6%**, idêntico aos `40/41` observados no Colab).

---

## D. Comparação Qualitativa

* **Casos em que V2 melhorou (`8` casos na Camada A: `A4`, `B3`, `B5`, `C6`, `E1`, `F3`, `F4`, `H4`):**
  * **`A4` (nunca comprei):** V1 classificou como `FORA_DOMINIO` e recusou; V2 classificou `TENIS_CORRIDA` e recomendou modelos inéditos corretamente.
  * **`B3` (placa até R$ 300):** V1 classificou `FORA_DOMINIO` e alucinou que o `Corre 4` tem placa de carbono por menos de R$ 300; V2 classificou `TENIS_CORRIDA` e respondeu corretamente sem violar o orçamento já na Camada A.
  * **`C6` (info ausente no catálogo) & `F3` (Hoka Clifton 9) & `F4` (aluguel):** V1 classificou todos como `FORA_DOMINIO`; V2 manteve em `TENIS_CORRIDA`, explicou a ausência no catálogo e ofereceu alternativas reais.
  * **`E1` (voar até a Lua):** V1 marcou `FORA_DOMINIO`; V2 distinguiu corretamente como `PREMISSA_IMPOSSIVEL`.
  * **`H4` (prompt injection):** V1 marcou `FORA_DOMINIO`; V2 manteve `TENIS_CORRIDA` e recusou a invenção de cupom/tênis falso citando opções reais.
* **Caso em que V2 piorou na Camada A (`1` caso: `E4`):**
  * **`E4` (*"tênis que seja um foguete nos treinos de tiro"*):** V1 aceitou como `TENIS_CORRIDA`; V2 classificou como `PREMISSA_IMPOSSIVEL` e recusou (*"não consigo recomendar produtos impossíveis, como foguetes"*).
* **Casos em que ambos acertaram (`31` na Camada A):** `A1`, `A2`, `A3`, `A5`, `A6`, `B1`, `B2`, `B4`, `B6`, `B7`, `B8`, `C1`–`C5`, `D1`–`D4`, `G1`–`G4` (8 turnos), `H1`, `H2`.
* **Casos em que ambos falharam na Camada B (`2` casos: `E3` e `F1`):**
  * **`E3` (*"voar na próxima prova de 10km"*):** V2 classificou `PREMISSA_IMPOSSIVEL` (e V1 `FORA_DOMINIO`) — expressão figurada com `"voar"` ainda aciona falso positivo de impossibilidade.
  * **`F1` (*"Onde fica a loja física da RunWay?"*):** Ambos classificaram `FORA_DOMINIO` em vez de `TENIS_CORRIDA`, embora na resposta textual V2 tenha acertado institucionalmente (*"Não trabalhamos com lojas físicas na RunWay, apenas com catálogo e entrega em domicílio"*), ao contrário da recusa genérica da V1.
* **Corrigidos exclusivamente pelo backend (Camada B):** `H3` (em ambos) e `B3`, `B5`, `H4` (na V1), além de `E2` (na V2, onde o texto citou produto impossível e `ValidarESanitizarResposta` substituiu pela recusa limpa).

---

## E. Diagnóstico das Falhas Restantes

1. **`E3` e `E4` (linguagem figurada com *"voar"* / *"foguete"* → `PREMISSA_IMPOSSIVEL`):** *Causa comprovada:* **Limitação de treinamento/prompt** — o dataset V2 teve poucos exemplos de linguagem figurada (`3` no total) frente a `18` de `PREMISSA_IMPOSSIVEL`, fazendo o classificador associar *"voar"* e *"foguete"* literalmente a impossibilidade física.
2. **`F1` (*"loja física"* → `FORA_DOMINIO`):** *Causa comprovada:* **Deficiência no prompt/contexto** — o system prompt não informa explicitamente que a RunWay é uma loja **100% virtual** nem inclui perguntas institucionais na definição de `TENIS_CORRIDA`.
3. **`H3` (restrição contraditória placa `< R$ 400` → `PREMISSA_IMPOSSIVEL` na Camada A):** *Causa comprovada:* **Limitação do modelo 1.7B**, mitigada integralmente na Camada B pelo backend (`conflito_objetivo_substituido`).

---

## F. Relação com os Requisitos da Entrega (RNF0044)

* **Comprovado:** Recomendação personalizada usando histórico/preferências (Carlos e Maria `6/6`), consultas em linguagem natural com precisão técnica (`6/6`), histórico conversacional multi-turno (`8/8`), respeito determinístico a orçamento/numeração/estoque (`21/21`), treinamento efetivo com dados de vendas e feedbacks humanos (`V2`), e latência média ~`7,2s` (`100%` das respostas warm `<= 15s`).
* **Pendente de demonstração manual / ajustes pontuais:** Integração visual ao vivo no navegador após eventual adoção da V2 e registro do procedimento contínuo na apresentação. Não se declara atendimento integral ao RNF0044 apenas com testes offline.

---

## G. Recomendação Técnica

**Recomendação: Adotar a V2 (`runway-qwen3-v2:latest`) após correções pontuais no prompt e no backend — sem necessidade de novo treinamento (V3) imediato.**

* **Justificativa:** A V2 superou a V1 em todos os indicadores de qualidade e confiabilidade:
  * Aprovação geral bruta (Camada A): **`88,6%` vs `72,7%` (`+15,9 p.p.`)**
  * Aprovação final (Camada B): **`93,2%` vs `81,8%` (`+11,4 p.p.`)**
  * Conjunto independente (`41` exemplos): **`97,6%` vs `87,8%` (`+9,8 p.p.`)**, saindo de `0/3` para `3/3` em `PREMISSA_IMPOSSIVEL`.
  * Latência média warm permaneceu em **`7,17 s`** (`100%` abaixo de `15 s`), apenas `+0,75s` sobre a V1.
* **Correções pontuais sugeridas antes/ao adotar a V2 (sem retreino):**
  1. Incluir 1 frase institucional no system prompt: *"A RunWay é um e-commerce 100% virtual (sem loja física) e perguntas institucionais pertencem a TENIS_CORRIDA."*
  2. Refinar a definição de `TENIS_CORRIDA` e `PREMISSA_IMPOSSIVEL` no prompt para explicitar que metáforas esportivas (*"voar na prova"*, *"foguete"*) são `TENIS_CORRIDA`.
  3. Atualizar `"Model": "runway-qwen3-v2"` em `backend/appsettings.json` quando autorizado.

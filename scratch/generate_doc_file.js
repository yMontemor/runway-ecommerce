const fs = require('fs');
const path = require('path');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

const businessTables = dump.tables.filter(t => t !== '__EFMigrationsHistory').sort();

// Group indexes
const indexMap = {};
dump.indexes.forEach(idx => {
  const key = `${idx.table_name}.${idx.index_name}`;
  if (!indexMap[key]) {
    indexMap[key] = {
      table_name: idx.table_name,
      index_name: idx.index_name,
      is_unique: idx.is_unique,
      is_primary: idx.is_primary,
      columns: []
    };
  }
  indexMap[key].columns.push(idx.column_name);
});
const uniqueIndexes = Object.values(indexMap).filter(i => i.is_unique && !i.is_primary);

// Check constraints
const checkMap = {};
dump.checkConstraints.forEach(chk => {
  if (!checkMap[chk.table_name]) checkMap[chk.table_name] = [];
  checkMap[chk.table_name].push(chk);
});

// Group FKs by source table
const fksByTable = {};
dump.foreignKeys.forEach(fk => {
  if (!fksByTable[fk.source_table]) fksByTable[fk.source_table] = [];
  fksByTable[fk.source_table].push(fk);
});

let md = `# Modelagem Atual do Banco de Dados — RunWay E-Commerce

**Projeto:** RunWay — E-commerce Acadêmico Especializado em Tênis de Corrida  
**Disciplina:** Laboratório de Engenharia de Software (LES) — FATEC  
**Stack Tecnológica:** React + TypeScript (Frontend), ASP.NET Core Web API C# (Backend), Entity Framework Core 10, PostgreSQL (\`runway\`)  
**Data da Documentação:** Outubro de 2026  
**Arquivo DBML Gerado:** [\`runway-der-fisico.dbml\`](runway-der-fisico.dbml)  

---

## 1. Objetivo e Escopo da Modelagem

Este documento formaliza o levantamento técnico, a auditoria e a consolidação documental da modelagem física definitiva do banco de dados relacional do **RunWay**.

O objetivo principal é fornecer uma especificação rigorosa, auditada e fiel à implementação real para que alunos, professores e avaliadores da disciplina de LES possam compreender a arquitetura dos dados, os relacionamentos, as regras de integridade e utilizar o código DBML gerado para visualização no [dbdiagram.io](https://dbdiagram.io).

### Fonte de Verdade
- **Instância e Banco de Dados:** PostgreSQL 16+ na base de dados principal \`runway\`, esquema \`public\`.
- **Backend e ORM:** Entity Framework Core 10.0.12 com mapeamento explícito via Fluent API em \`RunWayDbContext.cs\` e modelos em C# no diretório \`backend/Models/\`.
- **Evolução de Esquema:** 8 migrations do EF Core aplicadas sequencialmente e registradas no banco.
- **Princípio de Auditoria:** O banco de dados físico implementado e auditado via metadados de catálogo (\`information_schema\` e \`pg_catalog\`) é a referência mandatória para o DER Físico.

---

## 2. Métricas Gerais Conferidas

A conferência exaustiva dos metadados estruturais do PostgreSQL consolidou os seguintes quantitativos:

| Elemento Estrutural | Quantidade Auditada | Observações e Detalhes |
| :--- | :---: | :--- |
| **Tabelas de Negócio** | **17** | Tabelas que representam entidades de domínio do e-commerce. |
| **Tabelas Técnicas** | **1** | \`__EFMigrationsHistory\` (excluída deliberadamente do DER de negócio). |
| **Total de Tabelas no Banco** | **18** | Totalidade de tabelas físicas no esquema \`public\`. |
| **Colunas de Domínio de Negócio** | **139** | Distribuídas estritamente pelas 17 tabelas de negócio. |
| **Total Geral de Colunas** | **141** | 139 de negócio + 2 colunas técnicas da tabela de migração. |
| **Chaves Primárias (PK)** | **18** | Todas as tabelas de negócio possuem PK simples (\`id integer\` com \`ALWAYS AS IDENTITY\`). |
| **Chaves Estrangeiras (FK)** | **24** | 22 com regra \`ON DELETE RESTRICT\` e 2 com \`ON DELETE CASCADE\`. |
| **Índices de Unicidade (UNIQUE)** | **17** | 15 unicolunares (incluindo 5 em FKs que impõem 1:1) e 2 compostos. |
| **Restrições CHECK Físicas** | **4** | Regras de validação em nível de tabela aplicadas pelo PostgreSQL. |
| **Sequências Ativas** | **3** | \`cliente_codigo_seq\`, \`pedido_codigo_seq\` e \`troca_codigo_seq\` (códigos amigáveis). |
| **Migrations Aplicadas** | **8** | Todas sincronizadas entre o repositório e o histórico do banco. |

### Quantitativo Exato de Colunas por Tabela

\`\`\`
1. BANDEIRA            :  3 colunas
2. CARRINHO            :  5 colunas
3. CARTAO              :  8 colunas
4. CLIENTE             : 10 colunas
5. CUPOM               :  5 colunas
6. ENDERECO            : 17 colunas
7. ESTOQUE             :  3 colunas
8. ITEM_CARRINHO       :  5 colunas
9. ITEM_PEDIDO         :  5 colunas
10. ITEM_TROCA          :  7 colunas
11. LOG_AUDITORIA       :  7 colunas
12. PAGAMENTO_PEDIDO    :  9 colunas
13. PEDIDO              : 20 colunas
14. PRODUTO             :  9 colunas
15. PRODUTO_VARIACAO    :  4 colunas
16. TELEFONE            :  5 colunas
17. TROCA               : 17 colunas
------------------------------------
TOTAL DE NEGÓCIO       : 139 colunas
+ __EFMigrationsHistory:   2 colunas
TOTAL NO POSTGRESQL    : 141 colunas
\`\`\`

---

## 3. Organização das Entidades por Módulos de Negócio

Para estruturação e visualização limpa no DBML e no dbdiagram.io, as 17 tabelas foram agrupadas em 8 grupos conceituais (\`TableGroup\`):

\`\`\`
                              [ RunWay E-Commerce ]
                                       │
      ┌────────────────────────┬───────┴────────┬────────────────────────┐
      ▼                        ▼                ▼                        ▼
[ Clientes e Cadastros ] [ Pedidos e Vendas ] [ Catálogo e Estoque ] [ Pagamentos e Cartões ]
  • CLIENTE                • PEDIDO             • PRODUTO              • BANDEIRA
  • TELEFONE               • ITEM_PEDIDO        • PRODUTO_VARIACAO     • CARTAO
  • ENDERECO                                    • ESTOQUE              • PAGAMENTO_PEDIDO
      │                        │
      ▼                        ▼                ▼                        ▼
[ Carrinho de Compras ]  [ Trocas e Pós-Venda] [ Cupons e Créditos ]  [ Auditoria Geral ]
  • CARRINHO               • TROCA              • CUPOM                • LOG_AUDITORIA
  • ITEM_CARRINHO          • ITEM_TROCA
\`\`\`

### Detalhamento dos Módulos

### 3.1. Módulo Clientes e Cadastros (\`ClientesECadastros\`)
- **\`CLIENTE\`**: Entidade central dos consumidores. Contém dados de identificação (\`codigo\`, \`nome\`, \`cpf\`, \`email\`, \`genero\`, \`dt_nasc\`), senha criptografada (\`senha_hash\`), ranking de pontuação (\`ranking\`, default 1) e flag de ativação (\`ativo\`).
- **\`TELEFONE\`**: Registro de contato telefônico (\`ddd\`, \`numero\`, \`tipo\`). Vincula-se a \`CLIENTE\` via relação 1:1 física estabelecida pela restrição \`uq_telefone_cliente\` sobre \`cliente_id\`.
- **\`ENDERECO\`**: Múltiplos endereços por cliente (\`tipo_residencia\`, \`tipo_logradouro\`, \`logradouro\`, \`numero\`, \`complemento\`, \`bairro\`, \`cep\`, \`cidade\`, \`estado\`, \`pais\`, \`observacoes\`). Possui flags booleanas independentes (\`residencial\`, \`entrega\`, \`cobranca\`) para qualificar as finalidades do endereço.

### 3.2. Módulo Catálogo e Estoque (\`CatalogoEEstoque\`)
- **\`PRODUTO\`**: Entidade mestre dos tênis de corrida. Armazena especificações que independem do tamanho físico: \`codigo\` único, \`nome\`, \`marca\`, \`categoria\` funcional de corrida, \`preco\` base de venda, \`descricao\` detalhada, \`imagem_url\` e status \`ativo\`.
- **\`PRODUTO_VARIACAO\`**: Representa a grade numérica do calçado (SKU por tamanho). Cada linha associa o modelo ao seu \`tamanho\` numérico brasileiro (ex: 39, 40, 41) e status \`ativo\`. Possui índice de unicidade composto \`uq_produto_variacao_tamanho\` em \`(produto_id, tamanho)\`.
- **\`ESTOQUE\`**: Controle quantitativo de pares em estoque físico (\`quantidade\`). Relaciona-se de forma estrita 1:1 com \`PRODUTO_VARIACAO\` através de \`uq_estoque_produto_variacao\` sobre \`produto_variacao_id\`. Contém restrição CHECK \`chk_estoque_quantidade_nao_negativa\` (\`quantidade >= 0\`).

### 3.3. Módulo Carrinho de Compras (\`CarrinhoDeCompras\`)
- **\`CARRINHO\`**: Carrinho de compras persistente associado ao cliente logado (\`cliente_id\` com restrição UNIQUE). Controla o ciclo de vida da sessão (\`dt_criacao\`, \`dt_atualizacao\`, \`dt_expiracao\`). Contém restrição CHECK \`chk_carrinho_datas\` (\`dt_expiracao >= dt_criacao\`).
- **\`ITEM_CARRINHO\`**: Entidade associativa que vincula o carrinho às variações de tênis selecionadas, registrando a \`quantidade\` e \`dt_adicionado\`. Possui unicidade composta \`uq_item_carrinho_variacao\` sobre \`(carrinho_id, produto_variacao_id)\` e restrição CHECK \`chk_item_carrinho_quantidade\` (\`quantidade > 0\`). Exclusão em cascata (\`CASCADE\`) ao remover o carrinho.

### 3.4. Módulo Pedidos e Vendas (\`PedidosEVendas\`)
- **\`PEDIDO\`**: Entidade transacional central que formaliza a venda. Registra \`codigo\` único, data (\`dt_pedido\`), status do fluxo (\`status\`, default 'EM PROCESSAMENTO'), valores contábeis (\`subtotal\`, \`valor_frete\`, \`valor_total\`), vínculos com \`cliente_id\` e \`endereco_entrega_id\` (opcional). Além disso, armazena um snapshot imutável e completo do endereço no momento da entrega (\`entrega_logradouro\`, \`entrega_numero\`, \`entrega_cep\`, \`entrega_bairro\`, \`entrega_cidade\`, \`entrega_estado\`, etc.).
- **\`ITEM_PEDIDO\`**: Itens comercializados no pedido. Registra \`pedido_id\`, \`produto_variacao_id\`, \`quantidade\` e o preço unitário histórico congelado (\`preco_unitario\`).

### 3.5. Módulo Pagamentos e Cartões (\`PagamentosECartoes\`)
- **\`BANDEIRA\`**: Tabela de lookup com as bandeiras aceitas (ex: Visa, Mastercard, Elo, Amex).
- **\`CARTAO\`**: Cartão de crédito salvo pelo cliente para compras futuras. Armazena \`numero_cartao\` (mascarado/tokenizado), \`nome_impresso\`, \`dt_validade\`, \`cvv\` e indicação de cartão \`preferencial\`.
- **\`PAGAMENTO_PEDIDO\`**: Discrimina as parcelas e amortizações financeiras de um pedido. Permite múltiplos meios de pagamento por pedido. Possui 9 colunas e implementa regras de exclusão mútua através da restrição CHECK \`chk_pagamento_origem\`.

### 3.6. Módulo Cupons e Créditos (\`Cupons\`)
- **\`CUPOM\`**: Gerencia cupons de desconto. Possui \`codigo\` único, \`tipo\` ('PROMOCIONAL' ou 'TROCA') e \`valor\`. A coluna \`cliente_id\` é anulável (NULL para cupons promocionais abertos a qualquer cliente; preenchida para cupons de troca vinculados nominalmente a um cliente).

### 3.7. Módulo Trocas e Devoluções (\`TrocasEDevolucoes\`)
- **\`TROCA\`**: Orquestra solicitações de pós-venda. Armazena \`codigo\` único, vínculo com \`pedido_id\` e \`cliente_id\`, \`status\` (default 'EM TROCA'), \`tipo\` (default 'PARCIAL'), \`motivo\`, \`valor_total\`, timestamps de auditoria e aprovação (\`dt_solicitacao\`, \`dt_autorizacao\`, \`admin_autorizacao\`, \`dt_recebimento\`, \`admin_recebimento\`), indicação de reentrada em estoque (\`retornou_ao_estoque\`), mensagem ao cliente (\`notificacao_cliente\`) e chave estrangeira para o \`cupom_id\` gerado.
- **\`ITEM_TROCA\`**: Linhas de produtos submetidas à troca. Aponta para \`troca_id\` (com exclusão em cascata), \`item_pedido_id\` de origem, \`produto_variacao_id\`, \`quantidade\`, \`preco_unitario\` e \`subtotal\`.

### 3.8. Módulo Auditoria (\`Auditoria\`)
- **\`LOG_AUDITORIA\`**: Tabela isolada para conformidade e rastreabilidade (requisito clássico da disciplina de LES). Registra \`id\` (bigint), nome da \`entidade\`, identificador textual do registro (\`registro_id\`), tipo de operação (\`operacao\`: INSERT, UPDATE, DELETE), dados detalhados antes/depois no formato \`dados_alterados\` (jsonb), timestamp com fuso (\`dt_hora\`) e o usuário responsável (\`usuario_responsavel\`). Não possui chaves estrangeiras físicas para preservar o histórico mesmo se registros forem removidos do sistema.

---

## 4. Matriz Completa de Relacionamentos (24 Chaves Estrangeiras)

A tabela abaixo detalha com máxima precisão relacional todas as 24 chaves estrangeiras presentes no banco físico do RunWay:

| # | Origem (Filho) | Coluna FK | Destino (Pai) | Coluna PK | Cardinalidade Física Real | Nulidade FK | Regra ON DELETE | Interpretação no Domínio RunWay |
|---|----------------|-----------|---------------|-----------|:-------------------------:|:-----------:|:---------------:|---------------------------------|
| 1 | \`CARRINHO\` | \`cliente_id\` | \`CLIENTE\` | \`id\` | **1:1** *(1 para 0..1)* | **NOT NULL** | RESTRICT | Um cliente possui no máximo 1 carrinho ativo. Restrição \`uq_carrinho_cliente\`. |
| 2 | \`CARTAO\` | \`bandeira_id\` | \`BANDEIRA\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Uma bandeira homologada é referenciada por múltiplos cartões cadastrados. |
| 3 | \`CARTAO\` | \`cliente_id\` | \`CLIENTE\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Um cliente pode manter múltiplos cartões de crédito em sua carteira digital. |
| 4 | \`CUPOM\` | \`cliente_id\` | \`CLIENTE\` | \`id\` | **1:N** *(0..1 para 0..N)* | NULL (Opcional) | RESTRICT | Cupons promocionais são públicos (\`cliente_id IS NULL\`); cupons de troca são vinculados a um cliente. |
| 5 | \`ENDERECO\` | \`cliente_id\` | \`CLIENTE\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Um cliente possui múltiplos endereços cadastrados (residência, entrega, cobrança). |
| 6 | \`ESTOQUE\` | \`produto_variacao_id\` | \`PRODUTO_VARIACAO\` | \`id\` | **1:1** *(1 para 0..1)* | **NOT NULL** | RESTRICT | Cada numeração/SKU de calçado possui exatamente 1 registro de saldo físico (\`uq_estoque_produto_variacao\`). |
| 7 | \`ITEM_CARRINHO\` | \`carrinho_id\` | \`CARRINHO\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | **CASCADE** | Um carrinho contém linhas de produtos. Exclusão do carrinho remove os itens em cascata. |
| 8 | \`ITEM_CARRINHO\` | \`produto_variacao_id\` | \`PRODUTO_VARIACAO\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Associa a linha do carrinho ao tamanho físico do tênis. Par \`(carrinho_id, variacao_id)\` é único. |
| 9 | \`ITEM_PEDIDO\` | \`pedido_id\` | \`PEDIDO\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Um pedido faturado congrega 1 ou mais linhas de itens vendidos. |
| 10 | \`ITEM_PEDIDO\` | \`produto_variacao_id\` | \`PRODUTO_VARIACAO\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Vínculo relacional entre o item faturado e a numeração do tênis. |
| 11 | \`ITEM_TROCA\` | \`item_pedido_id\` | \`ITEM_PEDIDO\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Identifica a linha exata do pedido original que é objeto da devolução. |
| 12 | \`ITEM_TROCA\` | \`produto_variacao_id\` | \`PRODUTO_VARIACAO\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Identifica qual variação/tamanho físico do tênis está sendo trocado. |
| 13 | \`ITEM_TROCA\` | \`troca_id\` | \`TROCA\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | **CASCADE** | Processo de troca engloba linhas de itens. Deleção da troca remove itens em cascata. |
| 14 | \`PAGAMENTO_PEDIDO\` | \`bandeira_id\` | \`BANDEIRA\` | \`id\` | **1:N** *(0..1 para 0..N)* | NULL (Opcional) | RESTRICT | Informa a bandeira quando o pagamento é feito por cartão avulso (não salvo na carteira). |
| 15 | \`PAGAMENTO_PEDIDO\` | \`cartao_id\` | \`CARTAO\` | \`id\` | **1:N** *(0..1 para 0..N)* | NULL (Opcional) | RESTRICT | Referencia o cartão salvo do cliente quando utilizado para quitar o pedido. |
| 16 | \`PAGAMENTO_PEDIDO\` | \`cupom_id\` | \`CUPOM\` | \`id\` | **1:1** *(0..1 para 0..1)* | NULL (Opcional) | RESTRICT | Cupom aplicado como meio de quitação. Restrição UNIQUE \`uq_pagamento_pedido_cupom_troca\` garante uso único. |
| 17 | \`PAGAMENTO_PEDIDO\` | \`pedido_id\` | \`PEDIDO\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Um pedido pode ser amortizado por múltiplos pagamentos (múltiplos cartões ou cupom + cartão). |
| 18 | \`PEDIDO\` | \`cliente_id\` | \`CLIENTE\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Um cliente realiza compras ao longo de sua jornada na plataforma. |
| 19 | \`PEDIDO\` | \`endereco_entrega_id\` | \`ENDERECO\` | \`id\` | **1:N** *(0..1 para 0..N)* | NULL (Opcional) | RESTRICT | Ponte relacional com o endereço de entrega (o pedido também possui snapshot imutável embutido). |
| 20 | \`PRODUTO_VARIACAO\` | \`produto_id\` | \`PRODUTO\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Um modelo de tênis congrega múltiplas opções na grade de numeração. Par \`(produto_id, tamanho)\` é único. |
| 21 | \`TELEFONE\` | \`cliente_id\` | \`CLIENTE\` | \`id\` | **1:1** *(1 para 0..1)* | **NOT NULL** | RESTRICT | Relação 1:1 imposta pela restrição UNIQUE \`uq_telefone_cliente\` sobre a coluna \`cliente_id\`. |
| 22 | \`TROCA\` | \`cliente_id\` | \`CLIENTE\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | O cliente é o titular que solicita a devolução ou troca da compra. |
| 23 | \`TROCA\` | \`cupom_id\` | \`CUPOM\` | \`id\` | **1:1** *(0..1 para 0..1)* | NULL (Opcional) | RESTRICT | Cupom de troca gerado como ressarcimento ao concluir a devolução. Restrição UNIQUE \`IX_TROCA_cupom_id\`. |
| 24 | \`TROCA\` | \`pedido_id\` | \`PEDIDO\` | \`id\` | **1:N** *(1 para 0..N)* | **NOT NULL** | RESTRICT | Protocolo de troca associado formalmente ao pedido de compra original. |

---

## 5. Decisões de Modelagem Relevantes

Durante o desenvolvimento do RunWay, foram adotadas decisões arquiteturais específicas para balancear o rigor técnico exigido na disciplina de LES com a estabilidade de um protótipo transacional:

### 5.1. Snapshot Histórico de Entrega embutido em \`PEDIDO\`
- **Decisão:** Além de manter a FK \`endereco_entrega_id\` (anulável) apontando para a tabela \`ENDERECO\`, a tabela \`PEDIDO\` duplica os dados textuais da entrega no momento do fechamento da compra (\`entrega_logradouro\`, \`entrega_numero\`, \`entrega_bairro\`, \`entrega_cep\`, \`entrega_cidade\`, \`entrega_estado\`, \`entrega_pais\`, etc.).
- **Justificativa:** Garantir a **imutabilidade fiscal e logística**. Se o cliente mudar de residência ou editar seu endereço cadastrado no futuro, os pedidos anteriores continuam exibindo fidedignamente o local para onde os tênis foram despachados, sem risco de corrupção histórica.

### 5.2. Polimorfismo de Pagamento com Validação Rígida via CHECK
- **Decisão:** A tabela \`PAGAMENTO_PEDIDO\` acomoda pagamentos com cartão salvo na carteira, cartão digitado de forma avulsa ou cupons (promocionais ou de troca), com integridade garantida pela restrição CHECK \`chk_pagamento_origem\`.
- **Regras Impostas no Banco:**
  1. Se cartão salvo: \`cartao_id\` obrigatório; dados avulsos e cupom devem ser nulos.
  2. Se cartão avulso: \`bandeira_id\`, \`cartao_ultimos_digitos\` e \`cartao_nome_impresso\` obrigatórios; \`cartao_id\` e cupom devem ser nulos.
  3. Se cupom: \`cupom_id\` obrigatório; todos os campos de cartão devem ser nulos.

### 5.3. Exclusões em Cascata Restritas e Proteção de Dados
- **Decisão:** Apenas 2 relacionamentos possuem \`ON DELETE CASCADE\`:
  - \`ITEM_CARRINHO -> CARRINHO\`
  - \`ITEM_TROCA -> TROCA\`
- **Justificativa:** Carrinhos e solicitações de troca são cabeçalhos que agregam itens dependentes de ciclo de vida unificado. Todas as outras 22 chaves estrangeiras utilizam \`ON DELETE RESTRICT\`, impedindo a deleção de clientes com compras, de produtos faturados ou de endereços associados a pedidos.

---

## 6. Pontos de Atenção e Divergências Conhecidas

Esta seção registra pontos identificados na auditoria que devem ser de conhecimento da equipe e do professor, documentando a realidade da implementação física:

### 6.1. \`PRODUTO.categoria\` como Atributo Textual Único (Divergência RN0012)
- **Implementação Real:** Na tabela \`PRODUTO\`, a categoria é armazenada como uma coluna textual simples: \`categoria character varying(50)\` (valores como *Amortecimento*, *Performance*, *Trilha*, *Competição*, *Estabilidade*).
- **Divergência com DRS (RN0012):** O requisito original previa que um produto pudesse pertencer a múltiplas categorias (o que demandaria uma modelagem N:N com tabela associativa \`PRODUTO_CATEGORIA\`).
- **Contexto:** A modelagem com atributo escalar facilitou consultas analíticas e agregações financeiras para a tela de Análise Gerencial. Para fins acadêmicos, a simplificação atendeu ao protótipo, mas deve ser mencionada como divergência em relação ao DRS original.

### 6.2. Armazenamento de CVV em \`CARTAO.cvv\` (Risco de Segurança / PCI-DSS)
- **Implementação Real:** A tabela \`CARTAO\` possui a coluna física \`cvv character varying(4)\` preenchida em texto claro.
- **Ponto de Atenção:** Na indústria de pagamentos (padrão PCI-DSS), o código verificador de segurança (CVV/CVC) **jamais** pode ser persistido em banco de dados após a autorização da transação. Trata-se de uma concessão acadêmica do protótipo RunWay para demonstrar preenchimento automático no checkout simulado. Em uma aplicação comercial real, esta coluna deve ser eliminada e o pagamento integrado via gateway seguro/tokenização.

### 6.3. Ausência de Autenticação Obrigatória / Tabela de Usuários
- **Implementação Real:** Não existem tabelas como \`USUARIO\`, \`PERFIL\` ou \`ROLE\` no banco de dados.
- **Contexto:** Em conformidade com a orientação explícita do professor para a disciplina, a autenticação formal e login foram dispensados no protótipo acadêmico. O RunWay opera com uma alternância demonstrativa de perfis (Cliente ativo vs Administrador) controlada no frontend React.

### 6.4. Cardinalidades 1:1 Impostas por Restrições de Unicidade
- Na leitura de chaves estrangeiras, a presença de uma FK isolada apenas indica dependência. A cardinalidade 1:1 é estabelecida formalmente no PostgreSQL por índices de unicidade:
  1. \`TELEFONE.cliente_id\` (\`uq_telefone_cliente\`): Restringe cada cliente a no máximo um telefone cadastrado.
  2. \`CARRINHO.cliente_id\` (\`uq_carrinho_cliente\`): Cada cliente possui no máximo um carrinho persistente.
  3. \`ESTOQUE.produto_variacao_id\` (\`uq_estoque_produto_variacao\`): Cada variação possui um único registro de estoque.
  4. \`TROCA.cupom_id\` (\`IX_TROCA_cupom_id\`): Cada troca concluída gera no máximo um cupom exclusivo.
  5. \`PAGAMENTO_PEDIDO.cupom_id\` (\`uq_pagamento_pedido_cupom_troca\`): Cada cupom de troca só pode ser utilizado para quitar uma única transação de pedido.

### 6.5. Desacoplamento da Tabela \`LOG_AUDITORIA\`
- A tabela \`LOG_AUDITORIA\` possui colunas estruturadas para gravação de histórico com dados em formato JSONB (\`dados_alterados\`), mas **não possui chaves estrangeiras físicas**.
- **Vantagem Arquitetural:** Permite que trilhas de auditoria sobrevivam a qualquer ciclo de vida dos registros de negócio, permitindo auditar até mesmo exclusões de clientes ou pedidos sem quebrar restrições de integridade referencial.

### 6.6. Exclusão da Tabela Técnica \`__EFMigrationsHistory\`
- O banco de dados físico contém 18 tabelas, sendo 17 de negócio e 1 tabela técnica gerenciada pelo ORM Entity Framework Core (\`__EFMigrationsHistory\`, com as colunas \`MigrationId\` e \`ProductVersion\`).
- Essa tabela técnica foi deliberadamente omitida do arquivo DBML e dos diagramas DER de negócio para focar estritamente nas regras e fluxos de domínio do e-commerce.

---

## 7. Instruções para Importar o DBML no dbdiagram.io

O arquivo DBML gerado em [\`runway-der-fisico.dbml\`](runway-der-fisico.dbml) está totalmente pronto e formatado segundo o padrão do **dbdiagram.io**.

Para visualizar, editar e exportar o DER:

1. Acesse o site oficial: [https://dbdiagram.io](https://dbdiagram.io).
2. Clique em **Create your diagram** (ou faça login com sua conta).
3. No painel de código à esquerda, apague qualquer conteúdo padrão demonstrativo.
4. Abra o arquivo [\`runway-der-fisico.dbml\`](runway-der-fisico.dbml), copie todo o seu conteúdo e cole no painel do dbdiagram.io.
5. O diagrama será renderizado instantaneamente no painel visual à direita, com:
   - Todas as 17 tabelas de negócio e seus tipos de dados.
   - As 24 conexões relacionais com os símbolos de cardinalidade corretos (\`>\` para 1:N e \`-\` para 1:1).
   - O agrupamento visual em caixas de módulos coloridas através dos 8 blocos \`TableGroup\`.
6. Para exportar para entrega ao professor:
   - Clique em **Export** no canto superior direito.
   - Escolha **Export to PDF** (vetorial em alta definição) ou **Export to PNG**.
`;

const docPath = 'docs/modelagem/runway-modelagem-atual.md';
const fullDocPath = path.join(process.cwd(), docPath);
fs.writeFileSync(fullDocPath, md, 'utf8');
console.log('Documentation successfully written to:', fullDocPath);
console.log('Total characters:', md.length);

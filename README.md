# RunWay — E-Commerce de Tênis de Corrida

## 1. Apresentação

O **RunWay** é uma aplicação web de comércio eletrônico especializada exclusivamente na comercialização de tênis de corrida, desenvolvida como projeto acadêmico individual para a disciplina de **Laboratório de Engenharia de Software (LES)** da **FATEC Mogi das Cruzes** (2º semestre de 2026).

### Escopo e Principais Funcionalidades
- **Catálogo de Tênis de Corrida:** listagem e consulta de 20 modelos distribuídos em 5 categorias (*Treino Diário*, *Competição*, *Longa Distância*, *Velocidade* e *Trail*), com variações de numeração e controle de estoque.
- **Gestão de Clientes:** cadastro completo, alteração cadastral, alteração exclusiva de senha, inativação lógica, múltiplos endereços (residencial, entrega e cobrança) e múltiplos cartões de crédito com definição de preferencial.
- **Carrinho e Reserva Temporária:** adição, edição e remoção de itens com bloqueio temporário de estoque (20 minutos, com aviso 5 minutos antes da expiração).
- **Checkout e Pagamentos:** cálculo de frete por UF e quantidade, aplicação de cupons promocionais e cupons de troca, pagamento combinado com múltiplos cartões (mínimo R$ 10,00 por cartão, exceto residual pós-cupom) e criação de pedido com status inicial `EM PROCESSAMENTO`.
- **Gestão Administrativa de Pedidos e Trocas:** aprovação/reprovação de pagamento com baixa definitiva de estoque, despacho (`EM TRANSPORTE`), entrega (`ENTREGUE`), solicitação de troca parcial/total pelo cliente, aprovação ou recusa administrativa com motivo, confirmação de recebimento com opção de reentrada em estoque e geração automática de cupom de troca.
- **Análise Gerencial de Vendas:** gráfico de linhas por período (1 a 24 meses) e categoria, considerando exclusivamente pedidos com status `ENTREGUE` (adaptação da `RN0074` adotada na Entrega 6; na redação original do DRS, a regra previa também `APROVADA` e `EM TRANSPORTE`), com tooltip interativo e exportação para planilha CSV compatível com Excel (`RF0058`).
- **Chatbot com IA Generativa:** assistente integrado a modelo LLM local para recomendação personalizada de tênis do catálogo, utilizando preferências, histórico de compras e avaliação útil/não útil.

---

## 2. Tecnologias

| Camada | Tecnologia | Versão confirmada no projeto | Observação |
|---|---|---|---|
| **Frontend** | React, TypeScript, Vite, React Router DOM | React `^19.2.8`, TypeScript `~6.0.2`, Vite `^8.2.0`, React Router `^7.18.2` | Definido em `frontend/package.json` |
| **Backend** | C# / ASP.NET Core Web API | .NET `10.0` (`net10.0`), `Microsoft.AspNetCore.OpenApi 10.0.11` | Definido em `backend/RunWay.Api.csproj` |
| **Banco de Dados** | PostgreSQL | PostgreSQL `16` (mínimo recomendado: `14+`) | Testado localmente em PostgreSQL 16 |
| **ORM / Persistência** | Entity Framework Core + Npgsql | `EF Core Design 10.0.12`, `Npgsql.EntityFrameworkCore.PostgreSQL 10.0.3` | Mapeamento relacional e migrations |
| **Gráfico de Análise** | SVG nativo (React) | — | Implementação própria em `AdminAnalytics.tsx` (sem biblioteca externa) |
| **IA Generativa** | Ollama + Modelo Qwen3 personalizado | Ollama `0.40.16`, modelo `runway-qwen3-v2` (base `Qwen/Qwen3-1.7B`, QLoRA `Q4_K_M`) | Integrado via HTTP pelo backend (`OllamaClient.cs`) |
| **Testes E2E** | Cypress | Cypress `^16.1.0` | Suítes em `cypress/e2e/` |

---

## 3. Arquitetura

O sistema segue arquitetura cliente-servidor em camadas com separação de responsabilidades:

```text
runway-ecommerce/
├── backend/
│   ├── Controllers/      # Endpoints REST (Clientes, Produtos, Carrinho, Frete, Pagamento, Pedidos, Trocas, Cupons, Analise, Chatbot)
│   ├── Services/         # Regras de negócio, validações, cálculos e auditoria (RNF0012)
│   ├── Models/           # Entidades de domínio mapeadas pelo EF Core
│   ├── DTOs/             # Contratos de entrada e saída da API
│   ├── Data/             # RunWayDbContext (acesso exclusivo ao PostgreSQL)
│   ├── Integrations/     # OllamaClient (comunicação HTTP com a IA local)
│   ├── Migrations/       # Migrations e seeds iniciais de domínio/catálogo
│   └── Program.cs        # Injeção de dependência, CORS e health check (/api/health)
├── frontend/
│   ├── src/pages/        # Telas (Home, Catalog, ProductDetail, Cart, Checkout, CustomerArea, Admin)
│   ├── src/components/   # Componentes reutilizáveis (Header, Modal, Chatbot, ProductCard, etc.)
│   ├── src/services/     # Clientes HTTP para consumo exclusivo da API REST
│   └── src/store/        # AppContext (estado global e alternância demonstrativa Cliente/Admin)
├── database/
│   ├── create.sql        # Criação completa da estrutura e tabelas de domínio
│   └── seed.sql          # Carga fictícia para demonstração e análise gerencial
├── scripts/
│   └── ollama/           # Modelfile.v2 e instruções do modelo personalizado
└── cypress/              # Testes E2E automatizados
```

- **Separação de responsabilidades:** O frontend não acessa o banco de dados nem o Ollama diretamente; toda regra de negócio e persistência é processada pelo backend ASP.NET Core.

---

## 4. Pré-requisitos

Versões verificadas no ambiente de desenvolvimento (mínimos recomendados entre parênteses):

- **Git:** cliente Git para clonar o repositório
- **.NET SDK:** `10.0.400` (mínimo recomendado: `.NET 10.0+`, exigido pelo `net10.0`)
- **Ferramenta CLI `dotnet-ef`:** `10.0.12` (compatível com `Microsoft.EntityFrameworkCore.Design 10.0.12`; necessária apenas caso utilize *migrations* via CLI ou para preparar o banco de testes `runway_test`):
  ```powershell
  dotnet tool install --global dotnet-ef --version 10.0.12
  ```
- **Node.js:** `v24.19.0` (mínimo recomendado para Vite 8: `20.19+` ou `22.12+`) e **npm** `11.17.0` (`10.x+`)
- **PostgreSQL:** `16` (mínimo recomendado: `14+`) em execução na porta `5432`, com o cliente `psql` disponível no `PATH`
- **Ollama:** `0.40.16` (mínimo recomendado: `0.6+`) para execução local do modelo de IA do chatbot

---

## 5. Instalação do Projeto

Execute os comandos abaixo na ordem indicada:

```powershell
# 1. Clonar o repositório e acessar a pasta do projeto
git clone https://github.com/yMontemor/runway-ecommerce.git
cd runway-ecommerce

# 2. Instalar dependências da raiz (Cypress e driver pg para scripts)
npm install

# 3. Instalar dependências do frontend
npm install --prefix frontend

# 4. Restaurar dependências do backend
dotnet restore backend/RunWay.Api.csproj
```

### Configuração das Variáveis de Ambiente

1. **Backend:** consulte [backend/appsettings.Example.json](backend/appsettings.Example.json). Configure a *connection string* `RunWayDatabase` usando **User Secrets** (recomendado em desenvolvimento) ou variável de ambiente:
   ```powershell
   # Opção A: User Secrets (persistido fora do repositório)
   dotnet user-secrets --project backend set "ConnectionStrings:RunWayDatabase" "Host=localhost;Port=5432;Database=runway;Username=postgres;Password=SUA_SENHA"

   # Opção B: Variável de ambiente na sessão do terminal
   $env:ConnectionStrings__RunWayDatabase = "Host=localhost;Port=5432;Database=runway;Username=postgres;Password=SUA_SENHA"
   ```
2. **Frontend:** copie `frontend/.env.example` para `frontend/.env` caso deseje sobrescrever a URL padrão (`http://localhost:5035`). Para testes automatizados, utilize `frontend/.env.testing` com `VITE_API_URL=http://localhost:5036` (consulte [.env.testing.example](.env.testing.example)).

---

## 6. Banco de Dados

### Opção Recomendada: Scripts SQL (`create.sql` e `seed.sql`)

1. Crie um banco vazio no PostgreSQL:
   ```sql
   CREATE DATABASE runway;
   ```
2. Execute o script de criação da estrutura:
   ```powershell
   psql -U postgres -d runway -f database/create.sql
   ```
3. Execute o script de carga de dados fictícios:
   ```powershell
   psql -U postgres -d runway -f database/seed.sql
   ```

> **Importante — Não misturar mecanismos de criação:** Utilize **ou** `database/create.sql` **ou** `dotnet ef database update` em um banco novo. O `create.sql` já cria e popula a tabela `"__EFMigrationsHistory"` com todas as 9 *migrations* do projeto, garantindo compatibilidade total com o Entity Framework Core sem conflitos.

### Alternativa via Migrations EF Core
Caso prefira criar o schema via EF Core (sem os dados fictícios de clientes, pedidos históricos e trocas do `seed.sql`), certifique-se de ter a ferramenta `dotnet-ef` (`10.0.12`) instalada e execute:
```powershell
dotnet ef database update --project backend
```

### Dados Fictícios Disponibilizados pelo `seed.sql`
- **Catálogo e Domínio (via `create.sql`):** 5 bandeiras de cartão, 20 tênis de corrida, 145 variações de tamanho e estoque inicial (6 a 22 unidades por variação — suficiente para o cenário de 5 produtos com quantidades 4, 2, 1, 1 e 1).
- **Clientes (`CLI-0001` a `CLI-0005`):** 5 clientes fictícios com telefones, endereços e 7 cartões (sendo `CLI-0001` com 3 cartões cadastrados).
- **Cupons:** 3 promocionais (`RUNWAY10`, `BEMVINDO20`, `MARATONA100`) e 3 de troca (`TROCA-CLI0001-DEMO`, `TROCA-CLI0002-DEMO`, `TROCA-CLI0003-01`).
- **Vendas Históricas (`10/11/2025` a `15/03/2026`):** 12 pedidos (`PED-ANL-0001` a `PED-ANL-0012`) distribuídos nas 5 categorias, considerando exclusivamente pedidos `ENTREGUE` no gráfico (adaptação da `RN0074` adotada na Entrega 6; na redação original do DRS, a regra previa também `APROVADA` e `EM TRANSPORTE`). Os pedidos `PED-ANL-0007` (`APROVADA`) e `PED-ANL-0008` (`EM TRANSPORTE`) permanecem fora do total do gráfico para validação de exclusão e despacho.
- **Pedidos Operacionais e Trocas:** 5 pedidos (`RW-2026-0001` a `RW-2026-0005`) e 3 trocas (`TRC-2026-0001` `TROCADO`, `TRC-2026-0002` `EM TROCA` e `TRC-2026-0003` `TROCA RECUSADA`).

### Disponibilização de Cupom de Troca para Cliente Recém-Cadastrado (Roteiro da Entrega Final)
No roteiro da apresentação, um cliente novo é cadastrado pela interface e utiliza 1 cupom de troca na primeira compra. Após cadastrar o cliente na tela (ex.: código gerado `CLI-0006`), execute no PostgreSQL:
```sql
INSERT INTO "CUPOM" (codigo, tipo, valor, cliente_id)
SELECT 'TROCA-DEMO-NOVOCLIENTE', 'TROCA', 150.00, id
FROM "CLIENTE" WHERE codigo = 'CLI-0006';
```

---

## 7. Inteligência Artificial (Chatbot)

O chatbot utiliza o **Ollama** executando localmente o modelo personalizado **`runway-qwen3-v2`** (fine-tuning QLoRA 4-bit sobre `Qwen/Qwen3-1.7B`, quantização `Q4_K_M`, ~1,11 GB). O arquivo `.gguf` não é versionado no Git devido ao limite de tamanho do GitHub (`.gitignore` ignora `*.gguf`).

1. Instale o Ollama: [https://ollama.com](https://ollama.com)
2. Baixe o arquivo `Qwen3-1.7B-RunWay-V2.Q4_K_M.gguf` disponibilizado oficialmente na **Release v1.0.0** do repositório e salve-o em `scripts/ollama/Qwen3-1.7B-RunWay-V2.Q4_K_M.gguf`:
   - **Release oficial (`v1.0.0`):** https://github.com/yMontemor/runway-ecommerce/releases/tag/v1.0.0
   - **Download direto do modelo (`.gguf`):** https://github.com/yMontemor/runway-ecommerce/releases/download/v1.0.0/Qwen3-1.7B-RunWay-V2.Q4_K_M.gguf
   - **SHA-256 esperado:** `B541BEE9839C52F64695C9461E8849C8E18B4935345D198AB77012713EC1E568`
   - Conferência de integridade no PowerShell: `Get-FileHash scripts/ollama/Qwen3-1.7B-RunWay-V2.Q4_K_M.gguf -Algorithm SHA256`
3. Importe o modelo no Ollama utilizando o `Modelfile.v2` versionado no repositório e retorne à raiz do projeto:
   ```powershell
   cd scripts/ollama
   ollama create runway-qwen3-v2 -f Modelfile.v2
   cd ../..
   ```
4. Verifique se o modelo está disponível:
   ```powershell
   ollama list
   ```
5. O backend já aponta para `http://localhost:11434` e modelo `runway-qwen3-v2` em [backend/appsettings.json](backend/appsettings.json).

### Licença e Avisos de Redistribuição do Modelo (Apache 2.0)
- **Modelo-base:** `Qwen/Qwen3-1.7B`, originalmente distribuído sob a **Licença Apache 2.0** ([scripts/ollama/LICENSE](scripts/ollama/LICENSE) / [https://www.apache.org/licenses/LICENSE-2.0](https://www.apache.org/licenses/LICENSE-2.0)).
- **Modificações realizadas:** ajuste fino supervisado (SFT com QLoRA 4-bit) para recomendação de tênis de corrida do catálogo RunWay e conversão/quantização para o formato GGUF (`Q4_K_M`).
- **Redistribuição:** o arquivo `Qwen3-1.7B-RunWay-V2.Q4_K_M.gguf` publicado na Release `v1.0.0` mantém a aplicabilidade da licença **Apache 2.0** original (cópia integral em [scripts/ollama/LICENSE](scripts/ollama/LICENSE)), preservando os avisos de atribuição ao projeto `Qwen/Qwen3-1.7B`, o registro das modificações aplicadas e a cláusula de distribuição *"AS IS"* (sem garantias).

**Hardware e limitações conhecidas:** Testado 100% em CPU (`Intel Core i5-1235U`, `num_thread=6`), com latência média entre ~7s e ~16s por resposta (máximo observado ~25,8s). Como modelo compacto `1.7B Q4_K_M`, possui limitações conhecidas de generalização em perguntas livres muito distantes do treinamento, mitigadas por validações determinísticas contra o catálogo em `ChatbotService.cs`.

---

## 8. Execução do Sistema

> **Observação:** Os serviços **Ollama**, **Backend** e **Frontend** devem permanecer em execução simultaneamente. Utilize **terminais separados** para cada processo que não estiver rodando em segundo plano.

1. **PostgreSQL:** certifique-se de que o serviço `postgresql-16` esteja ativo na porta `5432`.
2. **Ollama (Terminal 1, caso não esteja ativo em segundo plano):**
   ```powershell
   ollama serve
   ```
3. **Backend (Terminal 2 — porta `5035`, manter aberto):**
   ```powershell
   npm run dev:backend
   ```
   - Health check: `http://localhost:5035/api/health`
4. **Frontend (Terminal 3 — porta `5173`, manter aberto):**
   ```powershell
   npm run dev:frontend
   ```
   - Aplicação web: `http://localhost:5173`

### Acesso às Visões de Cliente e Administrador
Por orientação da disciplina, **não há tela de login/autenticação convencional**:
- **Visão do Cliente:** acesse `http://localhost:5173` e utilize o seletor de cliente no menu superior direito para alternar entre clientes ou acessar `Área do Cliente`.
- **Visão Administrativa:** no menu superior direito, selecione **Painel Administrativo** (rota `/admin`) para gerenciar **Clientes**, **Pedidos**, **Trocas** e **Análise de Vendas**.

---

## 9. Testes Automatizados

Os testes automatizados utilizam **Cypress** sobre um banco isolado **`runway_test`** (porta backend `5036`, frontend `5174`), protegido por travas explícitas em `Program.cs` e `cypress.config.ts` para nunca contaminar o banco principal `runway`.

1. **Configure os arquivos e variáveis de ambiente de teste:**
   - Crie `frontend/.env.testing` com `VITE_API_URL=http://localhost:5036`.
   - Consulte [.env.testing.example](.env.testing.example) para as variáveis de terminal (`PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE=runway_test`, `CYPRESS_BASE_URL`, `CYPRESS_API_URL`).
   - Como as variáveis de sessão do PowerShell não são compartilhadas entre janelas, **configure as variáveis necessárias em cada terminal que delas depende**, especialmente `$env:PGPASSWORD` e `$env:PGDATABASE = "runway_test"` (nos terminais do `dotnet ef`, do `npm run test:backend`, dos scripts de seed e da execução do Cypress).
2. **Crie o banco isolado `runway_test` e aplique as migrations:**
   ```sql
   CREATE DATABASE runway_test;
   ```
   ```powershell
   $env:PGPASSWORD = "SUA_SENHA"
   dotnet ef database update --project backend -- --environment Testing
   ```
3. **Suba o backend de testes (porta `5036`) e popule as massas de teste:**
   ```powershell
   # Terminal 1 (manter aberto)
   npm run test:backend
   ```
   ```powershell
   # Terminal 2 (na raiz do projeto, com o backend 5036 ativo)
   node scripts/seed-runway-test.js http://localhost:5036
   node scripts/seed-massa-analise.js --target=runway_test
   ```
4. **Suba o frontend de testes (porta `5174`):**
   ```powershell
   # Terminal 2 (manter aberto)
   npm run test:frontend
   ```
5. **Execute os testes Cypress (em um novo terminal na raiz do projeto):**
   ```powershell
   # Abrir interface interativa do Cypress
   npm run cy:open

   # Executar suíte específica em modo headless
   npm run cy:run -- --spec "cypress/e2e/analise-gerencial-grafico.cy.ts"

   # Executar todas as suítes
   npm run cy:run
   ```

---

## 10. Deploy (Procedimento Proposto para Publicação)

> **Status:** O projeto está configurado e validado localmente; **ainda não foi publicado em ambiente de nuvem**. As instruções abaixo descrevem o procedimento técnico recomendado para publicação:
>
> **Alerta de Segurança (Controle de Acesso Demonstrativo):** Por dispensa acadêmica da disciplina, a aplicação **não possui autenticação nem autorização convencionais no backend** (a alternância entre Cliente e Administrador é demonstrativa na interface). **Não exponha esta aplicação publicamente na internet** sem implementar autenticação, autorização por perfil (RBAC) e proteção adequada nos endpoints administrativos.

1. **Banco de Dados (PostgreSQL gerenciado ou VPS):** criar o banco, executar `database/create.sql` e `database/seed.sql` e restringir acesso por usuário/senha forte e SSL.
2. **Backend (ASP.NET Core):**
   ```powershell
   dotnet publish backend/RunWay.Api.csproj -c Release -o ./publish/backend
   ```
   - Configurar variáveis de ambiente no servidor:
     - `ASPNETCORE_ENVIRONMENT=Production`
     - `ConnectionStrings__RunWayDatabase=<connection_string_producao>`
     - `Ollama__BaseUrl=<url_do_servidor_ollama>`
   - Atualizar a política de CORS em `backend/Program.cs` (`RunWayFrontendPolicy`) para incluir o domínio público do frontend.
3. **Frontend (React + Vite):**
   - Definir `VITE_API_URL=<url_publica_do_backend>` no build e gerar os arquivos estáticos:
     ```powershell
     npm run build --prefix frontend
     ```
   - Publicar a pasta `frontend/dist/` em servidor web estático (Nginx, Vercel, Netlify ou Cloudflare Pages).
4. **Ollama + Modelo `runway-qwen3-v2`:** hospedar o Ollama em servidor com acesso privado ao backend (mín. 4 GB RAM livre para o modelo `1.7B Q4_K_M`), importando `Modelfile.v2` + `Qwen3-1.7B-RunWay-V2.Q4_K_M.gguf` e garantindo que apenas o backend acesse a porta `11434`.
5. **Segurança:** nunca versionar chaves, senhas reais ou `.env` de produção no repositório.

---

## 11. Solução de Problemas

- **Banco indisponível / falha de conexão:** verifique se o serviço `postgresql-16` está em execução (`localhost:5432`) e se a *connection string* (`User Secrets` ou `ConnectionStrings__RunWayDatabase`) possui usuário e senha corretos.
- **Portas ocupadas (`5035`, `5036`, `5173`, `5174`):** encerre processos anteriores de `dotnet` ou `node/vite` antes de iniciar novamente.
- **Erro de conexão com a API no frontend:** confirme que o backend está ativo em `http://localhost:5035` e que `VITE_API_URL` corresponde à porta correta.
- **Modelo Ollama não encontrado (`runway-qwen3-v2`):** execute `ollama serve` e confirme com `ollama list`. Caso não conste, execute `ollama create runway-qwen3-v2 -f Modelfile.v2` dentro de `scripts/ollama/`.
- **Backend não consegue acessar o Ollama local devido a proxy (`HTTP_PROXY` / `HTTPS_PROXY`):** em ambientes com proxy configurado, o cliente HTTP do .NET pode redirecionar chamadas a `http://localhost:11434` pelo proxy e retornar erro (`403`/`503`). Para evitar o problema sem remover as configurações de proxy necessárias ao ambiente, defina `NO_PROXY` no terminal do backend antes de iniciá-lo:
  ```powershell
  $env:NO_PROXY = "localhost,127.0.0.1"
  ```
- **Erro em testes Cypress (`BLOQUEIO DE SEGURANÇA`):** verifique se `ASPNETCORE_ENVIRONMENT=Testing` e `PGDATABASE=runway_test` estão configurados e se `npm run test:backend` está rodando na porta `5036`.

---

## 12. Registro de Validação Prática de Reprodutibilidade

Em **04/12/2026**, foi realizada uma validação prática de reprodutibilidade das instruções deste `README.md` contemplando: novo `git clone` do repositório em diretório temporário, instalação das dependências (`npm install`, `npm install --prefix frontend` e `dotnet restore`), compilação do frontend e do backend, criação e carga de bancos temporários isolados (via `database/create.sql` + `database/seed.sql` e via `dotnet ef database update`), inicialização da aplicação e verificação da integração com o PostgreSQL e com o Ollama (`runway-qwen3-v2`).

> **Escopo e limitação da validação:** A validação foi executada em **ambiente isolado na mesma máquina de desenvolvimento**, com reaproveitamento de ferramentas já instaladas e caches locais existentes (npm, NuGet, binário do Ollama e arquivo `.gguf` conferido por SHA-256). Portanto, **não equivale a uma instalação realizada em outra máquina por uma pessoa externa sem pré-requisitos ou caches prévios**.

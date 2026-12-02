-- ============================================================================
-- RunWay E-Commerce — Script Oficial de Criação do Banco de Dados (create.sql)
-- SGBD: PostgreSQL 16+
-- Gerado a partir das Migrations do Entity Framework Core (.NET 10 / EF 10.0.12)
--
-- INSTRUÇÕES DE USO:
-- 1. Crie previamente o banco vazio no PostgreSQL:
--      CREATE DATABASE runway;
-- 2. Execute este script conectado ao banco criado:
--      psql -U postgres -d runway -f database/create.sql
-- 3. Em seguida, execute o script de carga:
--      psql -U postgres -d runway -f database/seed.sql
--
-- COMPATIBILIDADE COM MIGRATIONS:
-- - Utilize este script SQL OU dotnet ef database update para inicializar um banco novo.
-- - Este script já cria e popula a tabela "__EFMigrationsHistory" com todas as
--   migrations atuais do projeto, evitando conflitos caso a aplicação/EF Core
--   verifique o histórico posteriormente.
-- ============================================================================
CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL,
    CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId")
);

START TRANSACTION;
CREATE TABLE "BANDEIRA" (
    id integer GENERATED ALWAYS AS IDENTITY,
    nome character varying(30) NOT NULL,
    ativo boolean NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_bandeira PRIMARY KEY (id)
);

CREATE TABLE "CLIENTE" (
    id integer GENERATED ALWAYS AS IDENTITY,
    codigo character varying(20) NOT NULL,
    nome character varying(150) NOT NULL,
    email character varying(255) NOT NULL,
    cpf character varying(11) NOT NULL,
    genero character varying(30) NOT NULL,
    dt_nasc date NOT NULL,
    senha_hash character varying(255) NOT NULL,
    ranking integer NOT NULL DEFAULT 1,
    ativo boolean NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_cliente PRIMARY KEY (id)
);

CREATE TABLE "LOG_AUDITORIA" (
    id bigint GENERATED ALWAYS AS IDENTITY,
    entidade character varying(50) NOT NULL,
    registro_id character varying(50) NOT NULL,
    operacao character varying(20) NOT NULL,
    dados_alterados jsonb NOT NULL,
    dt_hora timestamp with time zone NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    usuario_responsavel character varying(100) NOT NULL,
    CONSTRAINT pk_log_auditoria PRIMARY KEY (id)
);

CREATE TABLE "CARTAO" (
    id integer GENERATED ALWAYS AS IDENTITY,
    cliente_id integer NOT NULL,
    bandeira_id integer NOT NULL,
    numero_cartao character varying(20) NOT NULL,
    nome_impresso character varying(100) NOT NULL,
    dt_validade character varying(7) NOT NULL,
    cvv character varying(4) NOT NULL,
    preferencial boolean NOT NULL DEFAULT FALSE,
    CONSTRAINT pk_cartao PRIMARY KEY (id),
    CONSTRAINT fk_cartao_bandeira FOREIGN KEY (bandeira_id) REFERENCES "BANDEIRA" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_cartao_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT
);

CREATE TABLE "ENDERECO" (
    id integer GENERATED ALWAYS AS IDENTITY,
    cliente_id integer NOT NULL,
    nome character varying(80) NOT NULL,
    tipo_residencia character varying(30) NOT NULL,
    tipo_logradouro character varying(30) NOT NULL,
    logradouro character varying(150) NOT NULL,
    numero character varying(20) NOT NULL,
    complemento character varying(100),
    bairro character varying(100) NOT NULL,
    cep character varying(8) NOT NULL,
    cidade character varying(100) NOT NULL,
    estado character varying(50) NOT NULL,
    pais character varying(60) NOT NULL,
    observacoes character varying(255),
    residencial boolean NOT NULL DEFAULT FALSE,
    entrega boolean NOT NULL DEFAULT FALSE,
    cobranca boolean NOT NULL DEFAULT FALSE,
    CONSTRAINT pk_endereco PRIMARY KEY (id),
    CONSTRAINT fk_endereco_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT
);

CREATE TABLE "TELEFONE" (
    id integer GENERATED ALWAYS AS IDENTITY,
    cliente_id integer NOT NULL,
    tipo character varying(20) NOT NULL,
    ddd character varying(2) NOT NULL,
    numero character varying(9) NOT NULL,
    CONSTRAINT pk_telefone PRIMARY KEY (id),
    CONSTRAINT fk_telefone_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT
);

CREATE UNIQUE INDEX uq_bandeira_nome ON "BANDEIRA" (nome);

CREATE INDEX "IX_CARTAO_bandeira_id" ON "CARTAO" (bandeira_id);

CREATE INDEX "IX_CARTAO_cliente_id" ON "CARTAO" (cliente_id);

CREATE UNIQUE INDEX uq_cliente_codigo ON "CLIENTE" (codigo);

CREATE UNIQUE INDEX uq_cliente_cpf ON "CLIENTE" (cpf);

CREATE UNIQUE INDEX uq_cliente_email ON "CLIENTE" (email);

CREATE INDEX "IX_ENDERECO_cliente_id" ON "ENDERECO" (cliente_id);

CREATE UNIQUE INDEX uq_telefone_cliente ON "TELEFONE" (cliente_id);

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20260918114614_InitialCreate', '10.0.12');

COMMIT;

START TRANSACTION;
CREATE SEQUENCE cliente_codigo_seq START WITH 1 INCREMENT BY 1 NO CYCLE;

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20260918122136_AddClienteCodigoSequence', '10.0.12');

COMMIT;

START TRANSACTION;
INSERT INTO "BANDEIRA" (id, ativo, nome)
OVERRIDING SYSTEM VALUE
VALUES (1, TRUE, 'Visa');
INSERT INTO "BANDEIRA" (id, ativo, nome)
OVERRIDING SYSTEM VALUE
VALUES (2, TRUE, 'Mastercard');
INSERT INTO "BANDEIRA" (id, ativo, nome)
OVERRIDING SYSTEM VALUE
VALUES (3, TRUE, 'Elo');
INSERT INTO "BANDEIRA" (id, ativo, nome)
OVERRIDING SYSTEM VALUE
VALUES (4, TRUE, 'American Express');
INSERT INTO "BANDEIRA" (id, ativo, nome)
OVERRIDING SYSTEM VALUE
VALUES (5, TRUE, 'Hipercard');

SELECT setval(
    pg_get_serial_sequence('"BANDEIRA"', 'id'),
    GREATEST(
        (SELECT MAX(id) FROM "BANDEIRA") + 1,
        nextval(pg_get_serial_sequence('"BANDEIRA"', 'id'))),
    false);

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20260919120000_SeedBandeirasPadrao', '10.0.12');

COMMIT;

START TRANSACTION;
CREATE SEQUENCE pedido_codigo_seq START WITH 1 INCREMENT BY 1 NO CYCLE;

CREATE TABLE "CUPOM" (
    id integer GENERATED ALWAYS AS IDENTITY,
    codigo character varying(50) NOT NULL,
    tipo character varying(20) NOT NULL,
    valor numeric(10,2) NOT NULL,
    cliente_id integer,
    CONSTRAINT pk_cupom PRIMARY KEY (id),
    CONSTRAINT fk_cupom_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT
);

CREATE TABLE "PEDIDO" (
    id integer GENERATED ALWAYS AS IDENTITY,
    codigo character varying(30) NOT NULL,
    cliente_id integer NOT NULL,
    endereco_entrega_id integer NOT NULL,
    dt_pedido timestamp with time zone NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    status character varying(30) NOT NULL DEFAULT 'EM PROCESSAMENTO',
    subtotal numeric(10,2) NOT NULL,
    valor_frete numeric(10,2) NOT NULL,
    valor_total numeric(10,2) NOT NULL,
    CONSTRAINT pk_pedido PRIMARY KEY (id),
    CONSTRAINT fk_pedido_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_pedido_endereco_entrega FOREIGN KEY (endereco_entrega_id) REFERENCES "ENDERECO" (id) ON DELETE RESTRICT
);

CREATE TABLE "PRODUTO" (
    id integer GENERATED ALWAYS AS IDENTITY,
    codigo character varying(50) NOT NULL,
    nome character varying(150) NOT NULL,
    marca character varying(60) NOT NULL,
    categoria character varying(50) NOT NULL,
    preco numeric(10,2) NOT NULL,
    descricao text NOT NULL,
    imagem_url character varying(255) NOT NULL,
    ativo boolean NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_produto PRIMARY KEY (id)
);

CREATE TABLE "PAGAMENTO_PEDIDO" (
    id integer GENERATED ALWAYS AS IDENTITY,
    pedido_id integer NOT NULL,
    forma_pagamento character varying(30) NOT NULL,
    valor numeric(10,2) NOT NULL,
    cartao_id integer,
    cupom_id integer,
    CONSTRAINT pk_pagamento_pedido PRIMARY KEY (id),
    CONSTRAINT chk_pagamento_origem CHECK ((cartao_id IS NOT NULL AND cupom_id IS NULL) OR (cartao_id IS NULL AND cupom_id IS NOT NULL)),
    CONSTRAINT fk_pagamento_pedido_cartao FOREIGN KEY (cartao_id) REFERENCES "CARTAO" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_pagamento_pedido_cupom FOREIGN KEY (cupom_id) REFERENCES "CUPOM" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_pagamento_pedido_pedido FOREIGN KEY (pedido_id) REFERENCES "PEDIDO" (id) ON DELETE RESTRICT
);

CREATE TABLE "PRODUTO_VARIACAO" (
    id integer GENERATED ALWAYS AS IDENTITY,
    produto_id integer NOT NULL,
    tamanho integer NOT NULL,
    ativo boolean NOT NULL DEFAULT TRUE,
    CONSTRAINT pk_produto_variacao PRIMARY KEY (id),
    CONSTRAINT fk_produto_variacao_produto FOREIGN KEY (produto_id) REFERENCES "PRODUTO" (id) ON DELETE RESTRICT
);

CREATE TABLE "ESTOQUE" (
    id integer GENERATED ALWAYS AS IDENTITY,
    produto_variacao_id integer NOT NULL,
    quantidade integer NOT NULL DEFAULT 0,
    CONSTRAINT pk_estoque PRIMARY KEY (id),
    CONSTRAINT fk_estoque_produto_variacao FOREIGN KEY (produto_variacao_id) REFERENCES "PRODUTO_VARIACAO" (id) ON DELETE RESTRICT
);

CREATE TABLE "ITEM_PEDIDO" (
    id integer GENERATED ALWAYS AS IDENTITY,
    pedido_id integer NOT NULL,
    produto_variacao_id integer NOT NULL,
    quantidade integer NOT NULL,
    preco_unitario numeric(10,2) NOT NULL,
    CONSTRAINT pk_item_pedido PRIMARY KEY (id),
    CONSTRAINT fk_item_pedido_pedido FOREIGN KEY (pedido_id) REFERENCES "PEDIDO" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_item_pedido_produto_variacao FOREIGN KEY (produto_variacao_id) REFERENCES "PRODUTO_VARIACAO" (id) ON DELETE RESTRICT
);

CREATE INDEX "IX_CUPOM_cliente_id" ON "CUPOM" (cliente_id);

CREATE UNIQUE INDEX uq_cupom_codigo ON "CUPOM" (codigo);

CREATE UNIQUE INDEX uq_estoque_produto_variacao ON "ESTOQUE" (produto_variacao_id);

CREATE INDEX "IX_ITEM_PEDIDO_pedido_id" ON "ITEM_PEDIDO" (pedido_id);

CREATE INDEX "IX_ITEM_PEDIDO_produto_variacao_id" ON "ITEM_PEDIDO" (produto_variacao_id);

CREATE INDEX "IX_PAGAMENTO_PEDIDO_cartao_id" ON "PAGAMENTO_PEDIDO" (cartao_id);

CREATE INDEX "IX_PAGAMENTO_PEDIDO_cupom_id" ON "PAGAMENTO_PEDIDO" (cupom_id);

CREATE INDEX "IX_PAGAMENTO_PEDIDO_pedido_id" ON "PAGAMENTO_PEDIDO" (pedido_id);

CREATE INDEX "IX_PEDIDO_cliente_id" ON "PEDIDO" (cliente_id);

CREATE INDEX "IX_PEDIDO_endereco_entrega_id" ON "PEDIDO" (endereco_entrega_id);

CREATE UNIQUE INDEX uq_pedido_codigo ON "PEDIDO" (codigo);

CREATE UNIQUE INDEX uq_produto_codigo ON "PRODUTO" (codigo);

CREATE UNIQUE INDEX uq_produto_variacao_tamanho ON "PRODUTO_VARIACAO" (produto_id, tamanho);

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261004130822_AddEstruturaProdutoEstoqueCupomPedido', '10.0.12');

COMMIT;

START TRANSACTION;
DROP INDEX "IX_PAGAMENTO_PEDIDO_cupom_id";

ALTER TABLE "PAGAMENTO_PEDIDO" DROP CONSTRAINT chk_pagamento_origem;

ALTER TABLE "PEDIDO" ALTER COLUMN endereco_entrega_id DROP NOT NULL;

ALTER TABLE "PEDIDO" ADD entrega_bairro character varying(100) NOT NULL;

ALTER TABLE "PEDIDO" ADD entrega_cep character varying(8) NOT NULL;

ALTER TABLE "PEDIDO" ADD entrega_cidade character varying(100) NOT NULL;

ALTER TABLE "PEDIDO" ADD entrega_complemento character varying(100);

ALTER TABLE "PEDIDO" ADD entrega_estado character varying(50) NOT NULL;

ALTER TABLE "PEDIDO" ADD entrega_logradouro character varying(150) NOT NULL;

ALTER TABLE "PEDIDO" ADD entrega_numero character varying(20) NOT NULL;

ALTER TABLE "PEDIDO" ADD entrega_observacoes character varying(255);

ALTER TABLE "PEDIDO" ADD entrega_pais character varying(60) NOT NULL;

ALTER TABLE "PEDIDO" ADD entrega_tipo_logradouro character varying(30) NOT NULL;

ALTER TABLE "PEDIDO" ADD entrega_tipo_residencia character varying(30) NOT NULL;

ALTER TABLE "PAGAMENTO_PEDIDO" ADD bandeira_id integer;

ALTER TABLE "PAGAMENTO_PEDIDO" ADD cartao_nome_impresso character varying(100);

ALTER TABLE "PAGAMENTO_PEDIDO" ADD cartao_ultimos_digitos character varying(4);

CREATE INDEX "IX_PAGAMENTO_PEDIDO_bandeira_id" ON "PAGAMENTO_PEDIDO" (bandeira_id);

CREATE UNIQUE INDEX uq_pagamento_pedido_cupom_troca ON "PAGAMENTO_PEDIDO" (cupom_id) WHERE forma_pagamento = 'CUPOM_TROCA';

ALTER TABLE "PAGAMENTO_PEDIDO" ADD CONSTRAINT chk_pagamento_origem CHECK ((forma_pagamento = 'CARTAO_CREDITO' AND cartao_id IS NOT NULL AND cupom_id IS NULL AND bandeira_id IS NULL AND cartao_ultimos_digitos IS NULL AND cartao_nome_impresso IS NULL)
                   OR (forma_pagamento = 'CARTAO_CREDITO' AND cartao_id IS NULL AND cupom_id IS NULL AND bandeira_id IS NOT NULL AND cartao_ultimos_digitos IS NOT NULL AND cartao_nome_impresso IS NOT NULL)
                   OR (forma_pagamento IN ('CUPOM_PROMOCIONAL', 'CUPOM_TROCA') AND cupom_id IS NOT NULL AND cartao_id IS NULL AND bandeira_id IS NULL AND cartao_ultimos_digitos IS NULL AND cartao_nome_impresso IS NULL));

ALTER TABLE "PAGAMENTO_PEDIDO" ADD CONSTRAINT fk_pagamento_pedido_bandeira FOREIGN KEY (bandeira_id) REFERENCES "BANDEIRA" (id) ON DELETE RESTRICT;

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261004151502_AddSnapshotEntregaECartaoAvulsoPedido', '10.0.12');

COMMIT;

START TRANSACTION;
-- 1. Inserir Produtos (IDs 1 a 20)
INSERT INTO "PRODUTO" (id, codigo, nome, marca, categoria, preco, descricao, imagem_url, ativo) OVERRIDING SYSTEM VALUE
VALUES
(1, 'olympikus_corre_4', 'Corre 4', 'Olympikus', 'TREINO DIÁRIO', 449.90, 'Versátil e ideal para treinos de rodagem e longões, com solado mais resistente ao desgaste — o queridinho dos brasileiros para longas distâncias e provas.', '/images/olympikus_corre_4.jpg', true),
(2, 'nike_pegasus_41', 'Pegasus 41', 'Nike', 'TREINO DIÁRIO', 550.99, 'Equilíbrio entre conforto e resposta, ideal para manter constância nos treinos do dia a dia.', '/images/nike_pegasus_41.png', true),
(3, 'adidas_ultraboost_5', 'Ultraboost 5', 'Adidas', 'TREINO DIÁRIO', 999.90, 'Retorno de energia com a espuma BOOST, boa opção para treinos regulares.', '/images/adidas_ultraboost_5.png', true),
(4, 'asics_nimbus_26', 'Gel-Nimbus 26', 'Asics', 'TREINO DIÁRIO', 849.90, 'Amortecimento em gel que reduz impacto, ideal para quem prioriza proteção articular.', '/images/asics_nimbus_26.jpg', true),
(5, 'nike_vaporfly_4', 'ZoomX VaporFly 4', 'Nike', 'COMPETIÇÃO', 1099.90, 'Tênis de competição com resposta rápida e propulsão de placa de carbono.', '/images/nike_vaporfly_4_v2.png', true),
(6, 'salomon_speedcross', 'Speedcross 6', 'Salomon', 'TRAIL', 629.99, 'Trail técnico, solado agressivo para terrenos irregulares e lama.', '/images/salomon_speedcross.jpg', true),
(7, 'olympikus_corre_trilha_3', 'Corre Trilha 3', 'Olympikus', 'TRAIL', 599.99, 'Tênis leve para corrida off-road, indicado para estradas de terra, pedras e trilhas leves, com foco em tração, respirabilidade e retorno de energia.', '/images/olympikus_corre_trilha_3.jpg', true),
(8, 'olympikus_corre_turbo', 'Corre Turbo', 'Olympikus', 'VELOCIDADE', 699.99, 'O Corre Turbo é aquele parceiro ideal para os treinos mais intensos. Além de ser muito confortável, ele tem tudo que você precisa para elevar o seu desempenho e bater o seu recorde pessoal.', '/images/olympikus_corre_turbo.png', true),
(9, 'olympikus_corre_5', 'Corre 5', 'Olympikus', 'TREINO DIÁRIO', 599.99, 'Tênis versátil para rodagens, longões, treinos intensos e provas de diferentes distâncias.', '/images/olympikus_corre_5.jpg', true),
(10, 'nike_vomero_18', 'Vomero 18', 'Nike', 'LONGA DISTÂNCIA', 949.99, 'Muito suporte no calcanhar e conforto para treinos diários e longas distâncias.', '/images/nike_vomero_18.png', true),
(11, 'saucony_triumph_23', 'Triumph 23', 'Saucony', 'LONGA DISTÂNCIA', 1849.90, 'O tênis mais acolchoado da Saucony, para corredores neutros que buscam amortecimento máximo.', '/images/saucony_triumph_23.png', true),
(12, 'nike_vomero_plus', 'Vomero Plus', 'Nike', 'LONGA DISTÂNCIA', 1234.99, 'Foco em conforto com espuma elástica e macia para treinos diários e longas distâncias.', '/images/nike_vomero_plus.png', true),
(13, 'saucony_endorphin_speed_5', 'Endorphin Speed 5', 'Saucony', 'VELOCIDADE', 1299.90, 'Placa de nylon + espuma PWRRUN PB, equilíbrio entre estabilidade e resposta para treinos de ritmo e velocidade.', '/images/saucony_endorphin_speed_5.jpg', true),
(14, 'adidas_adizero_boston', 'Adizero Boston 13', 'Adidas', 'VELOCIDADE', 1399.99, 'Treinos de ritmo/tempo run e velocidade, mais leve que os modelos de treino diário.', '/images/adidas_adizero_boston.png', true),
(15, 'adidas_adios_pro_4', 'Adios Pro 4', 'Adidas', 'COMPETIÇÃO', 1699.90, 'Máquina de velocidade pronta para competir, cabedal confortável e espuma elástica em provas.', '/images/adidas_adios_pro_4.png', true),
(16, 'nike_alphafly_3', 'Alphafly 3', 'Nike', 'COMPETIÇÃO', 2299.90, 'Sapato leve e extremamente rápido com ZoomX, Air Zoom e placa de carbono para maratonas e competições.', '/images/nike_alphafly_3.jpg', true),
(17, 'saucony_endorphin_pro', 'Endorphin Pro', 'Saucony', 'COMPETIÇÃO', 1799.90, 'Placa de carbono full-length, foco em maratonas e provas de rua.', '/images/saucony_endorphin_pro.jpg', true),
(18, 'adidas_terrex_agravic', 'Terrex Agravic Speed Ultra', 'Adidas', 'TRAIL', 1499.90, 'Modelo de competição da Adidas para trail longo.', '/images/adidas_terrex_agravic.png', true),
(19, 'nike_pegasus_trail', 'Pegasus Trail 5', 'Nike', 'TRAIL', 1044.99, 'Amortecimento confortável e tração aderente para trilhas com terrenos molhados e acidentados, com antepé mais largo para maior espaço e estabilidade.', '/images/nike_pegasus_trail.png', true),
(20, 'nb_1080v15', 'NB 1080 V15', 'New Balance', 'TREINO DIÁRIO', 1199.99, 'Conforto, versatilidade e durabilidade para o uso cotidiano e treinos de volume.', '/images/nb_1080v15.jpg', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Inserir Variações de Produtos (IDs 1 a 145)
INSERT INTO "PRODUTO_VARIACAO" (id, produto_id, tamanho, ativo) OVERRIDING SYSTEM VALUE
VALUES
(1, 1, 38, true),
(2, 1, 39, true),
(3, 1, 40, true),
(4, 1, 41, true),
(5, 1, 42, true),
(6, 1, 43, true),
(7, 1, 44, true),
(8, 2, 38, true),
(9, 2, 39, true),
(10, 2, 40, true),
(11, 2, 41, true),
(12, 2, 42, true),
(13, 2, 43, true),
(14, 2, 44, true),
(15, 3, 38, true),
(16, 3, 39, true),
(17, 3, 40, true),
(18, 3, 41, true),
(19, 3, 42, true),
(20, 3, 43, true),
(21, 4, 38, true),
(22, 4, 39, true),
(23, 4, 40, true),
(24, 4, 41, true),
(25, 4, 42, true),
(26, 4, 43, true),
(27, 4, 44, true),
(28, 5, 38, true),
(29, 5, 39, true),
(30, 5, 40, true),
(31, 5, 41, true),
(32, 5, 42, true),
(33, 5, 43, true),
(34, 5, 44, true),
(35, 6, 38, true),
(36, 6, 39, true),
(37, 6, 40, true),
(38, 6, 41, true),
(39, 6, 42, true),
(40, 6, 43, true),
(41, 6, 44, true),
(42, 7, 37, true),
(43, 7, 38, true),
(44, 7, 39, true),
(45, 7, 40, true),
(46, 7, 41, true),
(47, 7, 42, true),
(48, 7, 43, true),
(49, 7, 44, true),
(50, 8, 37, true),
(51, 8, 38, true),
(52, 8, 39, true),
(53, 8, 40, true),
(54, 8, 41, true),
(55, 8, 42, true),
(56, 8, 43, true),
(57, 8, 44, true),
(58, 9, 37, true),
(59, 9, 38, true),
(60, 9, 39, true),
(61, 9, 40, true),
(62, 9, 41, true),
(63, 9, 42, true),
(64, 9, 43, true),
(65, 9, 44, true),
(66, 10, 37, true),
(67, 10, 38, true),
(68, 10, 39, true),
(69, 10, 40, true),
(70, 10, 41, true),
(71, 10, 42, true),
(72, 10, 43, true),
(73, 10, 44, true),
(74, 11, 37, true),
(75, 11, 38, true),
(76, 11, 39, true),
(77, 11, 40, true),
(78, 11, 41, true),
(79, 11, 42, true),
(80, 11, 43, true),
(81, 11, 44, true),
(82, 12, 37, true),
(83, 12, 38, true),
(84, 12, 39, true),
(85, 12, 40, true),
(86, 12, 41, true),
(87, 12, 42, true),
(88, 12, 43, true),
(89, 12, 44, true),
(90, 13, 38, true),
(91, 13, 39, true),
(92, 13, 40, true),
(93, 13, 41, true),
(94, 13, 42, true),
(95, 13, 43, true),
(96, 13, 44, true),
(97, 14, 38, true),
(98, 14, 39, true),
(99, 14, 40, true),
(100, 14, 41, true),
(101, 14, 42, true),
(102, 14, 43, true),
(103, 15, 38, true),
(104, 15, 39, true),
(105, 15, 40, true),
(106, 15, 41, true),
(107, 15, 42, true),
(108, 15, 43, true),
(109, 16, 37, true),
(110, 16, 38, true),
(111, 16, 39, true),
(112, 16, 40, true),
(113, 16, 41, true),
(114, 16, 42, true),
(115, 16, 43, true),
(116, 16, 44, true),
(117, 17, 38, true),
(118, 17, 39, true),
(119, 17, 40, true),
(120, 17, 41, true),
(121, 17, 42, true),
(122, 17, 43, true),
(123, 17, 44, true),
(124, 18, 38, true),
(125, 18, 39, true),
(126, 18, 40, true),
(127, 18, 41, true),
(128, 18, 42, true),
(129, 18, 43, true),
(130, 19, 37, true),
(131, 19, 38, true),
(132, 19, 39, true),
(133, 19, 40, true),
(134, 19, 41, true),
(135, 19, 42, true),
(136, 19, 43, true),
(137, 19, 44, true),
(138, 20, 37, true),
(139, 20, 38, true),
(140, 20, 39, true),
(141, 20, 40, true),
(142, 20, 41, true),
(143, 20, 42, true),
(144, 20, 43, true),
(145, 20, 44, true)
ON CONFLICT (id) DO NOTHING;

-- 3. Inserir Estoque para cada Variação (IDs 1 a 145)
INSERT INTO "ESTOQUE" (id, produto_variacao_id, quantidade) OVERRIDING SYSTEM VALUE
VALUES
(1, 1, 8),
(2, 2, 15),
(3, 3, 22),
(4, 4, 20),
(5, 5, 16),
(6, 6, 10),
(7, 7, 6),
(8, 8, 8),
(9, 9, 15),
(10, 10, 22),
(11, 11, 20),
(12, 12, 16),
(13, 13, 10),
(14, 14, 6),
(15, 15, 8),
(16, 16, 15),
(17, 17, 22),
(18, 18, 20),
(19, 19, 16),
(20, 20, 10),
(21, 21, 8),
(22, 22, 15),
(23, 23, 22),
(24, 24, 20),
(25, 25, 16),
(26, 26, 10),
(27, 27, 6),
(28, 28, 8),
(29, 29, 15),
(30, 30, 22),
(31, 31, 20),
(32, 32, 16),
(33, 33, 10),
(34, 34, 6),
(35, 35, 8),
(36, 36, 15),
(37, 37, 22),
(38, 38, 20),
(39, 39, 16),
(40, 40, 10),
(41, 41, 6),
(42, 42, 6),
(43, 43, 8),
(44, 44, 15),
(45, 45, 22),
(46, 46, 20),
(47, 47, 16),
(48, 48, 10),
(49, 49, 6),
(50, 50, 6),
(51, 51, 8),
(52, 52, 15),
(53, 53, 22),
(54, 54, 20),
(55, 55, 16),
(56, 56, 10),
(57, 57, 6),
(58, 58, 6),
(59, 59, 8),
(60, 60, 15),
(61, 61, 22),
(62, 62, 20),
(63, 63, 16),
(64, 64, 10),
(65, 65, 6),
(66, 66, 6),
(67, 67, 8),
(68, 68, 15),
(69, 69, 22),
(70, 70, 20),
(71, 71, 16),
(72, 72, 10),
(73, 73, 6),
(74, 74, 6),
(75, 75, 8),
(76, 76, 15),
(77, 77, 22),
(78, 78, 20),
(79, 79, 16),
(80, 80, 10),
(81, 81, 6),
(82, 82, 6),
(83, 83, 8),
(84, 84, 15),
(85, 85, 22),
(86, 86, 20),
(87, 87, 16),
(88, 88, 10),
(89, 89, 6),
(90, 90, 8),
(91, 91, 15),
(92, 92, 22),
(93, 93, 20),
(94, 94, 16),
(95, 95, 10),
(96, 96, 6),
(97, 97, 8),
(98, 98, 15),
(99, 99, 22),
(100, 100, 20),
(101, 101, 16),
(102, 102, 10),
(103, 103, 8),
(104, 104, 15),
(105, 105, 22),
(106, 106, 20),
(107, 107, 16),
(108, 108, 10),
(109, 109, 6),
(110, 110, 8),
(111, 111, 15),
(112, 112, 22),
(113, 113, 20),
(114, 114, 16),
(115, 115, 10),
(116, 116, 6),
(117, 117, 8),
(118, 118, 15),
(119, 119, 22),
(120, 120, 20),
(121, 121, 16),
(122, 122, 10),
(123, 123, 6),
(124, 124, 8),
(125, 125, 15),
(126, 126, 22),
(127, 127, 20),
(128, 128, 16),
(129, 129, 10),
(130, 130, 6),
(131, 131, 8),
(132, 132, 15),
(133, 133, 22),
(134, 134, 20),
(135, 135, 16),
(136, 136, 10),
(137, 137, 6),
(138, 138, 6),
(139, 139, 8),
(140, 140, 15),
(141, 141, 22),
(142, 142, 20),
(143, 143, 16),
(144, 144, 10),
(145, 145, 6)
ON CONFLICT (id) DO NOTHING;

-- 4. Atualizar sequences para próximos IDs
SELECT setval(pg_get_serial_sequence('"PRODUTO"', 'id'), COALESCE((SELECT MAX(id) FROM "PRODUTO"), 1));
SELECT setval(pg_get_serial_sequence('"PRODUTO_VARIACAO"', 'id'), COALESCE((SELECT MAX(id) FROM "PRODUTO_VARIACAO"), 1));
SELECT setval(pg_get_serial_sequence('"ESTOQUE"', 'id'), COALESCE((SELECT MAX(id) FROM "ESTOQUE"), 1));


INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261004200848_AddSeedCatalogoCompletoRunWay', '10.0.12');

COMMIT;

START TRANSACTION;
CREATE TABLE "CARRINHO" (
    id integer GENERATED ALWAYS AS IDENTITY,
    cliente_id integer NOT NULL,
    dt_criacao timestamp with time zone NOT NULL,
    dt_atualizacao timestamp with time zone NOT NULL,
    dt_expiracao timestamp with time zone NOT NULL,
    CONSTRAINT pk_carrinho PRIMARY KEY (id),
    CONSTRAINT chk_carrinho_datas CHECK (dt_expiracao >= dt_criacao),
    CONSTRAINT fk_carrinho_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT
);

CREATE TABLE "ITEM_CARRINHO" (
    id integer GENERATED ALWAYS AS IDENTITY,
    carrinho_id integer NOT NULL,
    produto_variacao_id integer NOT NULL,
    quantidade integer NOT NULL,
    dt_adicionado timestamp with time zone NOT NULL,
    CONSTRAINT pk_item_carrinho PRIMARY KEY (id),
    CONSTRAINT chk_item_carrinho_quantidade CHECK (quantidade > 0),
    CONSTRAINT fk_item_carrinho_carrinho FOREIGN KEY (carrinho_id) REFERENCES "CARRINHO" (id) ON DELETE CASCADE,
    CONSTRAINT fk_item_carrinho_produto_variacao FOREIGN KEY (produto_variacao_id) REFERENCES "PRODUTO_VARIACAO" (id) ON DELETE RESTRICT
);

ALTER TABLE "ESTOQUE" ADD CONSTRAINT chk_estoque_quantidade_nao_negativa CHECK (quantidade >= 0);

CREATE UNIQUE INDEX uq_carrinho_cliente ON "CARRINHO" (cliente_id);

CREATE INDEX "IX_ITEM_CARRINHO_produto_variacao_id" ON "ITEM_CARRINHO" (produto_variacao_id);

CREATE UNIQUE INDEX uq_item_carrinho_variacao ON "ITEM_CARRINHO" (carrinho_id, produto_variacao_id);

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261017163233_AddCarrinhoPersistente', '10.0.12');

COMMIT;

START TRANSACTION;
CREATE SEQUENCE troca_codigo_seq START WITH 1 INCREMENT BY 1 NO CYCLE;

CREATE TABLE "TROCA" (
    id integer GENERATED ALWAYS AS IDENTITY,
    codigo character varying(30) NOT NULL,
    pedido_id integer NOT NULL,
    cliente_id integer NOT NULL,
    status character varying(30) NOT NULL DEFAULT 'EM TROCA',
    tipo character varying(20) NOT NULL DEFAULT 'PARCIAL',
    motivo character varying(500) NOT NULL,
    valor_total numeric(10,2) NOT NULL,
    dt_solicitacao timestamp with time zone NOT NULL DEFAULT (CURRENT_TIMESTAMP),
    dt_autorizacao timestamp with time zone,
    admin_autorizacao character varying(100),
    dt_recebimento timestamp with time zone,
    admin_recebimento character varying(100),
    retornou_ao_estoque boolean,
    cupom_id integer,
    notificacao_cliente character varying(1000),
    dt_notificacao timestamp with time zone,
    CONSTRAINT pk_troca PRIMARY KEY (id),
    CONSTRAINT fk_troca_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_troca_cupom FOREIGN KEY (cupom_id) REFERENCES "CUPOM" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_troca_pedido FOREIGN KEY (pedido_id) REFERENCES "PEDIDO" (id) ON DELETE RESTRICT
);

CREATE TABLE "ITEM_TROCA" (
    id integer GENERATED ALWAYS AS IDENTITY,
    troca_id integer NOT NULL,
    item_pedido_id integer NOT NULL,
    produto_variacao_id integer NOT NULL,
    quantidade integer NOT NULL,
    preco_unitario numeric(10,2) NOT NULL,
    subtotal numeric(10,2) NOT NULL,
    CONSTRAINT pk_item_troca PRIMARY KEY (id),
    CONSTRAINT fk_item_troca_item_pedido FOREIGN KEY (item_pedido_id) REFERENCES "ITEM_PEDIDO" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_item_troca_produto_variacao FOREIGN KEY (produto_variacao_id) REFERENCES "PRODUTO_VARIACAO" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_item_troca_troca FOREIGN KEY (troca_id) REFERENCES "TROCA" (id) ON DELETE CASCADE
);

CREATE INDEX "IX_ITEM_TROCA_item_pedido_id" ON "ITEM_TROCA" (item_pedido_id);

CREATE INDEX "IX_ITEM_TROCA_produto_variacao_id" ON "ITEM_TROCA" (produto_variacao_id);

CREATE INDEX "IX_ITEM_TROCA_troca_id" ON "ITEM_TROCA" (troca_id);

CREATE INDEX "IX_TROCA_cliente_id" ON "TROCA" (cliente_id);

CREATE UNIQUE INDEX "IX_TROCA_cupom_id" ON "TROCA" (cupom_id);

CREATE INDEX "IX_TROCA_pedido_id" ON "TROCA" (pedido_id);

CREATE UNIQUE INDEX uq_troca_codigo ON "TROCA" (codigo);

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261017170215_AddEstruturaTrocasDevolucoes', '10.0.12');

COMMIT;

START TRANSACTION;
ALTER TABLE "PRODUTO" ADD categorias_secundarias jsonb NOT NULL DEFAULT ('[]'::jsonb);

ALTER TABLE "PRODUTO" ADD cor character varying(80);

ALTER TABLE "PRODUTO" ADD drop_mm numeric(4,1);

ALTER TABLE "PRODUTO" ADD peso_gramas integer;

ALTER TABLE "PRODUTO" ADD tecnologias jsonb NOT NULL DEFAULT ('[]'::jsonb);

CREATE TABLE "CONVERSA_CHATBOT" (
    id integer GENERATED ALWAYS AS IDENTITY,
    codigo character varying(40) NOT NULL,
    cliente_id integer NOT NULL,
    dt_inicio timestamp with time zone NOT NULL DEFAULT (NOW()),
    dt_ultima_interacao timestamp with time zone NOT NULL DEFAULT (NOW()),
    CONSTRAINT pk_conversa_chatbot PRIMARY KEY (id),
    CONSTRAINT fk_conversa_chatbot_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT
);

CREATE TABLE "PREFERENCIA_CLIENTE" (
    id integer GENERATED ALWAYS AS IDENTITY,
    cliente_id integer NOT NULL,
    numeracao_habitual integer,
    objetivo_principal character varying(40),
    terreno_preferido character varying(30),
    marcas_preferidas jsonb NOT NULL DEFAULT ('[]'::jsonb),
    orcamento_maximo numeric(10,2),
    dt_atualizacao timestamp with time zone NOT NULL DEFAULT (NOW()),
    CONSTRAINT pk_preferencia_cliente PRIMARY KEY (id),
    CONSTRAINT fk_preferencia_cliente_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT
);

CREATE TABLE "MENSAGEM_CHATBOT" (
    id integer GENERATED ALWAYS AS IDENTITY,
    conversa_id integer NOT NULL,
    remetente character varying(15) NOT NULL,
    conteudo text NOT NULL,
    versao_modelo character varying(60),
    produtos_recomendados jsonb NOT NULL DEFAULT ('[]'::jsonb),
    dt_envio timestamp with time zone NOT NULL DEFAULT (NOW()),
    CONSTRAINT pk_mensagem_chatbot PRIMARY KEY (id),
    CONSTRAINT chk_mensagem_chatbot_remetente CHECK ("remetente" IN ('USER', 'ASSISTANT')),
    CONSTRAINT fk_mensagem_chatbot_conversa FOREIGN KEY (conversa_id) REFERENCES "CONVERSA_CHATBOT" (id) ON DELETE CASCADE
);

CREATE TABLE "AVALIACAO_CHATBOT" (
    id integer GENERATED ALWAYS AS IDENTITY,
    mensagem_id integer NOT NULL,
    cliente_id integer NOT NULL,
    util boolean NOT NULL,
    comentario character varying(500),
    dt_avaliacao timestamp with time zone NOT NULL DEFAULT (NOW()),
    CONSTRAINT pk_avaliacao_chatbot PRIMARY KEY (id),
    CONSTRAINT fk_avaliacao_chatbot_cliente FOREIGN KEY (cliente_id) REFERENCES "CLIENTE" (id) ON DELETE RESTRICT,
    CONSTRAINT fk_avaliacao_chatbot_mensagem FOREIGN KEY (mensagem_id) REFERENCES "MENSAGEM_CHATBOT" (id) ON DELETE CASCADE
);

CREATE INDEX "IX_AVALIACAO_CHATBOT_cliente_id" ON "AVALIACAO_CHATBOT" (cliente_id);

CREATE UNIQUE INDEX uq_avaliacao_chatbot_mensagem ON "AVALIACAO_CHATBOT" (mensagem_id);

CREATE INDEX ix_conversa_chatbot_cliente_dt ON "CONVERSA_CHATBOT" (cliente_id, dt_ultima_interacao);

CREATE UNIQUE INDEX uq_conversa_chatbot_codigo ON "CONVERSA_CHATBOT" (codigo);

CREATE INDEX ix_mensagem_chatbot_conversa_dt ON "MENSAGEM_CHATBOT" (conversa_id, dt_envio);

CREATE UNIQUE INDEX uq_preferencia_cliente_cliente ON "PREFERENCIA_CLIENTE" (cliente_id);


UPDATE "PRODUTO" SET peso_gramas = 219, drop_mm = 8.0, cor = 'Branco', tecnologias = '["Eleva Pro 2.0", "Gripper Plus", "Oxitec 2.0", "Palmilha NT-X"]'::jsonb, categorias_secundarias = '["LONGA DISTÂNCIA"]'::jsonb WHERE codigo = 'olympikus_corre_4';
UPDATE "PRODUTO" SET peso_gramas = 297, drop_mm = 10.0, cor = 'Branco', tecnologias = '["Espuma ReactX", "Unidades Air Zoom"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'nike_pegasus_41';
UPDATE "PRODUTO" SET peso_gramas = 292, drop_mm = 10.0, cor = 'Preto', tecnologias = '["Light BOOST V2", "Continental Rubber", "Linear Energy Push"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'adidas_ultraboost_5';
UPDATE "PRODUTO" SET peso_gramas = 305, drop_mm = 8.0, cor = 'Azul / Verde Neon', tecnologias = '["PureGEL", "FF BLAST PLUS ECO"]'::jsonb, categorias_secundarias = '["LONGA DISTÂNCIA"]'::jsonb WHERE codigo = 'asics_nimbus_26';
UPDATE "PRODUTO" SET peso_gramas = 190, drop_mm = 6.0, cor = 'Vermelho', tecnologias = '["ZoomX", "Placa Flyplate de carbono"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'nike_vaporfly_4';
UPDATE "PRODUTO" SET peso_gramas = 300, drop_mm = 10.0, cor = 'Vermelho Corrida / Preto', tecnologias = '["Contagrip", "Construção voltada a terreno técnico"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'salomon_speedcross';
UPDATE "PRODUTO" SET peso_gramas = 260, drop_mm = 8.0, cor = 'Preto', tecnologias = '["PY-VA", "Vibram", "Oxitec 2.0"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'olympikus_corre_trilha_3';
UPDATE "PRODUTO" SET peso_gramas = 234, drop_mm = 8.0, cor = 'Bege', tecnologias = '["NT-X 2.0", "Oxilite", "Gripper"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'olympikus_corre_turbo';
UPDATE "PRODUTO" SET peso_gramas = 217, drop_mm = 8.0, cor = 'Preto / Branco', tecnologias = '["Oxitec 2.0", "Palmilha NT-X", "Solado PY-VA", "Borracha ULTRAX"]'::jsonb, categorias_secundarias = '["LONGA DISTÂNCIA"]'::jsonb WHERE codigo = 'olympikus_corre_5';
UPDATE "PRODUTO" SET peso_gramas = 325, drop_mm = 10.0, cor = 'Preto', tecnologias = '["ZoomX", "ReactX"]'::jsonb, categorias_secundarias = '["TREINO DIÁRIO"]'::jsonb WHERE codigo = 'nike_vomero_18';
UPDATE "PRODUTO" SET peso_gramas = 263, drop_mm = 10.0, cor = 'Branco', tecnologias = '["PWRRUN PB"]'::jsonb, categorias_secundarias = '["TREINO DIÁRIO"]'::jsonb WHERE codigo = 'saucony_triumph_23';
UPDATE "PRODUTO" SET peso_gramas = 292, drop_mm = 10.0, cor = 'Azul Claro / Laranja', tecnologias = '["ZoomX integral"]'::jsonb, categorias_secundarias = '["TREINO DIÁRIO"]'::jsonb WHERE codigo = 'nike_vomero_plus';
UPDATE "PRODUTO" SET peso_gramas = 237, drop_mm = 8.0, cor = 'Amarelo / Rosa', tecnologias = '["PWRRUN PB", "Placa de nylon"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'saucony_endorphin_speed_5';
UPDATE "PRODUTO" SET peso_gramas = 253, drop_mm = 6.0, cor = 'Branco', tecnologias = '["Lightstrike Pro", "Energy Rods 2.0"]'::jsonb, categorias_secundarias = '["TREINO DIÁRIO"]'::jsonb WHERE codigo = 'adidas_adizero_boston';
UPDATE "PRODUTO" SET peso_gramas = 200, drop_mm = 6.0, cor = 'Roxo / Laranja', tecnologias = '["Lightstrike Pro", "Lightstrike", "Energy Rods"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'adidas_adios_pro_4';
UPDATE "PRODUTO" SET peso_gramas = 218, drop_mm = 8.0, cor = 'Branco / Laranja', tecnologias = '["ZoomX", "Air Zoom", "Placa de carbono"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'nike_alphafly_3';
UPDATE "PRODUTO" SET peso_gramas = 212, drop_mm = 8.0, cor = 'Branco / Azul', tecnologias = '["PWRRUN PB", "Placa de carbono"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'saucony_endorphin_pro';
UPDATE "PRODUTO" SET peso_gramas = 270, drop_mm = 8.0, cor = 'Branco / Laranja', tecnologias = '["Lightstrike Pro", "Energy Rods", "Continental"]'::jsonb, categorias_secundarias = '["COMPETIÇÃO"]'::jsonb WHERE codigo = 'adidas_terrex_agravic';
UPDATE "PRODUTO" SET peso_gramas = 300, drop_mm = 9.5, cor = 'Bege', tecnologias = '["ReactX", "All Terrain Compound (ATC)"]'::jsonb, categorias_secundarias = '[]'::jsonb WHERE codigo = 'nike_pegasus_trail';
UPDATE "PRODUTO" SET peso_gramas = 262, drop_mm = 6.0, cor = 'Azul Celeste', tecnologias = '["Infinion"]'::jsonb, categorias_secundarias = '["LONGA DISTÂNCIA"]'::jsonb WHERE codigo = 'nb_1080v15';


INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261123193436_AddDadosChatbotEFichasTecnicas', '10.0.12');

COMMIT;


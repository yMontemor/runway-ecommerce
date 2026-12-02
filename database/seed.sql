-- ============================================================================
-- RunWay E-Commerce — Script Oficial de Carga de Dados (seed.sql)
-- SGBD: PostgreSQL 16+
--
-- PRÉ-REQUISITO:
--   Executar após `database/create.sql` (que cria as tabelas, sequences e já
--   popula BANDEIRA, PRODUTO, PRODUTO_VARIACAO e ESTOQUE das migrations).
--
-- EXECUÇÃO:
--   psql -U postgres -d runway -f database/seed.sql
--
-- CONTEÚDO:
--   - 5 clientes fictícios (CLI-0001 a CLI-0005), telefones, endereços e cartões
--   - Cupons promocionais e cupons de troca
--   - 12 pedidos históricos (PED-ANL-0001 a PED-ANL-0012) cobrindo 10/11/2025 a
--     15/03/2026 nas 5 categorias (preservando RN0074: somente ENTREGUE no gráfico)
--   - 5 pedidos operacionais (RW-2026-0001 a RW-2026-0005) nos diferentes status
--   - 3 solicitações de troca (EM TROCA, TROCADO, TROCA RECUSADA)
--   - Preferências de clientes para o chatbot de recomendação
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. CLIENTES FICTÍCIOS (CLI-0001 a CLI-0005)
--    Obs.: senha_hash é um placeholder no formato ASP.NET Identity PBKDF2,
--    sem expor senhas reais. A autenticação foi dispensada pela disciplina.
-- ============================================================================
INSERT INTO "CLIENTE" (codigo, nome, email, cpf, genero, dt_nasc, senha_hash, ranking, ativo)
VALUES
  ('CLI-0001', 'Ana Carolina Silva',    'ana.silva@email.com',     '11144477735', 'Feminino',  '1990-03-14', 'AQAAAAIAAYagAAAAEL0kDummySeedHashForAcademicDemoOnly000000000000000000000001==', 1, TRUE),
  ('CLI-0002', 'Carlos Roberto Mendes', 'carlos.mendes@email.com', '52998224725', 'Masculino', '1985-07-21', 'AQAAAAIAAYagAAAAEL0kDummySeedHashForAcademicDemoOnly000000000000000000000002==', 1, TRUE),
  ('CLI-0003', 'Maria Oliveira Santos', 'maria.santos@email.com',  '15350946056', 'Feminino',  '1994-11-05', 'AQAAAAIAAYagAAAAEL0kDummySeedHashForAcademicDemoOnly000000000000000000000003==', 1, TRUE),
  ('CLI-0004', 'Lucas Pereira Lima',    'lucas.lima@email.com',    '71428793860', 'Masculino', '1988-01-30', 'AQAAAAIAAYagAAAAEL0kDummySeedHashForAcademicDemoOnly000000000000000000000004==', 1, TRUE),
  ('CLI-0005', 'Juliana Fernandes Costa','juliana.costa@email.com','39053344705', 'Feminino',  '1996-09-18', 'AQAAAAIAAYagAAAAEL0kDummySeedHashForAcademicDemoOnly000000000000000000000005==', 1, TRUE)
ON CONFLICT (codigo) DO NOTHING;

-- ============================================================================
-- 2. TELEFONES DOS CLIENTES
-- ============================================================================
INSERT INTO "TELEFONE" (cliente_id, tipo, ddd, numero)
SELECT c.id, v.tipo, v.ddd, v.numero
FROM (VALUES
  ('CLI-0001', 'Celular', '11', '987654321'),
  ('CLI-0002', 'Celular', '41', '992345678'),
  ('CLI-0003', 'Celular', '21', '981234567'),
  ('CLI-0004', 'Celular', '31', '993456789'),
  ('CLI-0005', 'Celular', '51', '984567890')
) AS v(codigo, tipo, ddd, numero)
JOIN "CLIENTE" c ON c.codigo = v.codigo
ON CONFLICT (cliente_id) DO NOTHING;

-- ============================================================================
-- 3. ENDEREÇOS DOS CLIENTES (RN0021, RN0022, RN0023, RN0026)
-- ============================================================================
INSERT INTO "ENDERECO" (
  cliente_id, nome, tipo_residencia, tipo_logradouro, logradouro, numero,
  complemento, bairro, cep, cidade, estado, pais, observacoes,
  residencial, entrega, cobranca
)
SELECT c.id, v.nome, v.tipo_res, v.tipo_log, v.logradouro, v.numero,
       v.complemento, v.bairro, v.cep, v.cidade, v.estado, v.pais, v.obs,
       v.res, v.ent, v.cob
FROM (VALUES
  ('CLI-0001', 'Residência SP',       'Apartamento', 'Rua',     'Rua das Palmeiras',      '142', 'Apto 82',   'Jardim Paulista', '01310100', 'São Paulo',      'SP', 'Brasil', 'Endereço principal', TRUE,  TRUE,  TRUE),
  ('CLI-0001', 'Trabalho Paulista',   'Comercial',   'Avenida', 'Avenida Paulista',       '1578','Conj. 401', 'Bela Vista',      '01310200', 'São Paulo',      'SP', 'Brasil', 'Portaria 24h',       FALSE, TRUE,  FALSE),
  ('CLI-0002', 'Residência Curitiba', 'Casa',        'Rua',     'Rua XV de Novembro',     '500', 'Sobrado 2', 'Centro',          '80020300', 'Curitiba',       'PR', 'Brasil', 'Próximo à praça',    TRUE,  TRUE,  TRUE),
  ('CLI-0003', 'Residência Rio',      'Apartamento', 'Avenida', 'Avenida Atlântica',      '900', 'Apto 301',  'Copacabana',      '22010000', 'Rio de Janeiro', 'RJ', 'Brasil', 'Bloco B',            TRUE,  TRUE,  TRUE),
  ('CLI-0004', 'Residência BH',       'Casa',        'Rua',     'Rua da Bahia',           '310', NULL,        'Lourdes',         '30160010', 'Belo Horizonte', 'MG', 'Brasil', NULL,                 TRUE,  TRUE,  TRUE),
  ('CLI-0005', 'Residência POA',      'Apartamento', 'Avenida', 'Avenida Ipiranga',       '1200','Apto 504',  'Azenha',          '90160090', 'Porto Alegre',   'RS', 'Brasil', NULL,                 TRUE,  TRUE,  TRUE)
) AS v(codigo, nome, tipo_res, tipo_log, logradouro, numero, complemento, bairro, cep, cidade, estado, pais, obs, res, ent, cob)
JOIN "CLIENTE" c ON c.codigo = v.codigo
WHERE NOT EXISTS (
  SELECT 1 FROM "ENDERECO" e WHERE e.cliente_id = c.id AND e.nome = v.nome
);

-- ============================================================================
-- 4. CARTÕES FICTÍCIOS (RN0024, RN0025)
--    CLI-0001 possui 3 cartões para facilitar testes de pagamento múltiplo.
-- ============================================================================
INSERT INTO "CARTAO" (cliente_id, bandeira_id, numero_cartao, nome_impresso, dt_validade, cvv, preferencial)
SELECT c.id, v.bandeira_id, v.numero_cartao, v.nome_impresso, v.dt_validade, v.cvv, v.preferencial
FROM (VALUES
  ('CLI-0001', 1, '4532111122224821', 'ANA C SILVA',       '08/28', '123', TRUE),
  ('CLI-0001', 2, '5412333344449234', 'ANA C SILVA',       '10/28', '456', FALSE),
  ('CLI-0001', 3, '6363681122337744', 'ANA C SILVA',       '12/29', '321', FALSE),
  ('CLI-0002', 3, '6363688899995571', 'CARLOS R MENDES',   '11/28', '789', TRUE),
  ('CLI-0003', 1, '4532999900001122', 'MARIA O SANTOS',    '05/29', '654', TRUE),
  ('CLI-0004', 2, '5412777788883344', 'LUCAS P LIMA',      '07/29', '987', TRUE),
  ('CLI-0005', 5, '6062821122334455', 'JULIANA F COSTA',   '09/29', '258', TRUE)
) AS v(codigo, bandeira_id, numero_cartao, nome_impresso, dt_validade, cvv, preferencial)
JOIN "CLIENTE" c ON c.codigo = v.codigo
WHERE NOT EXISTS (
  SELECT 1 FROM "CARTAO" card WHERE card.cliente_id = c.id AND card.numero_cartao = v.numero_cartao
);

-- ============================================================================
-- 5. CUPONS PROMOCIONAIS E DE TROCA
-- ============================================================================
INSERT INTO "CUPOM" (codigo, tipo, valor, cliente_id)
VALUES
  ('RUNWAY10',    'PROMOCIONAL',  50.00, NULL),
  ('BEMVINDO20',  'PROMOCIONAL',  20.00, NULL),
  ('MARATONA100', 'PROMOCIONAL', 100.00, NULL)
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO "CUPOM" (codigo, tipo, valor, cliente_id)
SELECT v.codigo, 'TROCA', v.valor, c.id
FROM (VALUES
  ('TROCA-CLI0001-DEMO', 100.00, 'CLI-0001'),
  ('TROCA-CLI0002-DEMO', 150.00, 'CLI-0002'),
  ('TROCA-CLI0003-01',   449.90, 'CLI-0003')
) AS v(codigo, valor, cliente_codigo)
JOIN "CLIENTE" c ON c.codigo = v.cliente_codigo
ON CONFLICT (codigo) DO NOTHING;

-- ----------------------------------------------------------------------------
-- NOTA PARA O ROTEIRO DA ENTREGA FINAL (Novo cliente + cupom de troca):
-- Caso deseje disponibilizar um cupom de troca para o cliente recém-cadastrado
-- durante a apresentação (ex.: CLI-0006), execute após cadastrá-lo na interface:
--
--   INSERT INTO "CUPOM" (codigo, tipo, valor, cliente_id)
--   SELECT 'TROCA-DEMO-NOVOCLIENTE', 150.00, id
--   FROM "CLIENTE" WHERE codigo = 'CLI-0006';
-- ----------------------------------------------------------------------------

-- ============================================================================
-- 6. VENDAS HISTÓRICAS PARA ANÁLISE GERENCIAL (10/11/2025 a 15/03/2026)
--    Preserva RN0074 (somente ENTREGUE é contabilizado no gráfico) e inclui
--    pedidos em APROVADA e EM TRANSPORTE para validação de exclusão.
-- ============================================================================
INSERT INTO "PEDIDO" (
  codigo, cliente_id, endereco_entrega_id, dt_pedido, status, subtotal, valor_frete, valor_total,
  entrega_bairro, entrega_cep, entrega_cidade, entrega_complemento, entrega_estado,
  entrega_logradouro, entrega_numero, entrega_observacoes, entrega_pais,
  entrega_tipo_logradouro, entrega_tipo_residencia
)
SELECT v.codigo, c.id, e.id, v.dt_pedido::timestamptz, v.status, v.subtotal, v.frete, v.total,
       e.bairro, e.cep, e.cidade, e.complemento, e.estado,
       e.logradouro, e.numero, e.observacoes, e.pais,
       e.tipo_logradouro, e.tipo_residencia
FROM (VALUES
  ('PED-ANL-0001', 'CLI-0001', '2025-11-15T10:00:00Z', 'ENTREGUE',       449.90, 20.00,  469.90),
  ('PED-ANL-0002', 'CLI-0002', '2025-11-20T14:30:00Z', 'ENTREGUE',      1099.90, 20.00, 1119.90),
  ('PED-ANL-0003', 'CLI-0001', '2025-12-10T11:15:00Z', 'ENTREGUE',      1999.70, 20.00, 2019.70),
  ('PED-ANL-0004', 'CLI-0002', '2026-01-14T09:00:00Z', 'ENTREGUE',       550.99, 20.00,  570.99),
  ('PED-ANL-0005', 'CLI-0003', '2026-01-22T16:45:00Z', 'ENTREGUE',      2199.80, 20.00, 2219.80),
  ('PED-ANL-0006', 'CLI-0004', '2026-02-18T13:20:00Z', 'ENTREGUE',       449.90, 20.00,  469.90),
  ('PED-ANL-0007', 'CLI-0001', '2026-02-25T15:00:00Z', 'APROVADA',      1099.90, 20.00, 1119.90),
  ('PED-ANL-0008', 'CLI-0002', '2026-03-05T10:30:00Z', 'EM TRANSPORTE',  449.90, 20.00,  469.90),
  ('PED-ANL-0009', 'CLI-0003', '2026-03-12T17:10:00Z', 'ENTREGUE',      1099.90, 20.00, 1119.90),
  ('PED-ANL-0010', 'CLI-0004', '2025-11-28T12:00:00Z', 'ENTREGUE',       949.99, 20.00,  969.99),
  ('PED-ANL-0011', 'CLI-0005', '2026-01-19T14:00:00Z', 'ENTREGUE',       699.99, 20.00,  719.99),
  ('PED-ANL-0012', 'CLI-0001', '2026-03-10T11:00:00Z', 'ENTREGUE',       629.99, 20.00,  649.99)
) AS v(codigo, cli_codigo, dt_pedido, status, subtotal, frete, total)
JOIN "CLIENTE" c ON c.codigo = v.cli_codigo
JOIN LATERAL (
  SELECT id, bairro, cep, cidade, complemento, estado, logradouro, numero, observacoes, pais, tipo_logradouro, tipo_residencia
  FROM "ENDERECO" WHERE cliente_id = c.id AND entrega = TRUE ORDER BY id LIMIT 1
) e ON TRUE
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO "ITEM_PEDIDO" (pedido_id, produto_variacao_id, quantidade, preco_unitario)
SELECT p.id, v.variacao_id, v.qtd, v.preco
FROM (VALUES
  ('PED-ANL-0001',   4, 1,  449.90), -- Corre 4 (TREINO DIÁRIO)
  ('PED-ANL-0002',  31, 1, 1099.90), -- ZoomX VaporFly 4 (COMPETIÇÃO)
  ('PED-ANL-0003',   4, 2,  449.90), -- Corre 4 (TREINO DIÁRIO)
  ('PED-ANL-0003',  31, 1, 1099.90), -- ZoomX VaporFly 4 (COMPETIÇÃO)
  ('PED-ANL-0004',  11, 1,  550.99), -- Pegasus 41 (TREINO DIÁRIO)
  ('PED-ANL-0005',  31, 2, 1099.90), -- ZoomX VaporFly 4 (COMPETIÇÃO)
  ('PED-ANL-0006',   4, 1,  449.90), -- Corre 4 (TREINO DIÁRIO)
  ('PED-ANL-0007',  31, 1, 1099.90), -- ZoomX VaporFly 4 (COMPETIÇÃO) [APROVADA]
  ('PED-ANL-0008',   4, 1,  449.90), -- Corre 4 (TREINO DIÁRIO) [EM TRANSPORTE]
  ('PED-ANL-0009',  31, 1, 1099.90), -- ZoomX VaporFly 4 (COMPETIÇÃO)
  ('PED-ANL-0010',  66, 1,  949.99), -- Vomero 18 (LONGA DISTÂNCIA)
  ('PED-ANL-0011',  52, 1,  699.99), -- Corre Turbo (VELOCIDADE)
  ('PED-ANL-0012',  38, 1,  629.99)  -- Speedcross 6 (TRAIL)
) AS v(ped_codigo, variacao_id, qtd, preco)
JOIN "PEDIDO" p ON p.codigo = v.ped_codigo
WHERE NOT EXISTS (
  SELECT 1 FROM "ITEM_PEDIDO" ip WHERE ip.pedido_id = p.id AND ip.produto_variacao_id = v.variacao_id
);

INSERT INTO "PAGAMENTO_PEDIDO" (pedido_id, forma_pagamento, valor, cartao_id, cupom_id)
SELECT p.id, 'CARTAO_CREDITO', p.valor_total, card.id, NULL
FROM "PEDIDO" p
JOIN LATERAL (
  SELECT id FROM "CARTAO" WHERE cliente_id = p.cliente_id ORDER BY preferencial DESC, id LIMIT 1
) card ON TRUE
WHERE p.codigo LIKE 'PED-ANL-%'
  AND NOT EXISTS (SELECT 1 FROM "PAGAMENTO_PEDIDO" pp WHERE pp.pedido_id = p.id);

-- ============================================================================
-- 7. PEDIDOS OPERACIONAIS PARA DEMONSTRAÇÃO DE GESTÃO E TROCAS
-- ============================================================================
INSERT INTO "PEDIDO" (
  codigo, cliente_id, endereco_entrega_id, dt_pedido, status, subtotal, valor_frete, valor_total,
  entrega_bairro, entrega_cep, entrega_cidade, entrega_complemento, entrega_estado,
  entrega_logradouro, entrega_numero, entrega_observacoes, entrega_pais,
  entrega_tipo_logradouro, entrega_tipo_residencia
)
SELECT v.codigo, c.id, e.id, v.dt_pedido::timestamptz, v.status, v.subtotal, v.frete, v.total,
       e.bairro, e.cep, e.cidade, e.complemento, e.estado,
       e.logradouro, e.numero, e.observacoes, e.pais,
       e.tipo_logradouro, e.tipo_residencia
FROM (VALUES
  ('RW-2026-0001', 'CLI-0001', '2026-11-28T10:00:00Z', 'EM PROCESSAMENTO', 449.90, 20.00,  469.90),
  ('RW-2026-0002', 'CLI-0001', '2026-11-27T11:00:00Z', 'APROVADA',         550.99, 20.00,  570.99),
  ('RW-2026-0003', 'CLI-0002', '2026-11-26T15:00:00Z', 'EM TRANSPORTE',    999.90, 20.00, 1019.90),
  ('RW-2026-0004', 'CLI-0001', '2026-11-20T09:30:00Z', 'ENTREGUE',        1000.89, 20.00, 1020.89),
  ('RW-2026-0005', 'CLI-0003', '2026-11-18T14:00:00Z', 'TROCADO',          449.90, 20.00,  469.90)
) AS v(codigo, cli_codigo, dt_pedido, status, subtotal, frete, total)
JOIN "CLIENTE" c ON c.codigo = v.cli_codigo
JOIN LATERAL (
  SELECT id, bairro, cep, cidade, complemento, estado, logradouro, numero, observacoes, pais, tipo_logradouro, tipo_residencia
  FROM "ENDERECO" WHERE cliente_id = c.id AND entrega = TRUE ORDER BY id LIMIT 1
) e ON TRUE
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO "ITEM_PEDIDO" (pedido_id, produto_variacao_id, quantidade, preco_unitario)
SELECT p.id, v.variacao_id, v.qtd, v.preco
FROM (VALUES
  ('RW-2026-0001',  4, 1, 449.90),
  ('RW-2026-0002', 11, 1, 550.99),
  ('RW-2026-0003', 18, 1, 999.90),
  ('RW-2026-0004',  4, 1, 449.90),
  ('RW-2026-0004', 11, 1, 550.99),
  ('RW-2026-0005',  4, 1, 449.90)
) AS v(ped_codigo, variacao_id, qtd, preco)
JOIN "PEDIDO" p ON p.codigo = v.ped_codigo
WHERE NOT EXISTS (
  SELECT 1 FROM "ITEM_PEDIDO" ip WHERE ip.pedido_id = p.id AND ip.produto_variacao_id = v.variacao_id
);

INSERT INTO "PAGAMENTO_PEDIDO" (pedido_id, forma_pagamento, valor, cartao_id, cupom_id)
SELECT p.id, 'CARTAO_CREDITO', p.valor_total, card.id, NULL
FROM "PEDIDO" p
JOIN LATERAL (
  SELECT id FROM "CARTAO" WHERE cliente_id = p.cliente_id ORDER BY preferencial DESC, id LIMIT 1
) card ON TRUE
WHERE p.codigo LIKE 'RW-2026-%'
  AND NOT EXISTS (SELECT 1 FROM "PAGAMENTO_PEDIDO" pp WHERE pp.pedido_id = p.id);

-- ============================================================================
-- 8. SOLICITAÇÕES DE TROCA DE DEMONSTRAÇÃO
-- ============================================================================
-- 8.1 Troca concluída (TROCADO) com cupom já gerado
INSERT INTO "TROCA" (
  codigo, pedido_id, cliente_id, status, tipo, motivo, valor_total,
  dt_solicitacao, dt_autorizacao, admin_autorizacao, dt_recebimento, admin_recebimento,
  retornou_ao_estoque, cupom_id, notificacao_cliente, dt_notificacao
)
SELECT
  'TRC-2026-0001', p.id, p.cliente_id, 'TROCADO', 'TOTAL', 'Numeração ficou justa', 449.90,
  '2026-11-19T10:00:00Z', '2026-11-19T11:00:00Z', 'Administrador', '2026-11-20T09:00:00Z', 'Administrador',
  TRUE, cup.id, 'Recebimento confirmado e cupom de troca gerado.', '2026-11-20T09:00:00Z'
FROM "PEDIDO" p
JOIN "CUPOM" cup ON cup.codigo = 'TROCA-CLI0003-01'
WHERE p.codigo = 'RW-2026-0005'
ON CONFLICT (codigo) DO NOTHING;

-- 8.2 Troca pendente de análise (EM TROCA) — pronta para testar ACEITAR ou RECUSAR
INSERT INTO "TROCA" (
  codigo, pedido_id, cliente_id, status, tipo, motivo, valor_total, dt_solicitacao
)
SELECT
  'TRC-2026-0002', p.id, p.cliente_id, 'EM TROCA', 'TOTAL', 'Preferência por outro modelo de amortecimento', 550.99,
  '2026-11-29T14:00:00Z'
FROM "PEDIDO" p
WHERE p.codigo = 'PED-ANL-0004'
ON CONFLICT (codigo) DO NOTHING;

-- 8.3 Troca recusada (TROCA RECUSADA) com notificação ao cliente
INSERT INTO "TROCA" (
  codigo, pedido_id, cliente_id, status, tipo, motivo, valor_total,
  dt_solicitacao, dt_autorizacao, admin_autorizacao, notificacao_cliente, dt_notificacao
)
SELECT
  'TRC-2026-0003', p.id, p.cliente_id, 'TROCA RECUSADA', 'TOTAL', 'Troca por arrependimento', 449.90,
  '2026-11-25T09:00:00Z', '2026-11-25T16:00:00Z', 'Administrador',
  'Sua solicitação de troca TRC-2026-0003 referente ao pedido PED-ANL-0006 foi RECUSADA. Motivo: Produto fora do prazo de troca.',
  '2026-11-25T16:00:00Z'
FROM "PEDIDO" p
WHERE p.codigo = 'PED-ANL-0006'
ON CONFLICT (codigo) DO NOTHING;

-- Itens das trocas
INSERT INTO "ITEM_TROCA" (troca_id, item_pedido_id, produto_variacao_id, quantidade, preco_unitario, subtotal)
SELECT t.id, ip.id, ip.produto_variacao_id, ip.quantidade, ip.preco_unitario, ip.quantidade * ip.preco_unitario
FROM "TROCA" t
JOIN "ITEM_PEDIDO" ip ON ip.pedido_id = t.pedido_id
WHERE t.codigo IN ('TRC-2026-0001', 'TRC-2026-0002', 'TRC-2026-0003')
  AND NOT EXISTS (SELECT 1 FROM "ITEM_TROCA" it WHERE it.troca_id = t.id AND it.item_pedido_id = ip.id);

-- ============================================================================
-- 9. PREFERÊNCIAS INICIAIS PARA O CHATBOT DE RECOMENDAÇÃO
-- ============================================================================
INSERT INTO "PREFERENCIA_CLIENTE" (cliente_id, numeracao_habitual, objetivo_principal, terreno_preferido, marcas_preferidas, orcamento_maximo)
SELECT c.id, v.num, v.obj, v.terreno, v.marcas::jsonb, v.orc
FROM (VALUES
  ('CLI-0001', 41, 'TREINO DIÁRIO',   'ASFALTO', '["Olympikus", "Nike"]',   800.00),
  ('CLI-0002', 42, 'LONGA DISTÂNCIA', 'ASFALTO', '["Nike", "Saucony"]',     1400.00),
  ('CLI-0003', 38, 'COMPETIÇÃO',      'ASFALTO', '["Nike", "Adidas"]',     2000.00)
) AS v(codigo, num, obj, terreno, marcas, orc)
JOIN "CLIENTE" c ON c.codigo = v.codigo
ON CONFLICT (cliente_id) DO NOTHING;

-- ============================================================================
-- 10. AJUSTE DAS SEQUENCES PARA NOVOS REGISTROS VIA APLICAÇÃO
-- ============================================================================
SELECT setval('cliente_codigo_seq', GREATEST(5, (SELECT COALESCE(MAX(id), 0) FROM "CLIENTE")), true);
SELECT setval('pedido_codigo_seq',  GREATEST(5, (SELECT COUNT(*) FROM "PEDIDO" WHERE codigo LIKE 'RW-2026-%')), true);
SELECT setval('troca_codigo_seq',   GREATEST(3, (SELECT COUNT(*) FROM "TROCA"  WHERE codigo LIKE 'TRC-2026-%')), true);

COMMIT;

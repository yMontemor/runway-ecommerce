/**
 * RunWay E-Commerce — Seed Controlado de Perfis Distintos para Chatbot Generativo
 *
 * Popula de forma transacional, identificável (PED-CHAT-*), idempotente e reversível
 * históricos de compras distintos para CLI-0005 (Carlos Roberto Mendes) e CLI-0006 (Maria Oliveira Santos),
 * exclusivamente no banco principal "runway" (preservando integralmente "runway_test").
 *
 * Uso:
 *   node scripts/seed-perfis-chatbot.js --target=runway           # Insere pedidos e preferências faltantes
 *   node scripts/seed-perfis-chatbot.js --target=runway --status  # Exibe resumo atual (somente leitura)
 *   node scripts/seed-perfis-chatbot.js --target=runway --remove  # Reverte apenas registros PED-CHAT-* e estorna estoque
 */

const { Client } = require('pg');

const TARGET_ARG = process.argv.find(a => a.startsWith('--target='));
const TARGET_DB = TARGET_ARG ? TARGET_ARG.split('=')[1] : '';
const MODE_STATUS = process.argv.includes('--status');
const MODE_REMOVE = process.argv.includes('--remove');

if (TARGET_DB !== 'runway') {
  console.error(
    `[BLOQUEIO DE SEGURANÇA] Este seed opera exclusivamente em --target=runway para preservar os gabaritos de runway_test. Informado: "${TARGET_DB || '(vazio)'}".`
  );
  process.exit(1);
}

const DB_CONFIG = {
  host: process.env.PGHOST || 'localhost',
  port: Number(process.env.PGPORT) || 5432,
  user: process.env.PGUSER || 'postgres',
  password: process.env.PGPASSWORD || '123',
  database: 'runway'
};

const PERFIS_PLANEJADOS = [
  {
    codigoCliente: 'CLI-0005',
    preferencia: {
      numeracaoHabitual: 42,
      objetivoPrincipal: 'TRAIL',
      terrenoPreferido: 'TRAIL',
      marcasPreferidas: ['Salomon', 'Nike', 'Asics', 'Olympikus'],
      orcamentoMaximo: 1200.0
    },
    pedidos: [
      {
        codigo: 'PED-CHAT-0001',
        dataPedido: '2026-08-10T14:00:00Z',
        itens: [{ codigoProduto: 'salomon_speedcross', tamanho: 42, quantidade: 1 }]
      },
      {
        codigo: 'PED-CHAT-0002',
        dataPedido: '2026-09-05T16:30:00Z',
        itens: [
          { codigoProduto: 'nike_pegasus_trail', tamanho: 42, quantidade: 1 },
          { codigoProduto: 'olympikus_corre_trilha_3', tamanho: 42, quantidade: 1 }
        ]
      },
      {
        codigo: 'PED-CHAT-0003',
        dataPedido: '2026-10-12T11:20:00Z',
        itens: [{ codigoProduto: 'asics_nimbus_26', tamanho: 42, quantidade: 1 }]
      },
      {
        codigo: 'PED-CHAT-0004',
        dataPedido: '2026-11-02T18:10:00Z',
        itens: [{ codigoProduto: 'nike_vomero_18', tamanho: 42, quantidade: 1 }]
      }
    ]
  },
  {
    codigoCliente: 'CLI-0006',
    preferencia: {
      numeracaoHabitual: 38,
      objetivoPrincipal: 'COMPETIÇÃO',
      terrenoPreferido: 'ASFALTO',
      marcasPreferidas: ['Nike', 'Saucony', 'Adidas', 'Olympikus'],
      orcamentoMaximo: 1800.0
    },
    pedidos: [
      {
        codigo: 'PED-CHAT-0005',
        dataPedido: '2026-08-18T10:15:00Z',
        itens: [{ codigoProduto: 'olympikus_corre_turbo', tamanho: 38, quantidade: 1 }]
      },
      {
        codigo: 'PED-CHAT-0006',
        dataPedido: '2026-09-14T15:40:00Z',
        itens: [{ codigoProduto: 'saucony_endorphin_speed_5', tamanho: 38, quantidade: 1 }]
      },
      {
        codigo: 'PED-CHAT-0007',
        dataPedido: '2026-10-20T09:50:00Z',
        itens: [{ codigoProduto: 'adidas_adizero_boston', tamanho: 38, quantidade: 1 }]
      },
      {
        codigo: 'PED-CHAT-0008',
        dataPedido: '2026-11-08T19:00:00Z',
        itens: [
          { codigoProduto: 'nike_vaporfly_4', tamanho: 38, quantidade: 1 },
          { codigoProduto: 'adidas_adios_pro_4', tamanho: 38, quantidade: 1 }
        ]
      }
    ]
  }
];

async function exibirStatus(client) {
  const res = await client.query(`
    SELECT c.codigo, c.nome,
           COUNT(DISTINCT p.id) FILTER (WHERE p.codigo LIKE 'PED-CHAT-%') AS pedidos_chat,
           COUNT(DISTINCT p.id) AS total_pedidos,
           pref.numeracao_habitual, pref.objetivo_principal, pref.terreno_preferido
    FROM "CLIENTE" c
    LEFT JOIN "PEDIDO" p ON p.cliente_id = c.id
    LEFT JOIN "PREFERENCIA_CLIENTE" pref ON pref.cliente_id = c.id
    WHERE c.codigo IN ('CLI-0005', 'CLI-0006')
    GROUP BY c.id, c.codigo, c.nome, pref.numeracao_habitual, pref.objetivo_principal, pref.terreno_preferido
    ORDER BY c.codigo;
  `);
  console.table(res.rows);
}

async function removerSeed(client) {
  await client.query('BEGIN');
  try {
    const itensRes = await client.query(`
      SELECT ip.produto_variacao_id, ip.quantidade
      FROM "ITEM_PEDIDO" ip
      JOIN "PEDIDO" p ON ip.pedido_id = p.id
      WHERE p.codigo LIKE 'PED-CHAT-%';
    `);

    for (const row of itensRes.rows) {
      await client.query(
        `UPDATE "ESTOQUE" SET quantidade = quantidade + $1 WHERE produto_variacao_id = $2;`,
        [row.quantidade, row.produto_variacao_id]
      );
    }

    await client.query(`
      DELETE FROM "PAGAMENTO_PEDIDO"
      WHERE pedido_id IN (SELECT id FROM "PEDIDO" WHERE codigo LIKE 'PED-CHAT-%');
    `);
    await client.query(`
      DELETE FROM "ITEM_PEDIDO"
      WHERE pedido_id IN (SELECT id FROM "PEDIDO" WHERE codigo LIKE 'PED-CHAT-%');
    `);
    const delPed = await client.query(`DELETE FROM "PEDIDO" WHERE codigo LIKE 'PED-CHAT-%';`);
    const delPref = await client.query(`
      DELETE FROM "PREFERENCIA_CLIENTE"
      WHERE cliente_id IN (SELECT id FROM "CLIENTE" WHERE codigo IN ('CLI-0005', 'CLI-0006'));
    `);

    await client.query('COMMIT');
    console.log(
      `[OK] Remoção concluída: ${delPed.rowCount} pedido(s) PED-CHAT-* removidos, estoque estornado e ${delPref.rowCount} preferência(s) removida(s).`
    );
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

async function aplicarSeed(client) {
  await client.query('BEGIN');
  let pedidosInseridos = 0;
  let itensInseridos = 0;

  try {
    for (const perfil of PERFIS_PLANEJADOS) {
      const cliRes = await client.query(
        `SELECT id, codigo, nome FROM "CLIENTE" WHERE codigo = $1 AND ativo = true;`,
        [perfil.codigoCliente]
      );
      if (cliRes.rowCount === 0) {
        throw new Error(`Cliente ${perfil.codigoCliente} não encontrado ou inativo em runway.`);
      }
      const cliente = cliRes.rows[0];

      const endRes = await client.query(
        `SELECT id, tipo_residencia, tipo_logradouro, logradouro, numero, complemento, bairro, cep, cidade, estado, pais, observacoes
         FROM "ENDERECO" WHERE cliente_id = $1 AND entrega = true ORDER BY id LIMIT 1;`,
        [cliente.id]
      );
      if (endRes.rowCount === 0) {
        throw new Error(`Cliente ${perfil.codigoCliente} não possui endereço de entrega.`);
      }
      const end = endRes.rows[0];

      const cardRes = await client.query(
        `SELECT id FROM "CARTAO" WHERE cliente_id = $1 ORDER BY preferencial DESC, id LIMIT 1;`,
        [cliente.id]
      );
      if (cardRes.rowCount === 0) {
        throw new Error(`Cliente ${perfil.codigoCliente} não possui cartão cadastrado.`);
      }
      const cartaoId = cardRes.rows[0].id;

      // Upsert de preferência explícita do cliente
      await client.query(
        `INSERT INTO "PREFERENCIA_CLIENTE"
          (cliente_id, numeracao_habitual, objetivo_principal, terreno_preferido, marcas_preferidas, orcamento_maximo, dt_atualizacao)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, NOW())
         ON CONFLICT (cliente_id) DO UPDATE SET
          numeracao_habitual = EXCLUDED.numeracao_habitual,
          objetivo_principal = EXCLUDED.objetivo_principal,
          terreno_preferido = EXCLUDED.terreno_preferido,
          marcas_preferidas = EXCLUDED.marcas_preferidas,
          orcamento_maximo = EXCLUDED.orcamento_maximo,
          dt_atualizacao = NOW();`,
        [
          cliente.id,
          perfil.preferencia.numeracaoHabitual,
          perfil.preferencia.objetivoPrincipal,
          perfil.preferencia.terrenoPreferido,
          JSON.stringify(perfil.preferencia.marcasPreferidas),
          perfil.preferencia.orcamentoMaximo
        ]
      );

      for (const ped of perfil.pedidos) {
        const existePed = await client.query(`SELECT id FROM "PEDIDO" WHERE codigo = $1;`, [ped.codigo]);
        if (existePed.rowCount > 0) {
          continue; // Idempotente: preserva pedido já existente
        }

        let subtotal = 0;
        const itensResolvidos = [];

        for (const item of ped.itens) {
          const varRes = await client.query(
            `SELECT pv.id AS variacao_id, pr.preco, e.quantidade AS estoque
             FROM "PRODUTO_VARIACAO" pv
             JOIN "PRODUTO" pr ON pv.produto_id = pr.id
             JOIN "ESTOQUE" e ON e.produto_variacao_id = pv.id
             WHERE pr.codigo = $1 AND pv.tamanho = $2 AND pr.ativo = true AND pv.ativo = true
             FOR UPDATE OF e;`,
            [item.codigoProduto, item.tamanho]
          );

          if (varRes.rowCount === 0) {
            throw new Error(`Variação ${item.codigoProduto} tam ${item.tamanho} não encontrada ou inativa.`);
          }

          const v = varRes.rows[0];
          if (v.estoque < item.quantidade) {
            throw new Error(
              `Estoque insuficiente para ${item.codigoProduto} tam ${item.tamanho} (disp=${v.estoque}, req=${item.quantidade}).`
            );
          }

          const precoUnitario = Number(v.preco);
          subtotal += precoUnitario * item.quantidade;
          itensResolvidos.push({
            variacaoId: v.variacao_id,
            quantidade: item.quantidade,
            precoUnitario
          });
        }

        const valorFrete = 20.0;
        const valorTotal = Number((subtotal + valorFrete).toFixed(2));
        subtotal = Number(subtotal.toFixed(2));

        const pedIns = await client.query(
          `INSERT INTO "PEDIDO" (
            codigo, cliente_id, endereco_entrega_id, dt_pedido, status, subtotal, valor_frete, valor_total,
            entrega_tipo_residencia, entrega_tipo_logradouro, entrega_logradouro, entrega_numero,
            entrega_complemento, entrega_bairro, entrega_cep, entrega_cidade, entrega_estado, entrega_pais, entrega_observacoes
          ) VALUES (
            $1, $2, $3, $4::timestamptz, 'ENTREGUE', $5, $6, $7,
            $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18
          ) RETURNING id;`,
          [
            ped.codigo,
            cliente.id,
            end.id,
            ped.dataPedido,
            subtotal,
            valorFrete,
            valorTotal,
            end.tipo_residencia,
            end.tipo_logradouro,
            end.logradouro,
            end.numero,
            end.complemento,
            end.bairro,
            end.cep,
            end.cidade,
            end.estado,
            end.pais,
            end.observacoes
          ]
        );

        const pedidoId = pedIns.rows[0].id;
        pedidosInseridos++;

        for (const it of itensResolvidos) {
          await client.query(
            `INSERT INTO "ITEM_PEDIDO" (pedido_id, produto_variacao_id, quantidade, preco_unitario)
             VALUES ($1, $2, $3, $4);`,
            [pedidoId, it.variacaoId, it.quantidade, it.precoUnitario]
          );
          await client.query(
            `UPDATE "ESTOQUE" SET quantidade = quantidade - $1 WHERE produto_variacao_id = $2;`,
            [it.quantidade, it.variacaoId]
          );
          itensInseridos++;
        }

        await client.query(
          `INSERT INTO "PAGAMENTO_PEDIDO" (pedido_id, forma_pagamento, valor, cartao_id)
           VALUES ($1, 'CARTAO_CREDITO', $2, $3);`,
          [pedidoId, valorTotal, cartaoId]
        );
      }
    }

    await client.query('COMMIT');
    console.log(`[OK] Seed concluído em runway: ${pedidosInseridos} pedido(s) e ${itensInseridos} item(ns) inseridos.`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

(async () => {
  const client = new Client(DB_CONFIG);
  await client.connect();
  try {
    if (MODE_STATUS) {
      await exibirStatus(client);
    } else if (MODE_REMOVE) {
      await removerSeed(client);
      await exibirStatus(client);
    } else {
      await aplicarSeed(client);
      await exibirStatus(client);
    }
  } finally {
    await client.end();
  }
})().catch(err => {
  console.error('[ERRO]', err.message);
  process.exit(1);
});

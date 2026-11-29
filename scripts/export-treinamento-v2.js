/**
 * RunWay E-Commerce — Exportador Local Anonimizado V2 para Treinamento SFT (Fase E1)
 *
 * Lê exclusivamente o banco principal "runway" (somente leitura):
 * - Catálogo ativo completo com fichas técnicas e estoque por numeração.
 * - Vendas válidas e preferências, excluindo clientes de teste automatizado (Cypress).
 * - Distingue origem: "venda_real_rw", "seed_analise_ped_anl", "simulacao_demo_ped_chat".
 * - Avaliações reais do chatbot (positivas e negativas) com rastreabilidade, sem inventar dados.
 *
 * Uso:
 *   node scripts/export-treinamento-v2.js [--out=scratch/dataset_sft_v2/raw]
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Client } = require('pg');

const outArg = process.argv.find(a => a.startsWith('--out='));
const OUT_DIR = path.resolve(process.cwd(), outArg ? outArg.split('=')[1] : 'scratch/dataset_sft_v2/raw');

function anonimizarCliente(codigoCliente) {
  const digest = crypto.createHash('sha256').update(`runway-v2-anon-${codigoCliente}`).digest('hex').slice(0, 8);
  return `corredor_${digest}`;
}

(async () => {
  const client = new Client({
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT) || 5432,
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || '123',
    database: 'runway'
  });

  await client.connect();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  try {
    // 1. Catálogo ativo completo
    const prodRes = await client.query(`
      SELECT p.codigo, p.nome, p.marca, p.categoria, p.categorias_secundarias,
             p.preco, p.peso_gramas, p.drop_mm, p.cor, p.tecnologias, p.descricao,
             COALESCE(JSON_AGG(
               JSON_BUILD_OBJECT('tamanho', pv.tamanho, 'estoque', COALESCE(e.quantidade, 0))
               ORDER BY pv.tamanho
             ) FILTER (WHERE pv.ativo = true), '[]'::json) AS variacoes
      FROM "PRODUTO" p
      LEFT JOIN "PRODUTO_VARIACAO" pv ON pv.produto_id = p.id
      LEFT JOIN "ESTOQUE" e ON e.produto_variacao_id = pv.id
      WHERE p.ativo = true
      GROUP BY p.id
      ORDER BY p.id;
    `);

    // 2. Histórico anonimizado de vendas válidas (excluindo clientes de teste Cypress)
    const vendasRes = await client.query(`
      SELECT c.codigo AS codigo_cliente,
             pref.numeracao_habitual,
             pref.objetivo_principal,
             pref.terreno_preferido,
             pref.marcas_preferidas,
             pref.orcamento_maximo,
             p.codigo AS codigo_pedido,
             p.dt_pedido,
             p.status,
             CASE
               WHEN p.codigo LIKE 'PED-CHAT-%' THEN 'simulacao_demo_ped_chat'
               WHEN p.codigo LIKE 'PED-ANL-%' THEN 'seed_analise_ped_anl'
               ELSE 'venda_real_rw'
             END AS origem_dado,
             pr.codigo AS codigo_produto,
             pr.nome AS nome_produto,
             pr.marca,
             pr.categoria,
             pv.tamanho,
             ip.quantidade,
             ip.preco_unitario
      FROM "CLIENTE" c
      JOIN "PEDIDO" p ON p.cliente_id = c.id
      JOIN "ITEM_PEDIDO" ip ON ip.pedido_id = p.id
      JOIN "PRODUTO_VARIACAO" pv ON ip.produto_variacao_id = pv.id
      JOIN "PRODUTO" pr ON pv.produto_id = pr.id
      LEFT JOIN "PREFERENCIA_CLIENTE" pref ON pref.cliente_id = c.id
      WHERE c.ativo = true
        AND c.nome NOT ILIKE '%Cypress%'
        AND c.email NOT ILIKE '%cypress%'
        AND p.status IN ('APROVADA', 'EM TRANSPORTE', 'ENTREGUE', 'EM TROCA', 'TROCA AUTORIZADA', 'TROCADO')
      ORDER BY c.codigo, p.dt_pedido DESC;
    `);

    const perfisPorCliente = {};
    for (const row of vendasRes.rows) {
      const anonId = anonimizarCliente(row.codigo_cliente);
      if (!perfisPorCliente[anonId]) {
        perfisPorCliente[anonId] = {
          cliente_anon: anonId,
          preferencias: row.numeracao_habitual || row.objetivo_principal ? {
            numeracao_habitual: row.numeracao_habitual,
            objetivo_principal: row.objetivo_principal,
            terreno_preferido: row.terreno_preferido,
            marcas_preferidas: row.marcas_preferidas,
            orcamento_maximo: row.orcamento_maximo ? Number(row.orcamento_maximo) : null
          } : null,
          compras: []
        };
      }
      perfisPorCliente[anonId].compras.push({
        origem_dado: row.origem_dado,
        data: row.dt_pedido,
        status: row.status,
        produto: row.codigo_produto,
        nome: row.nome_produto,
        marca: row.marca,
        categoria: row.categoria,
        tamanho: row.tamanho,
        quantidade: row.quantidade,
        preco_unitario: Number(row.preco_unitario)
      });
    }

    // 3. Feedbacks reais persistidos no banco principal (excluindo eventual cliente Cypress)
    const fbRes = await client.query(`
      SELECT a.id AS avaliacao_id,
             c.codigo AS codigo_cliente,
             cv.codigo AS codigo_conversa,
             a.util,
             a.comentario,
             a.dt_avaliacao,
             m_user.conteudo AS pergunta,
             m_ast.conteudo AS resposta,
             m_ast.versao_modelo,
             m_ast.produtos_recomendados
      FROM "AVALIACAO_CHATBOT" a
      JOIN "MENSAGEM_CHATBOT" m_ast ON a.mensagem_id = m_ast.id
      JOIN "CONVERSA_CHATBOT" cv ON m_ast.conversa_id = cv.id
      JOIN "CLIENTE" c ON a.cliente_id = c.id
      LEFT JOIN LATERAL (
        SELECT conteudo FROM "MENSAGEM_CHATBOT" u
        WHERE u.conversa_id = m_ast.conversa_id AND u.remetente = 'USER' AND u.id < m_ast.id
        ORDER BY u.id DESC LIMIT 1
      ) m_user ON true
      WHERE c.nome NOT ILIKE '%Cypress%'
        AND c.email NOT ILIKE '%cypress%'
      ORDER BY a.id;
    `);

    const feedbacks = fbRes.rows.map(r => ({
      avaliacao_id: r.avaliacao_id,
      cliente_anon: anonimizarCliente(r.codigo_cliente),
      codigo_conversa: r.codigo_conversa,
      util: r.util,
      comentario: r.comentario,
      dt_avaliacao: r.dt_avaliacao,
      versao_modelo: r.versao_modelo,
      pergunta: r.pergunta,
      resposta: r.resposta,
      produtos_recomendados: r.produtos_recomendados
    }));

    const sintese = {
      gerado_em_utc: new Date().toISOString(),
      banco_origem: 'runway',
      catalogo_total: prodRes.rowCount,
      perfis_total: Object.keys(perfisPorCliente).length,
      itens_venda_validos_exportados: vendasRes.rowCount,
      feedbacks_reais_total: feedbacks.length,
      catalogo: prodRes.rows,
      perfis_anonimizados: Object.values(perfisPorCliente),
      feedbacks_reais: feedbacks
    };

    fs.writeFileSync(path.join(OUT_DIR, 'export_v2_sintese.json'), JSON.stringify(sintese, null, 2), 'utf8');
    console.log('[OK] Exportação V2 concluída:', {
      catalogo: sintese.catalogo_total,
      perfis: sintese.perfis_total,
      itens_venda_validos: sintese.itens_venda_validos_exportados,
      feedbacks_reais: sintese.feedbacks_reais_total,
      arquivo: path.join(OUT_DIR, 'export_v2_sintese.json')
    });
  } finally {
    await client.end();
  }
})();

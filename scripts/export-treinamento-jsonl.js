/**
 * RunWay E-Commerce — Exportador Local Anonimizado para Treinamento (JSONL)
 *
 * Uso local exclusivo (sem endpoint HTTP público).
 * Lê catálogo, vendas (diferenciando origem "real" vs "sintetico") e feedbacks persistidos.
 * Anonimiza identificadores pessoais (não exporta nome, e-mail, CPF, telefone ou endereço).
 * Separa feedbacks positivos (Útil -> SFT) de negativos (Não útil -> revisão/DPO, nunca como exemplo positivo).
 *
 * Execução:
 *   node scripts/export-treinamento-jsonl.js [--db=runway] [--out=scratch/export_treinamento]
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Client } = require('pg');

const dbArg = process.argv.find(a => a.startsWith('--db='));
const outArg = process.argv.find(a => a.startsWith('--out='));
const DATABASE = dbArg ? dbArg.split('=')[1] : 'runway';
const OUT_DIR = path.resolve(process.cwd(), outArg ? outArg.split('=')[1] : 'scratch/export_treinamento');

function anonimizarCliente(codigoCliente) {
  const digest = crypto.createHash('sha256').update(`runway-anon-${codigoCliente}`).digest('hex').slice(0, 10);
  return `runner_${digest}`;
}

(async () => {
  const client = new Client({
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT) || 5432,
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || '123',
    database: DATABASE
  });

  await client.connect();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  try {
    // 1. Catálogo consolidado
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

    // 2. Histórico anonimizado de compras válidas + preferências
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
             CASE WHEN p.codigo LIKE 'PED-CHAT-%' OR p.codigo LIKE 'PED-ANL-%' THEN 'sintetico' ELSE 'real' END AS origem_dado,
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
      WHERE p.status IN ('APROVADA', 'EM TRANSPORTE', 'ENTREGUE', 'EM TROCA', 'TROCA AUTORIZADA', 'TROCADO')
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

    // 3. Interações avaliadas (pergunta USER imediatamente anterior + resposta ASSISTANT + avaliação)
    const msgRes = await client.query(`
      WITH turnos AS (
        SELECT m_ast.id AS resposta_id,
               m_ast.conversa_id,
               c.codigo AS codigo_cliente,
               m_ast.conteudo AS resposta,
               m_ast.versao_modelo,
               m_ast.produtos_recomendados,
               m_ast.dt_envio AS dt_resposta,
               av.util,
               av.comentario,
               av.dt_avaliacao,
               (
                 SELECT m_usr.conteudo
                 FROM "MENSAGEM_CHATBOT" m_usr
                 WHERE m_usr.conversa_id = m_ast.conversa_id
                   AND m_usr.remetente = 'USER'
                   AND m_usr.dt_envio <= m_ast.dt_envio
                 ORDER BY m_usr.dt_envio DESC, m_usr.id DESC
                 LIMIT 1
               ) AS pergunta
        FROM "MENSAGEM_CHATBOT" m_ast
        JOIN "CONVERSA_CHATBOT" conv ON conv.id = m_ast.conversa_id
        JOIN "CLIENTE" c ON c.id = conv.cliente_id
        JOIN "AVALIACAO_CHATBOT" av ON av.mensagem_id = m_ast.id
        WHERE m_ast.remetente = 'ASSISTANT'
      )
      SELECT * FROM turnos WHERE pergunta IS NOT NULL ORDER BY dt_resposta;
    `);

    const positivosJsonl = [];
    const negativosJsonl = [];

    for (const t of msgRes.rows) {
      const anonId = anonimizarCliente(t.codigo_cliente);
      const registro = {
        metadata: {
          origem_dado: 'feedback_real',
          cliente_anon: anonId,
          versao_modelo: t.versao_modelo,
          produtos_recomendados: t.produtos_recomendados,
          avaliacao_util: t.util,
          comentario: t.comentario || null
        },
        messages: [
          {
            role: 'system',
            content: 'Você é o assistente especialista em tênis de corrida da RunWay. Recomende apenas produtos do catálogo real fornecido no contexto.'
          },
          { role: 'user', content: t.pergunta },
          { role: 'assistant', content: t.resposta }
        ]
      };

      if (t.util === true) {
        positivosJsonl.push(JSON.stringify(registro));
      } else {
        // Respostas marcadas como "Não útil" NÃO entram como exemplos positivos de SFT
        negativosJsonl.push(JSON.stringify(registro));
      }
    }

    fs.writeFileSync(
      path.join(OUT_DIR, 'catalogo_e_perfis_sintese.json'),
      JSON.stringify({
        gerado_em_utc: new Date().toISOString(),
        banco_origem: DATABASE,
        catalogo: prodRes.rows,
        perfis_anonimizados: Object.values(perfisPorCliente)
      }, null, 2),
      'utf8'
    );

    fs.writeFileSync(path.join(OUT_DIR, 'feedbacks_positivos_sft.jsonl'), positivosJsonl.join('\n') + (positivosJsonl.length ? '\n' : ''), 'utf8');
    fs.writeFileSync(path.join(OUT_DIR, 'feedbacks_negativos_revisao.jsonl'), negativosJsonl.join('\n') + (negativosJsonl.length ? '\n' : ''), 'utf8');

    console.log(`[OK] Exportação local concluída em: ${OUT_DIR}`);
    console.log(` - Produtos exportados: ${prodRes.rowCount}`);
    console.log(` - Perfis anonimizados com compras: ${Object.keys(perfisPorCliente).length}`);
    console.log(` - Feedbacks positivos (SFT): ${positivosJsonl.length}`);
    console.log(` - Feedbacks negativos (Revisão/DPO): ${negativosJsonl.length}`);
  } finally {
    await client.end();
  }
})().catch(err => {
  console.error('[ERRO]', err.message);
  process.exit(1);
});

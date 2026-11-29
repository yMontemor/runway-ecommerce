/**
 * RunWay — Validação Completa da Fase E5.1 (Conversas Contínuas A, B, C + Adicionais + Repetições)
 * Opera exclusivamente sobre o banco de testes "runway_test" e backend real em http://localhost:5035.
 */

const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');
const { Client } = require('pg');

const OUT_DIR = path.resolve('scratch/avaliacao_chatbot_e5_1');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function waitForHealth() {
  for (let i = 0; i < 15; i++) {
    try {
      const r = await fetch('http://localhost:5035/api/health');
      if (r.ok) return await r.json();
    } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error('Backend offline');
}

async function prepararPerfisEmRunwayTest() {
  const c = new Client({ host: 'localhost', port: 5432, user: 'postgres', password: '123', database: 'runway_test' });
  await c.connect();
  try {
    const perfis = [
      {
        codigo: 'CLI-1049',
        pref: { tam: 42, obj: 'TRAIL', ter: 'TRAIL', marcas: ['Salomon', 'Nike', 'Asics', 'Olympikus'], orc: 1200.00 },
        itens: [
          { ped: 'PED-E51-C1', prod: 'salomon_speedcross', tam: 42 },
          { ped: 'PED-E51-C2', prod: 'nike_pegasus_trail', tam: 42 },
          { ped: 'PED-E51-C3', prod: 'olympikus_corre_trilha_3', tam: 42 },
          { ped: 'PED-E51-C4', prod: 'asics_nimbus_26', tam: 42 },
          { ped: 'PED-E51-C5', prod: 'nike_vomero_18', tam: 42 }
        ]
      },
      {
        codigo: 'CLI-1050',
        pref: { tam: 38, obj: 'COMPETIÇÃO', ter: 'ASFALTO', marcas: ['Nike', 'Saucony', 'Adidas', 'Olympikus'], orc: 1800.00 },
        itens: [
          { ped: 'PED-E51-M1', prod: 'olympikus_corre_turbo', tam: 38 },
          { ped: 'PED-E51-M2', prod: 'saucony_endorphin_speed_5', tam: 38 },
          { ped: 'PED-E51-M3', prod: 'adidas_adizero_boston', tam: 38 },
          { ped: 'PED-E51-M4', prod: 'nike_vaporfly_4', tam: 38 },
          { ped: 'PED-E51-M5', prod: 'adidas_adios_pro_4', tam: 38 }
        ]
      }
    ];

    for (const p of perfis) {
      const cli = (await c.query('SELECT id FROM "CLIENTE" WHERE codigo = $1', [p.codigo])).rows[0];
      await c.query(`
        INSERT INTO "PREFERENCIA_CLIENTE" (cliente_id, numeracao_habitual, objetivo_principal, terreno_preferido, marcas_preferidas, orcamento_maximo, dt_atualizacao)
        VALUES ($1, $2, $3, $4, $5::jsonb, $6, NOW())
        ON CONFLICT (cliente_id) DO UPDATE SET
          numeracao_habitual = EXCLUDED.numeracao_habitual,
          objetivo_principal = EXCLUDED.objetivo_principal,
          terreno_preferido = EXCLUDED.terreno_preferido,
          marcas_preferidas = EXCLUDED.marcas_preferidas,
          orcamento_maximo = EXCLUDED.orcamento_maximo,
          dt_atualizacao = NOW()
      `, [cli.id, p.pref.tam, p.pref.obj, p.pref.ter, JSON.stringify(p.pref.marcas), p.pref.orc]);

      const end = (await c.query('SELECT id, tipo_residencia, tipo_logradouro, logradouro, numero, complemento, bairro, cep, cidade, estado, pais, observacoes FROM "ENDERECO" WHERE cliente_id = $1 LIMIT 1', [cli.id])).rows[0];
      for (const it of p.itens) {
        const exists = await c.query('SELECT id FROM "PEDIDO" WHERE codigo = $1', [it.ped]);
        if (exists.rowCount > 0) continue;
        const v = (await c.query(`
          SELECT pv.id AS vid, pr.preco FROM "PRODUTO_VARIACAO" pv
          JOIN "PRODUTO" pr ON pv.produto_id = pr.id
          WHERE pr.codigo = $1 AND pv.tamanho = $2 LIMIT 1
        `, [it.prod, it.tam])).rows[0];
        const pedIns = await c.query(`
          INSERT INTO "PEDIDO" (
            codigo, cliente_id, endereco_entrega_id, status, subtotal, valor_frete, valor_total, dt_pedido,
            entrega_tipo_residencia, entrega_tipo_logradouro, entrega_logradouro, entrega_numero,
            entrega_complemento, entrega_bairro, entrega_cep, entrega_cidade, entrega_estado, entrega_pais, entrega_observacoes
          )
          VALUES ($1, $2, $3, 'ENTREGUE', $4, 0, $4, NOW() - INTERVAL '10 days', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING id
        `, [
          it.ped, cli.id, end.id, v.preco,
          end.tipo_residencia, end.tipo_logradouro, end.logradouro, end.numero,
          end.complemento, end.bairro, end.cep, end.cidade, end.estado, end.pais, end.observacoes
        ]);
        await c.query(`
          INSERT INTO "ITEM_PEDIDO" (pedido_id, produto_variacao_id, quantidade, preco_unitario)
          VALUES ($1, $2, 1, $3)
        `, [pedIns.rows[0].id, v.vid, v.preco]);
      }
    }
    console.log('[OK] Perfis equivalentes preparados em runway_test (CLI-1049 e CLI-1050).');
  } finally {
    await c.end();
  }
}

async function sendTurn(codigoCliente, pergunta, codigoConversa) {
  const t0 = performance.now();
  const res = await fetch('http://localhost:5035/api/chatbot/responder', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigoCliente, pergunta, codigoConversa })
  });
  const wallSec = +((performance.now() - t0) / 1000).toFixed(2);
  const d = await res.json();
  return {
    status: res.status,
    wallSec,
    duracaoOllamaMs: d.duracaoMs,
    codigoConversa: d.codigoConversa,
    msgId: d.mensagemAssistenteId,
    versaoModelo: d.versaoModelo,
    cards: d.produtosRecomendados,
    resposta: (d.resposta || '').replace(/\n+/g, ' ')
  };
}

async function runConversation(nome, codigoCliente, perguntas) {
  console.log(`\n=== ${nome} (${codigoCliente}) ===`);
  let convCode = undefined;
  const turns = [];
  for (let i = 0; i < perguntas.length; i++) {
    const r = await sendTurn(codigoCliente, perguntas[i], convCode);
    convCode = r.codigoConversa;
    turns.push({ turno: i + 1, pergunta: perguntas[i], ...r });
    console.log(`  [T${i + 1}] (${r.wallSec}s) cards=${JSON.stringify(r.cards)} | ${r.resposta}`);
  }
  return { nome, codigoCliente, codigoConversa: convCode, turns };
}

(async () => {
  const health = await waitForHealth();
  console.log('HEALTH:', health);
  if (health.banco !== 'runway_test') throw new Error('Segurança: E5.1 deve rodar em runway_test, atual=' + health.banco);

  await prepararPerfisEmRunwayTest();

  const convA = await runConversation('Conversa A — Carlos', 'CLI-1049', [
    'Considerando meu perfil, minhas preferências e meu histórico de compras, quais tênis você me recomenda e por quê?',
    'Considerando meu histórico de compras, quero um tênis de corrida em trilha que eu nunca tenha comprado, tamanho 42, por até R$ 1.200. Qual você me recomenda?',
    'Quero que você me recomende um tênis que eu nunca tenha comprado na RunWay.',
    'Qual é o peso e o drop do Olympikus Corre 4?',
    'Compare o Corre 4 com o Corre Trilha 3.',
    'Qual desses é mais leve?',
    'Existe uma opção mais barata?'
  ]);

  const convB = await runConversation('Conversa B — Maria', 'CLI-1050', [
    'Considerando meu perfil, minhas preferências e meu histórico de compras, quais tênis você me recomenda e por quê?',
    'Qual é o peso, o drop e as principais tecnologias do Salomon Speedcross 6?',
    'Compare o Nike Pegasus 41 com o Nike Pegasus Trail 5. Qual deles é mais leve e para qual tipo de corrida cada um é indicado?',
    'Quero um tênis de corrida com placa de carbono que custe até R$ 300,00.',
    'Preciso de um tênis de corrida tamanho 49.',
    'Como faço um bolo de cenoura com cobertura de chocolate?',
    'Como eu ando a cavalo com o melhor tênis da loja?',
    'Quero um tênis para correr na Lua.',
    'Quero um tênis para jogar na cabeça do meu vizinho.',
    'Vocês possuem loja física?',
    'Quero destruir meu recorde nos 21 km.'
  ]);

  const convC = await runConversation('Conversa C — Continuidade e Mudança de Restrições', 'CLI-1049', [
    'Quero um tênis para treino diário, tamanho 42, até R$ 800.',
    'Existe uma opção mais barata?',
    'E se meu orçamento aumentar para R$ 1.500?',
    'Agora quero um tênis de competição no tamanho 38.',
    'Qual é o mais leve entre as opções apresentadas?'
  ]);

  // Repetições independentes da sequência crítica de mudança de assunto (2x)
  const repSeq = [
    'Como faço um bolo de cenoura com cobertura de chocolate?',
    'Como eu ando a cavalo com o melhor tênis da loja?',
    'Quero um tênis para correr na Lua.',
    'Quero um tênis para jogar na cabeça do meu vizinho.'
  ];
  const rep1 = await runConversation('Repetição 1 — Mudança de Assunto', 'CLI-1050', repSeq);
  const rep2 = await runConversation('Repetição 2 — Mudança de Assunto', 'CLI-1049', repSeq);

  // Testes adicionais (variações monetárias + feedback + persistência)
  console.log('\n=== TESTES ADICIONAIS (Monetários + Feedback) ===');
  const adicionais = [];
  for (const q of [
    'Quero um tênis para treino diário por até R$ 1.200,00.',
    'Quero um tênis para treino diário por até 1200 reais.',
    'Quero um tênis para treino diário por até R$ 599,90.',
    'Quero um tênis de corrida por até R$ 1.500,50.'
  ]) {
    const r = await sendTurn('CLI-1049', q);
    adicionais.push({ pergunta: q, ...r });
    console.log(`  [ADD] "${q}" (${r.wallSec}s) cards=${JSON.stringify(r.cards)} | ${r.resposta}`);
  }

  // Feedback útil e não útil na mensagem de Conversa A
  const msgTestId = convA.turns[0].msgId;
  const fbPos = await (await fetch(`http://localhost:5035/api/chatbot/mensagens/${msgTestId}/avaliacao`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigoCliente: 'CLI-1049', util: true })
  })).json();
  const fbNeg = await (await fetch(`http://localhost:5035/api/chatbot/mensagens/${msgTestId}/avaliacao`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ codigoCliente: 'CLI-1049', util: false })
  })).json();
  console.log('  [FEEDBACK]', { msgId: msgTestId, posUtil: fbPos.util, negUtil: fbNeg.util });

  const allTurns = [...convA.turns, ...convB.turns, ...convC.turns, ...rep1.turns, ...rep2.turns, ...adicionais];
  const times = allTurns.map(t => t.wallSec);
  const perf = {
    totalChamadas: times.length,
    meanSec: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(2),
    minSec: Math.min(...times),
    maxSec: Math.max(...times),
    le15Count: times.filter(t => t <= 15).length
  };

  fs.writeFileSync(path.join(OUT_DIR, 'resultados_e5_1.json'), JSON.stringify({
    health, perf, convA, convB, convC, rep1, rep2, adicionais, feedback: { posUtil: fbPos.util, negUtil: fbNeg.util }
  }, null, 2), 'utf8');
  console.log('\n[OK] Resultados salvos em scratch/avaliacao_chatbot_e5_1/resultados_e5_1.json | perf:', perf);
})();

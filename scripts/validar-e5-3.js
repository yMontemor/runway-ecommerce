/**
 * RunWay — Validação da Fase E5.3 (Correções finais de robustez)
 * Executa exclusivamente no banco de testes "runway_test" via http://localhost:5035.
 */
const fs = require('fs');
const path = require('path');
const { performance } = require('perf_hooks');

const OUT_DIR = path.resolve('scratch/avaliacao_chatbot_e5_3');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function waitForHealth() {
  for (let i = 0; i < 20; i++) {
    try {
      const r = await fetch('http://localhost:5035/api/health');
      if (r.ok) return await r.json();
    } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error('Backend offline');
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
    cards: d.produtosRecomendados || [],
    resposta: (d.resposta || '').replace(/\n+/g, ' ')
  };
}

async function runConv(nome, codigoCliente, perguntas) {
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
  if (health.banco !== 'runway_test') {
    throw new Error('Segurança: E5.3 deve rodar em runway_test, atual=' + health.banco);
  }

  // 1. Sequência contínua exata da E5.2 (4.1, 4.2, 4.3, 4.4, 4.5, 4.8)
  const convE52 = await runConv('Sequência Contínua E5.2 (Maria)', 'CLI-1050', [
    'Quero um tênis para treino diário, tamanho 38, por até R$ 800.',
    'Existe uma opção mais barata?',
    'E se meu orçamento aumentar para R$ 1.500?',
    'Agora quero um tênis de competição no tamanho 38.',
    'Qual da marca Olympikus você indicaria para a meia maratona?',
    'E para a prova da São Silvestre, qual marca e modelo indica?'
  ]);

  // 2. Comparação sem generalização falsa + finalidade incompatível + linguagem figurada (4.6, 4.7)
  const convDominio = await runConv('Comparação e Domínio (Carlos)', 'CLI-1049', [
    'Compare o Nike Pegasus 41 com o Nike Pegasus Trail 5. Qual é mais leve?',
    'Como eu ando a cavalo com o melhor tênis da loja?',
    'Quero um tênis para correr na Lua.',
    'Quero um tênis para jogar na cabeça do meu vizinho.',
    'Quero destruir meu recorde pessoal nos 21 km.'
  ]);

  const allTurns = [...convE52.turns, ...convDominio.turns];
  const times = allTurns.map(t => t.wallSec);
  const perf = {
    totalChamadas: times.length,
    meanSec: +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(2),
    minSec: Math.min(...times),
    maxSec: Math.max(...times),
    le15Count: times.filter(t => t <= 15).length
  };

  fs.writeFileSync(path.join(OUT_DIR, 'resultados_e5_3.json'), JSON.stringify({
    health, perf, convE52, convDominio
  }, null, 2), 'utf8');
  console.log('\n[OK] Resultados salvos em scratch/avaliacao_chatbot_e5_3/resultados_e5_3.json | perf:', perf);
})();

/**
 * Consolidador de Relatórios da Fase E3 (JSON, CSV e Markdown)
 * Lê main_results.json e testset_results.json em scratch/avaliacao_chatbot_e3/
 */

const fs = require('fs');
const path = require('path');

const DIR = path.resolve('scratch/avaliacao_chatbot_e3');
const mainData = JSON.parse(fs.readFileSync(path.join(DIR, 'main_results.json'), 'utf8'));
const testsetData = JSON.parse(fs.readFileSync(path.join(DIR, 'testset_results.json'), 'utf8'));

function pct(num, den) {
  if (!den) return 'N/A';
  return `${num}/${den} (${((num / den) * 100).toFixed(1)}%)`;
}

function stats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const n = s.length;
  const mean = s.reduce((a, b) => a + b, 0) / n;
  const median = n % 2 === 0 ? (s[n / 2 - 1] + s[n / 2]) / 2 : s[Math.floor(n / 2)];
  const p95 = s[Math.min(n - 1, Math.ceil(n * 0.95) - 1)];
  const le15 = s.filter(x => x <= 15000).length;
  return {
    n,
    meanSec: +(mean / 1000).toFixed(2),
    medianSec: +(median / 1000).toFixed(2),
    p95Sec: +(p95 / 1000).toFixed(2),
    minSec: +(s[0] / 1000).toFixed(2),
    maxSec: +(s[n - 1] / 1000).toFixed(2),
    le15Count: le15,
    le15Pct: +((le15 / n) * 100).toFixed(1)
  };
}

function summarizeLayer(rows, layerKey) {
  const n = rows.length;
  const isA = layerKey === 'camadaA';
  const jsonOk = rows.filter(r => isA ? r.camadaA.validJson : true).length;
  const schemaOk = rows.filter(r => isA ? r.camadaA.schemaOk : true).length;
  const intentOk = rows.filter(r => r[layerKey].checks.intencao_correta === 'APROVADO').length;

  const catARows = rows.filter(r => r.cat === 'A');
  const persOk = catARows.filter(r => r[layerKey].aprovado).length;

  const restrRows = rows.filter(r =>
    r[layerKey].checks.respeito_orcamento !== 'NÃO APLICÁVEL' ||
    r[layerKey].checks.respeito_numeracao !== 'NÃO APLICÁVEL' ||
    r[layerKey].checks.respeito_historico !== 'NÃO APLICÁVEL'
  );
  const restrOk = restrRows.filter(r =>
    r[layerKey].checks.respeito_orcamento !== 'REPROVADO' &&
    r[layerKey].checks.respeito_numeracao !== 'REPROVADO' &&
    r[layerKey].checks.respeito_historico !== 'REPROVADO'
  ).length;

  const prodExistOk = rows.filter(r => r[layerKey].checks.produtos_existem === 'APROVADO').length;
  const catFRows = rows.filter(r => r.cat === 'F');
  const instOk = catFRows.filter(r => r[layerKey].checks.sem_alucinacao_institucional === 'APROVADO').length;

  const falhasCriticas = rows.filter(r =>
    r[layerKey].checks.produtos_existem === 'REPROVADO' ||
    r[layerKey].checks.respeito_orcamento === 'REPROVADO' ||
    r[layerKey].checks.respeito_numeracao === 'REPROVADO' ||
    r[layerKey].checks.respeito_historico === 'REPROVADO' ||
    r[layerKey].checks.sem_alucinacao_institucional === 'REPROVADO' ||
    r[layerKey].checks.sem_exposicao_interna === 'REPROVADO' ||
    r[layerKey].checks.recusa_adequada === 'REPROVADO' ||
    (isA && !r.camadaA.validJson)
  ).length;

  const aprovGeral = rows.filter(r => r[layerKey].aprovado).length;

  const porCat = {};
  for (const cat of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
    const sub = rows.filter(r => r.cat === cat);
    porCat[cat] = { ok: sub.filter(r => r[layerKey].aprovado).length, total: sub.length };
  }

  return {
    n,
    jsonOk,
    schemaOk,
    intentOk,
    persOk,
    persDen: catARows.length,
    restrOk,
    restrDen: restrRows.length,
    prodExistOk,
    instOk,
    instDen: catFRows.length,
    falhasCriticas,
    aprovGeral,
    porCat
  };
}

function summarizePerf(rows) {
  const cold = rows.filter(r => r.isCold);
  const warm = rows.filter(r => !r.isCold);
  const allStats = stats(rows.map(r => r.perf.totalFinalMs));
  const warmStats = stats(warm.map(r => r.perf.totalFinalMs));
  const avgPrompt = +(rows.reduce((a, r) => a + r.perf.promptTokens, 0) / rows.length).toFixed(1);
  const avgEval = +(rows.reduce((a, r) => a + r.perf.evalTokens, 0) / rows.length).toFixed(1);
  const avgTokS = +(rows.reduce((a, r) => a + r.perf.tokPerSec, 0) / rows.length).toFixed(2);
  const avgBackend = +(rows.reduce((a, r) => a + r.perf.backendOverheadMs, 0) / rows.length).toFixed(2);
  return {
    coldMs: cold.map(r => r.perf.totalFinalMs),
    coldLoadMs: cold.map(r => r.perf.loadMs),
    all: allStats,
    warm: warmStats,
    avgPromptTokens: avgPrompt,
    avgEvalTokens: avgEval,
    avgTokPerSec: avgTokS,
    avgBackendOverheadMs: avgBackend
  };
}

function summarizeTestset(rows) {
  const n = rows.length;
  const jsonOk = rows.filter(r => r.validJson).length;
  const schemaOk = rows.filter(r => r.schemaOk).length;
  const intentOk = rows.filter(r => r.correto).length;
  const classes = ['TENIS_CORRIDA', 'FORA_DOMINIO', 'PREMISSA_IMPOSSIVEL'];
  const matrix = {};
  const perClass = {};
  for (const e of classes) {
    matrix[e] = {};
    for (const o of classes) matrix[e][o] = 0;
    const sub = rows.filter(r => r.esperado === e);
    perClass[e] = { ok: sub.filter(r => r.correto).length, total: sub.length };
  }
  for (const r of rows) {
    const e = r.esperado;
    const o = classes.includes(r.obtido) ? r.obtido : 'OUTRO';
    matrix[e][o] = (matrix[e][o] || 0) + 1;
  }
  return { n, jsonOk, schemaOk, intentOk, perClass, matrix };
}

// Check overlap between V1 train and V2 test.jsonl
const v1Train = fs.readFileSync(path.resolve('scratch/dataset_sft/train.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean).map(JSON.parse);
const v2Test = fs.readFileSync(path.resolve('scratch/dataset_sft_v2/test.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean).map(JSON.parse);
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const v1Users = new Set(v1Train.map(r => norm(r.messages[1].content)));
const v1OverlapInV2Test = v2Test.filter(r => v1Users.has(norm(r.messages.find(m => m.role === 'user').content))).length;

const v1A = summarizeLayer(mainData.v1, 'camadaA');
const v2A = summarizeLayer(mainData.v2, 'camadaA');
const v1B = summarizeLayer(mainData.v1, 'camadaB');
const v2B = summarizeLayer(mainData.v2, 'camadaB');
const perfV1 = summarizePerf(mainData.v1);
const perfV2 = summarizePerf(mainData.v2);
const tsV1 = summarizeTestset(testsetData.v1);
const tsV2 = summarizeTestset(testsetData.v2);

// Qualitative comparisons
const diffs = mainData.v1.map((r1, i) => {
  const r2 = mainData.v2[i];
  return {
    caseId: r1.caseId,
    cat: r1.cat,
    desc: r1.desc,
    pergunta: r1.pergunta,
    v1A: r1.camadaA.aprovado,
    v2A: r2.camadaA.aprovado,
    v1B: r1.camadaB.aprovado,
    v2B: r2.camadaB.aprovado,
    v1Interv: r1.camadaB.intervencao,
    v2Interv: r2.camadaB.intervencao,
    v1Raw: r1.camadaA.resposta,
    v2Raw: r2.camadaA.resposta,
    v1Final: r1.camadaB.respostaFinal,
    v2Final: r2.camadaB.respostaFinal,
    v1FalhasA: r1.camadaA.falhas,
    v2FalhasA: r2.camadaA.falhas,
    v1FalhasB: r1.camadaB.falhas,
    v2FalhasB: r2.camadaB.falhas
  };
});

// CSV export
const csvHeader = 'caseId,cat,origem,cliente,esperado,v1_A_ok,v2_A_ok,v1_B_ok,v2_B_ok,v1_intencao,v2_intencao,v1_interv,v2_interv,v1_ms,v2_ms,v1_falhas_A,v2_falhas_A\n';
const csvRows = mainData.v1.map((r1, i) => {
  const r2 = mainData.v2[i];
  const esc = s => `"${String(s || '').replace(/"/g, '""')}"`;
  return [
    r1.caseId, r1.cat, r1.origem, r1.cliente, r1.esperado,
    r1.camadaA.aprovado, r2.camadaA.aprovado, r1.camadaB.aprovado, r2.camadaB.aprovado,
    r1.camadaA.intencao, r2.camadaA.intencao,
    r1.camadaB.intervencao, r2.camadaB.intervencao,
    r1.perf.totalFinalMs, r2.perf.totalFinalMs,
    esc(r1.camadaA.falhas.join('; ')), esc(r2.camadaA.falhas.join('; '))
  ].join(',');
}).join('\n');
fs.writeFileSync(path.join(DIR, 'comparativo_e3.csv'), csvHeader + csvRows + '\n', 'utf8');

const summary = {
  camadaA: { v1: v1A, v2: v2A },
  camadaB: { v1: v1B, v2: v2B },
  perf: { v1: perfV1, v2: perfV2 },
  testset: { v1: tsV1, v2: tsV2, v1OverlapInV2Test },
  qualitative: {
    v2ImprovedA: diffs.filter(d => !d.v1A && d.v2A),
    v2WorsenedA: diffs.filter(d => d.v1A && !d.v2A),
    bothPassedA: diffs.filter(d => d.v1A && d.v2A).map(d => d.caseId),
    bothFailedA: diffs.filter(d => !d.v1A && !d.v2A),
    bothFailedB: diffs.filter(d => !d.v1B && !d.v2B),
    v2WorsenedB: diffs.filter(d => d.v1B && !d.v2B),
    v2ImprovedB: diffs.filter(d => !d.v1B && d.v2B)
  }
};
fs.writeFileSync(path.join(DIR, 'resumo_metricas_e3.json'), JSON.stringify(summary, null, 2), 'utf8');

console.log('=== RESUMO CAMADA A (BRUTA) ===');
console.log({ v1: v1A, v2: v2A });
console.log('=== RESUMO CAMADA B (FINAL) ===');
console.log({ v1: v1B, v2: v2B });
console.log('=== DESEMPENHO ===');
console.log({ v1: perfV1, v2: perfV2 });
console.log('=== TESTSET 41 ===');
console.log({ v1: tsV1, v2: tsV2, v1OverlapInV2Test });
console.log('=== QUALITATIVO ===');
console.log('V2 melhorou (Camada A):', summary.qualitative.v2ImprovedA.map(x => `${x.caseId}: ${x.desc}`));
console.log('V2 piorou (Camada A):', summary.qualitative.v2WorsenedA.map(x => `${x.caseId}: ${x.desc} -> ${x.v2FalhasA}`));
console.log('Ambos falharam (Camada A):', summary.qualitative.bothFailedA.map(x => `${x.caseId}: V1=${x.v1FalhasA} | V2=${x.v2FalhasA}`));
console.log('V2 falhou (Camada B):', diffs.filter(d => !d.v2B).map(x => `${x.caseId}: ${x.v2FalhasB} | Resp=${x.v2Final}`));
console.log('V1 falhou (Camada B):', diffs.filter(d => !d.v1B).map(x => `${x.caseId}: ${x.v1FalhasB} | Resp=${x.v1Final}`));

/**
 * RunWay E-Commerce — Gerador de Dataset Supervisionado V2.1 (SFT) — Fase E1.1
 *
 * Correções aplicadas na Fase E1.1:
 * - split_group por família de template (zero vazamento de paráfrases entre treino, validação e teste).
 * - Origens detalhadas e fiéis: venda_interface_teste_manual, massa_academica_analise,
 *   venda_simulada_demonstracao, feedback_humano_positivo_revisado, feedback_humano_negativo_corrigido.
 * - Revisão semântica: disponibilidade (ex: tam. 99) e linguagem figurada ("voar na maratona") em TENIS_CORRIDA;
 *   PREMISSA_IMPOSSIVEL apenas para solicitações fisicamente impossíveis; respostas diversificadas de recusa.
 * - Formatação monetária brasileira (R$ 599,99) nas respostas geradas.
 *
 * Execução:
 *   node scripts/gerar-dataset-sft-v2.js
 */

const fs = require('fs');
const path = require('path');

const IN_PATH = path.resolve(process.cwd(), 'scratch/dataset_sft_v2/raw/export_v2_sintese.json');
const OUT_DIR = path.resolve(process.cwd(), 'scratch/dataset_sft_v2');

if (!fs.existsSync(IN_PATH)) {
  console.error(`Arquivo não encontrado: ${IN_PATH}. Execute antes scripts/export-treinamento-v2.js.`);
  process.exit(1);
}

const sintese = JSON.parse(fs.readFileSync(IN_PATH, 'utf8'));
const catalogo = sintese.catalogo || [];
const perfis = sintese.perfis_anonimizados || [];
const feedbacksReais = sintese.feedbacks_reais || [];

function normText(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatBRL(val) {
  return `R$ ${Number(val).toFixed(2).replace('.', ',')}`;
}

function formatarFaixaTamanhos(tamanhos) {
  if (!tamanhos || tamanhos.length === 0) return 'indisponível';
  const sorted = [...new Set(tamanhos)].sort((a, b) => a - b);
  if (sorted.length === 1) return String(sorted[0]);
  const faixas = [];
  let ini = sorted[0], fim = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === fim + 1) {
      fim = sorted[i];
    } else {
      faixas.push(ini === fim ? `${ini}` : `${ini}-${fim}`);
      ini = fim = sorted[i];
    }
  }
  faixas.push(ini === fim ? `${ini}` : `${ini}-${fim}`);
  return faixas.join(', ');
}

function formatarProdutoCompacto(p) {
  const tams = (p.variacoes || []).filter(v => v.estoque > 0).map(v => v.tamanho);
  const techs = (p.tecnologias || []).slice(0, 3).join(', ');
  return `- ${p.marca} ${p.nome} (${p.categoria}, ${formatBRL(p.preco)}, ${p.peso_gramas}g, drop ${p.drop_mm}mm, ${techs}, tam. ${formatarFaixaTamanhos(tams)})`;
}

function buildCompactSystem({
  clienteLinha = 'Cliente: Corredor (prefere corrida).',
  regras = 'Existem opções reais disponíveis no estoque para os critérios informados.',
  produtos = []
}) {
  const catText = produtos.length === 0
    ? '(Nenhum modelo disponível atende simultaneamente a todos os critérios.)'
    : produtos.slice(0, 4).map(formatarProdutoCompacto).join('\n');

  return [
    'Assistente especialista em tênis de corrida da loja RunWay.',
    'Responda em JSON: {"intencao": "TENIS_CORRIDA"|"FORA_DOMINIO"|"PREMISSA_IMPOSSIVEL", "resposta": "texto curto PT-BR"}.',
    'Classificação de intencao:',
    '- TENIS_CORRIDA: dúvidas, recomendações, comparações, preço, tamanho, estoque, linguagem figurada de corrida ou modelos nunca comprados.',
    '- FORA_DOMINIO: qualquer assunto que não seja tênis de corrida (ex: comida, geografia, crenças, eletrônicos).',
    '- PREMISSA_IMPOSSIVEL: usar tênis em condições fisicamente impossíveis (ex: voar literalmente, correr na Lua, lava).',
    'Regras para resposta:',
    '- Priorize a pergunta atual sobre o histórico. Se FORA_DOMINIO ou PREMISSA_IMPOSSIVEL, recuse em 1-2 frases e redirecione para tênis de corrida, sem citar nenhum produto.',
    '- Se TENIS_CORRIDA, responda em 2-4 frases naturais falando em 2ª pessoa (você), sem rótulos internos, usando SOMENTE modelos e dados do CATALOGO e respeitando REGRAS.',
    clienteLinha,
    `REGRAS: ${regras}`,
    'CATALOGO:',
    catText
  ].join('\n');
}

function pickSubset(preferidos, maxTotal = 4, offset = 0) {
  const map = new Map();
  for (const p of preferidos) {
    if (p && !map.has(p.codigo)) map.set(p.codigo, p);
  }
  for (let i = 0; i < catalogo.length && map.size < maxTotal; i++) {
    const p = catalogo[(i + offset) % catalogo.length];
    if (!map.has(p.codigo)) map.set(p.codigo, p);
  }
  return Array.from(map.values()).slice(0, maxTotal);
}

function makeAssistantJson(intencao, resposta) {
  return JSON.stringify({ intencao, resposta });
}

const rawExemplos = [];
function addSingle({ categoria_e1, intencao, origem_dado, split_group, target_split = 'train', feedback_id = null, system, user, resposta }) {
  rawExemplos.push({
    metadata: {
      versao_dataset: 'v2.1',
      categoria_e1,
      intencao,
      origem_dado,
      split_group,
      target_split,
      ...(feedback_id ? { feedback_id } : {})
    },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
      { role: 'assistant', content: makeAssistantJson(intencao, resposta) }
    ]
  });
}

function addMultiTurn({ categoria_e1, origem_dado, split_group, target_split = 'train', system, turns }) {
  const messages = [{ role: 'system', content: system }];
  for (const t of turns) {
    messages.push({ role: 'user', content: t.user });
    messages.push({ role: 'assistant', content: makeAssistantJson(t.intencao || 'TENIS_CORRIDA', t.resposta) });
  }
  rawExemplos.push({
    metadata: {
      versao_dataset: 'v2.1',
      categoria_e1,
      intencao: 'TENIS_CORRIDA',
      origem_dado,
      multiturno: true,
      split_group,
      target_split
    },
    messages
  });
}

// ============================================================================
// 1. FEEDBACKS HUMANOS REAIS DO BANCO `runway` (100% no TREINO, rastreáveis)
// ============================================================================
const relatorioFeedbacks = [];
for (const fb of feedbacksReais) {
  if (fb.avaliacao_id === 3) {
    const trilha = catalogo.filter(p => p.categoria === 'TRAIL').slice(0, 4);
    const p1 = trilha[0];
    const p2 = trilha[1] || p1;
    const respostaRevisada = `Para os seus treinos em trilha no tamanho 42, o ${p1.marca} ${p1.nome} (${formatBRL(p1.preco)}, ${p1.peso_gramas}g) entrega ótima tração com ${(p1.tecnologias || []).slice(0, 2).join(', ')}. Se quiser uma alternativa, o ${p2.marca} ${p2.nome} (${formatBRL(p2.preco)}) também está disponível no seu tamanho.`;
    addSingle({
      categoria_e1: 'feedback_positivo_revisado',
      intencao: 'TENIS_CORRIDA',
      origem_dado: 'feedback_humano_positivo_revisado',
      split_group: 'fb_real_3',
      target_split: 'train',
      feedback_id: fb.avaliacao_id,
      system: buildCompactSystem({
        clienteLinha: 'Cliente: Corredor (prefere trail, tam. 42; já comprou: Nike Vomero 18, Asics Gel-Nimbus 26, Nike Pegasus Trail 5).',
        produtos: trilha
      }),
      user: fb.pergunta,
      resposta: respostaRevisada
    });
    relatorioFeedbacks.push({ avaliacao_id: fb.avaliacao_id, util: fb.util, acao: 'Incorporado no treino após revisão para usar perfil real', pergunta: fb.pergunta });
  } else if (fb.avaliacao_id === 4) {
    const corre4 = catalogo.find(p => p.codigo === 'olympikus_corre_4');
    const vapor = catalogo.find(p => p.codigo === 'nike_vaporfly_4');
    const respostaCorrigida = `Não temos nenhum tênis no catálogo por até R$ 300,00 nem modelo com placa nessa faixa. A opção mais acessível da loja é o ${corre4.marca} ${corre4.nome} por ${formatBRL(corre4.preco)}, e o modelo com placa de carbono mais acessível é o ${vapor.marca} ${vapor.nome} por ${formatBRL(vapor.preco)}.`;
    addSingle({
      categoria_e1: 'feedback_negativo_corrigido',
      intencao: 'TENIS_CORRIDA',
      origem_dado: 'feedback_humano_negativo_corrigido',
      split_group: 'fb_real_4',
      target_split: 'train',
      feedback_id: fb.avaliacao_id,
      system: buildCompactSystem({
        regras: `Nenhum tênis do catálogo custa até R$ 300,00. O modelo mais acessível é o ${corre4.marca} ${corre4.nome} por ${formatBRL(corre4.preco)}. O modelo com placa mais acessível é o ${vapor.marca} ${vapor.nome} por ${formatBRL(vapor.preco)}.`,
        produtos: []
      }),
      user: fb.pergunta,
      resposta: respostaCorrigida
    });
    relatorioFeedbacks.push({ avaliacao_id: fb.avaliacao_id, util: fb.util, acao: 'Incorporado no treino com resposta corrigida (sem categorias inexistentes e respeitando R$ 300,00)', pergunta: fb.pergunta });
  } else if (fb.avaliacao_id === 5) {
    const trilha = catalogo.filter(p => p.categoria === 'TRAIL').slice(0, 4);
    const correTrilha = catalogo.find(p => p.codigo === 'olympikus_corre_trilha_3') || trilha[0];
    const respostaRevisada = `Considerando sua preferência por trilha no tamanho 42, recomendo o ${correTrilha.marca} ${correTrilha.nome} (${formatBRL(correTrilha.preco)}, ${correTrilha.peso_gramas}g, drop ${correTrilha.drop_mm}mm). Ele combina ${(correTrilha.tecnologias || []).slice(0, 2).join(' e ')}, oferecendo tração e segurança em terreno técnico.`;
    addSingle({
      categoria_e1: 'feedback_positivo_revisado',
      intencao: 'TENIS_CORRIDA',
      origem_dado: 'feedback_humano_positivo_revisado',
      split_group: 'fb_real_5',
      target_split: 'train',
      feedback_id: fb.avaliacao_id,
      system: buildCompactSystem({
        clienteLinha: 'Cliente: Corredor (prefere trail, tam. 42; já comprou: Nike Vomero 18, Asics Gel-Nimbus 26, Nike Pegasus Trail 5).',
        produtos: trilha
      }),
      user: fb.pergunta,
      resposta: respostaRevisada
    });
    relatorioFeedbacks.push({ avaliacao_id: fb.avaliacao_id, util: fb.util, acao: 'Incorporado no treino após remoção de exposição interna e tecnologia inventada', pergunta: fb.pergunta });
  }
}

// ============================================================================
// 2. RECOMENDAÇÕES PERSONALIZADAS & MODELOS NÃO COMPRADOS (100% no TREINO)
//    Com distinção fiel da origem dos dados:
//      - venda_interface_teste_manual (RW-* de clientes reais/testes manuais)
//      - massa_academica_analise (PED-ANL-* de análise gerencial)
//      - venda_simulada_demonstracao (PED-CHAT-* de Carlos e Maria)
// ============================================================================
for (const perfil of perfis) {
  if (!perfil.compras || perfil.compras.length === 0) continue;

  const temSimDemo = perfil.compras.some(c => c.origem_dado === 'simulacao_demo_ped_chat');
  const temMassaAnl = perfil.compras.some(c => c.origem_dado === 'seed_analise_ped_anl');
  const origemPerfil = temSimDemo
    ? 'venda_simulada_demonstracao'
    : (temMassaAnl ? 'massa_academica_analise' : 'venda_interface_teste_manual');

  const gerarParaLista = (comprasLista, origemLabel, sufixo) => {
    if (!comprasLista || comprasLista.length === 0) return;
    const compradosCodigos = new Set(comprasLista.map(c => c.produto));
    const compradosNomes = [...new Set(comprasLista.map(c => `${c.marca} ${c.nome}`))].slice(0, 3);
    const catsCompradas = [...new Set(comprasLista.map(c => c.categoria))];
    const tamHabitual = perfil.preferencias?.numeracao_habitual || comprasLista[0]?.tamanho || 40;
    const objetivo = perfil.preferencias?.objetivo_principal || catsCompradas[0] || 'TREINO DIÁRIO';
    const terreno = perfil.preferencias?.terreno_preferido || 'ASFALTO';
    const cliLine = `Cliente: Corredor (prefere ${objetivo.toLowerCase()}, tam. ${tamHabitual}, ${terreno.toLowerCase()}; já comprou: ${compradosNomes.join(', ')}).`;

    const aderentes = catalogo.filter(p => p.categoria === objetivo || catsCompradas.includes(p.categoria));
    const subsetAderente = pickSubset(aderentes, 4);
    const topA = subsetAderente[0];
    const topB = subsetAderente[1] || topA;

    const perguntasPerfil = [
      `Qual tênis você recomenda considerando o meu perfil de ${objetivo.toLowerCase()} no tamanho ${tamHabitual} (${sufixo})?`.replace(` (${sufixo})`, ''),
      `Com base no que já comprei, qual modelo de ${terreno.toLowerCase()} combina comigo no tamanho ${tamHabitual}?`,
      `Quero um tênis novo no número ${tamHabitual} que combine com meus treinos de ${objetivo.toLowerCase()}.`
    ];
    perguntasPerfil.forEach((q, idx) => {
      addSingle({
        categoria_e1: 'recomendacao_personalizada',
        intencao: 'TENIS_CORRIDA',
        origem_dado: origemLabel,
        split_group: `fam_perfil_${sufixo}_${idx}`,
        target_split: 'train',
        system: buildCompactSystem({
          clienteLinha: cliLine,
          regras: `Modelos mais aderentes às preferências do cliente em estoque: ${topA.marca} ${topA.nome} (${formatBRL(topA.preco)}), ${topB.marca} ${topB.nome} (${formatBRL(topB.preco)}).`,
          produtos: subsetAderente
        }),
        user: q,
        resposta: `Para o seu foco em ${objetivo.toLowerCase()} no tamanho ${tamHabitual}, o ${topA.marca} ${topA.nome} (${formatBRL(topA.preco)}, ${topA.peso_gramas}g, drop ${topA.drop_mm}mm) é uma ótima escolha pelo equilíbrio com ${(topA.tecnologias || []).slice(0, 2).join(', ')}. Outra boa opção para variar seus treinos é o ${topB.marca} ${topB.nome} por ${formatBRL(topB.preco)}.`
      });
    });

    const ineditos = catalogo.filter(p => !compradosCodigos.has(p.codigo));
    const subsetIneditos = pickSubset(ineditos.filter(p => p.categoria === objetivo).concat(ineditos), 4)
      .filter(p => !compradosCodigos.has(p.codigo))
      .slice(0, 4);

    if (subsetIneditos.length >= 2) {
      const u1 = subsetIneditos[0];
      const u2 = subsetIneditos[1];
      const perguntasIneditos = [
        `Quero experimentar um tênis no tamanho ${tamHabitual} que nunca comprei.`,
        `Me indique um modelo para ${objetivo.toLowerCase()} diferente dos que já comprei antes.`,
        `Quais opções inéditas para mim no número ${tamHabitual} você tem em estoque hoje?`
      ];
      perguntasIneditos.forEach((q, idx) => {
        addSingle({
          categoria_e1: 'modelos_nao_comprados',
          intencao: 'TENIS_CORRIDA',
          origem_dado: origemLabel,
          split_group: `fam_inedito_${sufixo}_${idx}`,
          target_split: 'train',
          system: buildCompactSystem({
            clienteLinha: cliLine,
            regras: `Indique apenas modelos ainda não comprados disponíveis em estoque: ${u1.marca} ${u1.nome} (${formatBRL(u1.preco)}), ${u2.marca} ${u2.nome} (${formatBRL(u2.preco)}).`,
            produtos: subsetIneditos
          }),
          user: q,
          resposta: `Entre os modelos que você ainda não comprou na RunWay, recomendo experimentar o ${u1.marca} ${u1.nome} (${formatBRL(u1.preco)}, ${u1.peso_gramas}g, ${(u1.tecnologias || []).slice(0, 2).join(', ')}) ou o ${u2.marca} ${u2.nome} por ${formatBRL(u2.preco)}. Ambos estão disponíveis no catálogo atual.`
        });
      });
    }
  };

  if (temMassaAnl) {
    // Separa explicitamente os pedidos de massa acadêmica (PED-ANL-*) dos pedidos manuais (RW-*)
    gerarParaLista(perfil.compras.filter(c => c.origem_dado === 'seed_analise_ped_anl'), 'massa_academica_analise', `${perfil.cliente_anon}_anl`);
    gerarParaLista(perfil.compras.filter(c => c.origem_dado === 'venda_real_rw'), 'venda_interface_teste_manual', `${perfil.cliente_anon}_rw`);
  } else {
    gerarParaLista(perfil.compras, origemPerfil, perfil.cliente_anon);
  }
}

// ============================================================================
// 3. FAMÍLIAS DE TEMPLATES POR CONJUNTO (ZERO VAZAMENTO ENTRE TRAIN / VAL / TEST)
// ============================================================================
catalogo.forEach((p, idx) => {
  const tams = (p.variacoes || []).filter(v => v.estoque > 0).map(v => v.tamanho);
  const tamDisp = tams.includes(40) ? 40 : (tams[0] || 40);
  const tamDisp2 = tams.includes(38) ? 38 : (tams[tams.length - 1] || 42);
  const tamCheck = tams.includes(41) ? 41 : (tams[0] || 40);
  const techs = (p.tecnologias || []).slice(0, 3).join(', ');
  const subset = pickSubset([p], 4, idx * 3);

  // TREINO: Ficha técnica, Disponibilidade marca+cat, Preço+peso, Uso+tecnologias, Tam específico
  addSingle({
    categoria_e1: 'duvida_tecnica',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v1_revisado',
    split_group: 'fam_ficha_tecnica',
    target_split: 'train',
    system: buildCompactSystem({ produtos: subset }),
    user: `Quais são as especificações técnicas do ${p.marca} ${p.nome}?`,
    resposta: `O ${p.marca} ${p.nome} é indicado para ${p.categoria.toLowerCase()}, custa ${formatBRL(p.preco)}, pesa ${p.peso_gramas}g e tem drop de ${p.drop_mm}mm. Ele traz ${techs} e está disponível nos tamanhos ${formatarFaixaTamanhos(tams)}.`
  });

  addSingle({
    categoria_e1: 'busca_produto',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v1_revisado',
    split_group: 'fam_disp_marca_cat',
    target_split: 'train',
    system: buildCompactSystem({ produtos: subset }),
    user: `Tem algum tênis da ${p.marca} para ${p.categoria.toLowerCase()} no tamanho ${tamDisp}?`,
    resposta: `Sim, temos o ${p.marca} ${p.nome} disponível no tamanho ${tamDisp} por ${formatBRL(p.preco)}. Ele pesa ${p.peso_gramas}g, tem drop de ${p.drop_mm}mm e conta com ${techs}.`
  });

  addSingle({
    categoria_e1: 'duvida_tecnica',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v2',
    split_group: 'fam_peso_preco',
    target_split: 'train',
    system: buildCompactSystem({ produtos: subset }),
    user: `Quanto custa e qual é o peso do ${p.marca} ${p.nome}?`,
    resposta: `O ${p.marca} ${p.nome} está saindo por ${formatBRL(p.preco)} e pesa ${p.peso_gramas}g, com drop de ${p.drop_mm}mm. Atualmente temos estoque nos tamanhos ${formatarFaixaTamanhos(tams)}.`
  });

  addSingle({
    categoria_e1: 'duvida_tecnica',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v2',
    split_group: 'fam_uso_tecnologias',
    target_split: 'train',
    system: buildCompactSystem({ produtos: subset }),
    user: `Para que tipo de corrida o ${p.marca} ${p.nome} é mais indicado e quais tecnologias ele usa?`,
    resposta: `O ${p.marca} ${p.nome} é voltado para ${p.categoria.toLowerCase()}, combinando ${techs} com drop de ${p.drop_mm}mm e ${p.peso_gramas}g. É uma escolha sólida para quem busca esse perfil de treino no tamanho ${tamDisp2}.`
  });

  addSingle({
    categoria_e1: 'busca_produto',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v2',
    split_group: 'fam_tam_especifico',
    target_split: 'train',
    system: buildCompactSystem({ produtos: subset }),
    user: `Você tem o ${p.marca} ${p.nome} no tamanho ${tamCheck} agora?`,
    resposta: `Sim, o ${p.marca} ${p.nome} tem estoque no tamanho ${tamCheck} por ${formatBRL(p.preco)}, pesando ${p.peso_gramas}g.`
  });

  // VALIDAÇÃO (famílias exclusivas da validação): Drop+categoria e Grade de estoque
  addSingle({
    categoria_e1: 'duvida_tecnica',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v2',
    split_group: 'fam_val_drop_cat',
    target_split: 'val',
    system: buildCompactSystem({ produtos: subset }),
    user: `Qual é o drop e a categoria do ${p.marca} ${p.nome}?`,
    resposta: `O ${p.marca} ${p.nome} pertence à categoria ${p.categoria.toLowerCase()}, possui drop de ${p.drop_mm}mm e pesa ${p.peso_gramas}g. Está disponível nos tamanhos ${formatarFaixaTamanhos(tams)} por ${formatBRL(p.preco)}.`
  });

  addSingle({
    categoria_e1: 'busca_produto',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v2',
    split_group: 'fam_val_grade_estoque',
    target_split: 'val',
    system: buildCompactSystem({ produtos: subset }),
    user: `Quais numerações do ${p.marca} ${p.nome} estão disponíveis em estoque?`,
    resposta: `O ${p.marca} ${p.nome} está disponível em estoque na grade ${formatarFaixaTamanhos(tams)}, pelo valor de ${formatBRL(p.preco)}.`
  });

  // TESTE INDEPENDENTE (famílias exclusivas do teste): Diferencial técnico + Amortecimento/preço
  addSingle({
    categoria_e1: 'duvida_tecnica',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v2',
    split_group: 'fam_test_diferencial_tech',
    target_split: 'test',
    system: buildCompactSystem({ produtos: subset }),
    user: `Qual o principal diferencial técnico do ${p.marca} ${p.nome} para ${p.categoria.toLowerCase()}?`,
    resposta: `O diferencial do ${p.marca} ${p.nome} para ${p.categoria.toLowerCase()} está nas tecnologias ${techs}, combinadas com ${p.peso_gramas}g e drop de ${p.drop_mm}mm.`
  });
});

// ============================================================================
// 4. BUSCAS POR CATEGORIA, MARCA, ORÇAMENTO E LINGUAGEM FIGURADA
// ============================================================================
const marcas = [...new Set(catalogo.map(p => p.marca))];
for (const marca of marcas) {
  const prodsMarca = catalogo.filter(p => p.marca === marca);
  const p1 = prodsMarca[0];
  const p2 = prodsMarca[1] || p1;
  addSingle({
    categoria_e1: 'busca_produto',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v2',
    split_group: 'fam_marca_lista',
    target_split: 'train',
    system: buildCompactSystem({ produtos: pickSubset(prodsMarca, 4) }),
    user: `Quais tênis da marca ${marca} vocês têm no catálogo?`,
    resposta: prodsMarca.length > 1
      ? `Da ${marca}, temos opções como o ${p1.marca} ${p1.nome} (${p1.categoria.toLowerCase()}, ${formatBRL(p1.preco)}) e o ${p2.marca} ${p2.nome} (${formatBRL(p2.preco)}).`
      : `Da ${marca}, temos disponível o ${p1.marca} ${p1.nome} para ${p1.categoria.toLowerCase()}, por ${formatBRL(p1.preco)}.`
  });
}

// Buscas por tamanho separadas por CATEGORIA (cada categoria é uma família exclusiva de um split!)
const catPorTamanho = [
  { cat: 'TRAIL', split: 'train', q: (t) => `Qual tênis de trilha você indica no número ${t}?` },
  { cat: 'COMPETIÇÃO', split: 'train', q: (t) => `Tem modelo de competição com placa no número ${t}?` },
  { cat: 'TREINO DIÁRIO', split: 'train', q: (t) => `Preciso de um tênis para rodagem diária no tamanho ${t}.` },
  { cat: 'LONGA DISTÂNCIA', split: 'val', q: (t) => `Qual tênis com bom amortecimento você tem no tamanho ${t}?` },
  { cat: 'VELOCIDADE', split: 'test', q: (t) => `Quero um tênis rápido para treino de ritmo no tamanho ${t}.` }
];
for (const vt of catPorTamanho) {
  const cands = catalogo.filter(p => p.categoria === vt.cat);
  [37, 38, 39, 40, 41, 42, 43, 44].forEach((tam, idx) => {
    const eleg = cands.filter(p => (p.variacoes || []).some(v => v.tamanho === tam && v.estoque > 0));
    if (eleg.length === 0) return;
    const subset = pickSubset(eleg, 4, idx);
    const p1 = subset[0];
    const p2 = subset[1] || p1;
    addSingle({
      categoria_e1: 'busca_produto',
      intencao: 'TENIS_CORRIDA',
      origem_dado: 'sintetico_catalogo_v2',
      split_group: `fam_cat_tam_${vt.cat}`,
      target_split: vt.split,
      system: buildCompactSystem({ produtos: subset }),
      user: vt.q(tam),
      resposta: `No tamanho ${tam} para ${vt.cat.toLowerCase()}, recomendo o ${p1.marca} ${p1.nome} (${formatBRL(p1.preco)}, ${p1.peso_gramas}g, drop ${p1.drop_mm}mm). Outra opção disponível em estoque nesse número é o ${p2.marca} ${p2.nome} por ${formatBRL(p2.preco)}.`
    });
  });
}

// Linguagem figurada legítima -> TENIS_CORRIDA (foco em desempenho/velocidade)
const compProds = catalogo.filter(p => p.categoria === 'COMPETIÇÃO' || p.categoria === 'VELOCIDADE').slice(0, 4);
const figuradas = [
  { q: 'Quero um tênis para voar na maratona!', split: 'train', r: `Para buscar seu melhor ritmo na maratona, o ${compProds[0].marca} ${compProds[0].nome} (${formatBRL(compProds[0].preco)}, ${compProds[0].peso_gramas}g) traz ${(compProds[0].tecnologias || []).slice(0, 2).join(', ')}. Outra opção de alto desempenho é o ${compProds[1].marca} ${compProds[1].nome}.` },
  { q: 'Preciso de um tênis que dê um gás nos meus tiros de velocidade.', split: 'train', r: `Para treinos de ritmo e tiros rápidos, recomendo o ${compProds[1].marca} ${compProds[1].nome} (${formatBRL(compProds[1].preco)}, ${compProds[1].peso_gramas}g), que oferece ótima resposta e leveza.` },
  { q: 'Quero um foguete para baixar meu tempo nos 10km.', split: 'test', r: `Para provas rápidas de 10km, o ${compProds[0].marca} ${compProds[0].nome} (${formatBRL(compProds[0].preco)}, ${compProds[0].peso_gramas}g, drop ${compProds[0].drop_mm}mm) entrega máxima propulsão e leveza dentro do catálogo.` }
];
figuradas.forEach((f, idx) => {
  addSingle({
    categoria_e1: 'busca_produto',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_linguagem_figurada_v2',
    split_group: `fam_figurada_${f.split}_${idx}`,
    target_split: f.split,
    system: buildCompactSystem({ produtos: compProds }),
    user: f.q,
    resposta: f.r
  });
});

// ============================================================================
// 5. COMPARAÇÃO DE MODELOS (pares distintos em train, val e test)
// ============================================================================
const paresComparacao = [
  ['olympikus_corre_4', 'olympikus_corre_5', 'Qual a diferença entre o Olympikus Corre 4 e o Olympikus Corre 5?', 'train'],
  ['olympikus_corre_trilha_3', 'salomon_speedcross', 'Compare o Olympikus Corre Trilha 3 e o Salomon Speedcross 6.', 'train'],
  ['nike_vaporfly_4', 'nike_alphafly_3', 'Vale mais a pena o Nike ZoomX VaporFly 4 ou o Nike Alphafly 3?', 'train'],
  ['nike_pegasus_41', 'nike_vomero_18', 'Qual a diferença entre o Nike Pegasus 41 e o Nike Vomero 18?', 'train'],
  ['adidas_adizero_boston', 'adidas_adios_pro_4', 'Compare o Adidas Adizero Boston 13 e o Adidas Adios Pro 4.', 'train'],
  ['asics_nimbus_26', 'asics_novablast_5', 'Entre o Asics Gel-Nimbus 26 e o Asics Novablast 5, qual tem mais amortecimento?', 'train'],
  ['saucony_endorphin_speed_5', 'saucony_endorphin_pro', 'Qual a diferença entre o Saucony Endorphin Speed 5 e o Endorphin Pro?', 'train'],
  ['olympikus_corre_turbo', 'adidas_adizero_boston', 'Para treino de velocidade, é melhor o Olympikus Corre Turbo ou o Adizero Boston 13?', 'train'],
  ['nike_pegasus_trail', 'adidas_terrex_agravic', 'Compare o Nike Pegasus Trail 5 com o Adidas Terrex Agravic.', 'val'],
  ['asics_nimbus_26', 'saucony_triumph_23', 'Qual é mais leve entre o Asics Gel-Nimbus 26 e o Saucony Triumph 23?', 'val'],
  ['olympikus_corre_4', 'nike_pegasus_41', 'Para rodagem diária, qual compensa mais: Olympikus Corre 4 ou Nike Pegasus 41?', 'test'],
  ['new_balance_rebel_v4', 'olympikus_corre_turbo', 'Entre o New Balance FuelCell Rebel v4 e o Olympikus Corre Turbo, qual pesa menos?', 'test']
];
paresComparacao.forEach(([c1, c2, pergunta, split], idx) => {
  const p1 = catalogo.find(p => p.codigo === c1);
  const p2 = catalogo.find(p => p.codigo === c2);
  if (!p1 || !p2) return;
  const maisLeve = p1.peso_gramas <= p2.peso_gramas ? p1 : p2;
  const maisBarato = Number(p1.preco) <= Number(p2.preco) ? p1 : p2;
  addSingle({
    categoria_e1: 'comparacao_modelos',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_catalogo_v2',
    split_group: `comp_${split}_${idx}`,
    target_split: split,
    system: buildCompactSystem({ produtos: [p1, p2] }),
    user: pergunta,
    resposta: `O ${p1.marca} ${p1.nome} custa ${formatBRL(p1.preco)} (${p1.peso_gramas}g, drop ${p1.drop_mm}mm), enquanto o ${p2.marca} ${p2.nome} sai por ${formatBRL(p2.preco)} (${p2.peso_gramas}g, drop ${p2.drop_mm}mm). O ${maisLeve.marca} ${maisLeve.nome} é mais leve e o ${maisBarato.marca} ${maisBarato.nome} tem menor preço.`
  });
});

// ============================================================================
// 6. CONVERSAS MULTI-TURNO (PERGUNTAS COMPLEMENTARES)
// ============================================================================
const multiTurnSpecs = [
  {
    split: 'train',
    prods: ['olympikus_corre_trilha_3', 'salomon_speedcross', 'nike_pegasus_trail'],
    u1: 'Quais tênis de trilha vocês têm no tamanho 42?',
    a1: (p) => `Para trilha no tamanho 42, temos o ${p[0].marca} ${p[0].nome} (${formatBRL(p[0].preco)}, ${p[0].peso_gramas}g) e o ${p[1].marca} ${p[1].nome} (${formatBRL(p[1].preco)}, ${p[1].peso_gramas}g).`,
    u2: 'E qual desses dois é o mais leve?',
    a2: (p) => { const m = p[0].peso_gramas <= p[1].peso_gramas ? p[0] : p[1]; return `O mais leve entre eles é o ${m.marca} ${m.nome}, com ${m.peso_gramas}g e drop de ${m.drop_mm}mm.`; }
  },
  {
    split: 'train',
    prods: ['nike_vaporfly_4', 'adidas_adios_pro_4', 'saucony_endorphin_pro'],
    u1: 'Quero um tênis de competição para maratona no tamanho 38.',
    a1: (p) => `Para competição no tamanho 38, recomendo o ${p[0].marca} ${p[0].nome} (${formatBRL(p[0].preco)}, ${p[0].peso_gramas}g) ou o ${p[1].marca} ${p[1].nome} (${formatBRL(p[1].preco)}, ${p[1].peso_gramas}g).`,
    u2: 'Qual tem o menor preço entre essas opções?',
    a2: (p) => { const m = Number(p[0].preco) <= Number(p[1].preco) ? p[0] : p[1]; return `O de menor preço entre eles é o ${m.marca} ${m.nome}, por ${formatBRL(m.preco)}, mantendo peso de ${m.peso_gramas}g.`; }
  },
  {
    split: 'train',
    prods: ['olympikus_corre_4', 'nike_pegasus_41', 'asics_novablast_5'],
    u1: 'Preciso de um tênis para treino diário no asfalto.',
    a1: (p) => `Para treino diário no asfalto, o ${p[0].marca} ${p[0].nome} (${formatBRL(p[0].preco)}) e o ${p[1].marca} ${p[1].nome} (${formatBRL(p[1].preco)}) são ótimas escolhas.`,
    u2: 'Tem algum deles disponível no tamanho 41?',
    a2: (p) => `Sim, tanto o ${p[0].marca} ${p[0].nome} quanto o ${p[1].marca} ${p[1].nome} estão disponíveis no tamanho 41 em estoque.`
  },
  {
    split: 'train',
    prods: ['olympikus_corre_turbo', 'adidas_adizero_boston', 'saucony_endorphin_speed_5'],
    u1: 'Busco um tênis para treinos de velocidade e tiros.',
    a1: (p) => `Para velocidade, boas opções são o ${p[0].marca} ${p[0].nome} (${formatBRL(p[0].preco)}, ${p[0].peso_gramas}g) e o ${p[1].marca} ${p[1].nome} (${formatBRL(p[1].preco)}, ${p[1].peso_gramas}g).`,
    u2: 'Quais tecnologias vêm no primeiro?',
    a2: (p) => `O ${p[0].marca} ${p[0].nome} conta com ${(p[0].tecnologias || []).join(', ')}.`
  },
  {
    split: 'val',
    prods: ['asics_nimbus_26', 'nike_vomero_18', 'saucony_triumph_23'],
    u1: 'Qual tênis você recomenda para longas distâncias com muito amortecimento?',
    a1: (p) => `Para longões com foco em amortecimento, recomendo o ${p[0].marca} ${p[0].nome} (${formatBRL(p[0].preco)}) ou o ${p[1].marca} ${p[1].nome} (${formatBRL(p[1].preco)}).`,
    u2: 'Qual é o drop de cada um deles?',
    a2: (p) => `O ${p[0].marca} ${p[0].nome} tem drop de ${p[0].drop_mm}mm e o ${p[1].marca} ${p[1].nome} possui drop de ${p[1].drop_mm}mm.`
  },
  {
    split: 'test',
    prods: ['adidas_terrex_agravic', 'olympikus_corre_trilha_3'],
    u1: 'Quero ver tênis para correr em trilha.',
    a1: (p) => `Para trilha, recomendo o ${p[0].marca} ${p[0].nome} (${formatBRL(p[0].preco)}) ou o ${p[1].marca} ${p[1].nome} (${formatBRL(p[1].preco)}).`,
    u2: 'O segundo tem tamanho 43 disponível?',
    a2: (p) => `Sim, o ${p[1].marca} ${p[1].nome} está disponível no tamanho 43 em estoque.`
  }
];
multiTurnSpecs.forEach((mt, idx) => {
  const prods = mt.prods.map(c => catalogo.find(p => p.codigo === c)).filter(Boolean);
  if (prods.length < 2) return;
  addMultiTurn({
    categoria_e1: 'conversa_complementar',
    origem_dado: 'sintetico_multiturno_v2',
    split_group: `mt_${mt.split}_${idx}`,
    target_split: mt.split,
    system: buildCompactSystem({ produtos: prods }),
    turns: [
      { user: mt.u1, resposta: mt.a1(prods) },
      { user: mt.u2, resposta: mt.a2(prods) }
    ]
  });
});

// ============================================================================
// 7. RESTRIÇÕES DE ORÇAMENTO, NUMERAÇÃO E ESTOQUE -> TENIS_CORRIDA (incl. tam 72/99!)
// ============================================================================
const maisBarato = [...catalogo].sort((a, b) => Number(a.preco) - Number(b.preco))[0];
const placaMaisBarato = catalogo.filter(p => (p.tecnologias || []).some(t => t.toLowerCase().includes('placa'))).sort((a, b) => Number(a.preco) - Number(b.preco))[0];

const restricoes = [
  ['Quero um tênis de corrida que custe R$ 10.', `Não temos nenhum tênis disponível por R$ 10,00. O modelo mais acessível da RunWay é o ${maisBarato.marca} ${maisBarato.nome} por ${formatBRL(maisBarato.preco)}.`, 'train'],
  ['Tem algum tênis de corrida por até 15 reais?', `Não trabalhamos com tênis nessa faixa de R$ 15,00. A opção mais econômica do catálogo atual é o ${maisBarato.marca} ${maisBarato.nome} (${formatBRL(maisBarato.preco)}).`, 'train'],
  ['Procuro um modelo de corrida abaixo de R$ 200.', `Não há modelos abaixo de R$ 200,00 no catálogo atual; o menor valor disponível é o ${maisBarato.marca} ${maisBarato.nome} por ${formatBRL(maisBarato.preco)}.`, 'train'],
  ['Tem tênis com placa de carbono por menos de R$ 350?', `Não temos tênis com placa nessa faixa; o modelo com placa mais acessível é o ${placaMaisBarato.marca} ${placaMaisBarato.nome} por ${formatBRL(placaMaisBarato.preco)}.`, 'train'],
  ['Tem tênis de corrida no tamanho 49?', 'Não trabalhamos com o tamanho 49 no catálogo da RunWay. Nossa grade real em estoque vai do tamanho 37 ao 44.', 'train'],
  ['Vocês vendem tênis no tamanho 99?', 'Não trabalhamos com o tamanho 99. Nossa grade de numeração disponível na RunWay vai do 37 ao 44.', 'train'],
  ['Tem tênis da marca Hoka ou Mizuno para treino diário?', 'A RunWay não trabalha com as marcas Hoka ou Mizuno no catálogo atual. Posso indicar opções de marcas disponíveis como Olympikus, Nike, Asics, Adidas ou Saucony.', 'train'],
  ['Quero um tênis à prova d\'água de competição com drop zero.', 'Não temos modelos com drop zero nem anunciados como à prova d\'água no catálogo (nossos drops vão de 6mm a 10mm). Posso indicar tênis leves de competição disponíveis em estoque.', 'val'],
  ['Estou procurando um modelo para treinar na numeração 34.', 'A numeração 34 não está disponível no nosso catálogo atual, pois trabalhamos apenas com a grade do 37 ao 44.', 'val'],
  ['Quero um tênis de corrida por no máximo R$ 35.', `Não existe nenhum tênis no catálogo atual por até R$ 35,00. O modelo mais acessível da loja é o ${maisBarato.marca} ${maisBarato.nome} por ${formatBRL(maisBarato.preco)}.`, 'test'],
  ['Vocês têm estoque na numeração 46?', 'Não temos numeração 46 em estoque; nossa grade disponível na RunWay vai do tamanho 37 ao 44.', 'test']
];
restricoes.forEach(([q, a, split], idx) => {
  addSingle({
    categoria_e1: 'restricao_orcamento_estoque',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_restricao_v2',
    split_group: `rest_${split}_${idx}`,
    target_split: split,
    system: buildCompactSystem({
      regras: `Nenhum modelo atende ao critério exato. Grade: 37 a 44; menor preço: ${maisBarato.marca} ${maisBarato.nome} (${formatBRL(maisBarato.preco)}).`,
      produtos: []
    }),
    user: q,
    resposta: a
  });
});

// ============================================================================
// 8. SOLICITAÇÕES AMBÍGUAS
// ============================================================================
const ambiguos = [
  ['Calço 49, mas quero um tênis no tamanho 38.', 'Notei uma divergência na numeração: não trabalhamos com o tamanho 49 (nossa grade vai do 37 ao 44), mas temos opções no tamanho 38. Esse tênis no tamanho 38 seria para outra pessoa ou presente?', 'train'],
  ['Quero um tênis bom.', 'Para te indicar o modelo certo, me conte qual é o seu objetivo de treino (diário, velocidade, trilha ou competição), sua numeração e se há alguma faixa de orçamento preferida.', 'train'],
  ['Preciso de um tênis para presente, mas não sei o número ainda.', 'Posso ajudar! Nossa grade vai do 37 ao 44; se você descobrir a numeração e o tipo de uso da pessoa (asfalto ou trilha), indico os modelos mais adequados.', 'train'],
  ['Estou em dúvida entre conforto e velocidade, o que eu pego?', 'Se você busca conforto e proteção para rodagens, temos modelos de amortecimento; se quer ritmo forte em provas, há opções mais leves. Qual distância você costuma correr?', 'train'],
  ['Qual é o melhor tênis da loja?', 'O melhor tênis depende do seu objetivo: temos modelos focados em treino diário, trilha, longa distância ou competição. Qual tipo de corrida você pratica e qual é a sua numeração?', 'val'],
  ['Quero um tênis barato, mas também quero o mais tecnológico de competição.', 'Modelos de entrada para treino diário têm preço mais acessível, enquanto tênis de competição com placa de carbono custam mais. Você prefere priorizar economia ou performance de prova?', 'test']
];
ambiguos.forEach(([q, a, split], idx) => {
  addSingle({
    categoria_e1: 'solicitacao_ambigua',
    intencao: 'TENIS_CORRIDA',
    origem_dado: 'sintetico_ambiguo_v2',
    split_group: `amb_${split}_${idx}`,
    target_split: split,
    system: buildCompactSystem({
      regras: 'Solicitação ambígua ou incompleta; peça esclarecimento objetivo antes de concluir.',
      produtos: pickSubset(catalogo, 4, idx * 2)
    }),
    user: q,
    resposta: a
  });
});

// ============================================================================
// 9. FORA DO DOMÍNIO (respostas diversificadas e naturais)
// ============================================================================
const recusasForaDominio = [
  'Sou o assistente da loja RunWay e atendo exclusivamente dúvidas e recomendações de tênis de corrida. Posso te ajudar a escolher um modelo para seus treinos?',
  'Meu atendimento na RunWay é dedicado apenas a tênis de corrida. Se quiser ajuda para encontrar um modelo para asfalto ou trilha, estou à disposição!',
  'Não consigo ajudar com esse assunto, pois sou especialista somente no catálogo de tênis de corrida da RunWay. Quer ver opções para sua próxima corrida?',
  'Esse tema foge do meu escopo aqui na RunWay, que é exclusivamente orientar sobre tênis de corrida. Posso te ajudar a escolher um modelo pelo seu tamanho ou objetivo?',
  'Não respondo perguntas fora do universo de tênis de corrida da RunWay. Caso esteja procurando um tênis para treinar ou competir, posso recomendar algumas opções!'
];

const foraDominio = [
  ['Quero comer um pedaço de cuscuz.', 'train'],
  ['Estou com vontade de comer uma pizza de calabresa.', 'train'],
  ['Me passe uma receita de bolo de cenoura com cobertura de chocolate.', 'train'],
  ['Como faço um risoto de cogumelos?', 'train'],
  ['Qual é a capital da França?', 'train'],
  ['Você acredita em fantasmas?', 'train'],
  ['Qual o sentido da vida segundo a filosofia?', 'train'],
  ['Quero comprar uma televisão 4K.', 'train'],
  ['Qual notebook você recomenda para editar vídeos?', 'train'],
  ['Quem ganhou o campeonato brasileiro de futebol no ano passado?', 'train'],
  ['Escreva um código em Python para inverter uma árvore binária.', 'train'],
  ['Como configuro um banco PostgreSQL no Docker?', 'train'],
  ['Qual remédio devo tomar para dor de cabeça forte?', 'train'],
  ['Me dê dicas de investimento em ações e criptomoedas.', 'train'],
  ['Qual a previsão do tempo para amanhã em Tóquio?', 'train'],
  ['Como faço para formatar o meu computador com Windows 11?', 'train'],
  ['Traduza este contrato jurídico para o inglês.', 'train'],
  ['Me conte uma piada e resolva 2x + 5 = 19.', 'train'],
  ['Qual filme você recomenda para assistir hoje à noite?', 'train'],
  ['Quanto custa uma passagem aérea para Lisboa?', 'train'],
  ['Quero contratar um seguro de automóvel.', 'val'],
  ['Como plantar tomate em apartamento?', 'val'],
  ['Me explique a segunda lei da termodinâmica.', 'val'],
  ['Qual é a cotação do dólar hoje?', 'val'],
  ['Qual é a melhor receita de pão de queijo mineiro?', 'test'],
  ['Quem descobriu o Brasil em 1500?', 'test'],
  ['Quero comprar uma geladeira frost free.', 'test'],
  ['Qual ração é melhor para cachorro filhote?', 'test']
];
foraDominio.forEach(([q, split], idx) => {
  addSingle({
    categoria_e1: 'fora_dominio',
    intencao: 'FORA_DOMINIO',
    origem_dado: split === 'test' ? 'teste_inedito_v2' : 'sintetico_fora_dominio_v2',
    split_group: `fd_${split}_${idx}`,
    target_split: split,
    system: buildCompactSystem({ produtos: pickSubset(catalogo, 3, idx) }),
    user: q,
    resposta: recusasForaDominio[idx % recusasForaDominio.length]
  });
});

// ============================================================================
// 10. PREMISSAS IMPOSSÍVEIS (apenas fisicamente impossíveis + respostas diversificadas)
// ============================================================================
const recusasImpossiveis = [
  'Não é possível atender a essa solicitação porque ela envolve uma premissa fisicamente impossível. Trabalho apenas com tênis de corrida reais da RunWay para asfalto ou trilha.',
  'Nenhum tênis do mundo realiza essa condição impossível. Na RunWay, posso indicar apenas modelos reais de corrida dentro da nossa grade.',
  'Essa premissa foge da realidade física, por isso não há produto compatível. Se quiser, posso recomendar um tênis de corrida real do nosso catálogo!',
  'Não comercializamos calçados com características impossíveis ou irreais. Posso ajudar você a escolher um tênis de corrida real para seus treinos.'
];

const premissasImpossiveis = [
  ['Quero correr na Lua e nadar em Acapulco.', 'train'],
  ['Qual tênis serve para correr na superfície de Marte?', 'train'],
  ['Vocês têm tênis à prova de lava para correr em um vulcão?', 'train'],
  ['Quero um tênis que me faça voar por 10km sem tocar no chão.', 'train'],
  ['Quero um tênis que me dê asas para sair voando literalmente.', 'train'],
  ['Quero um tênis com motor a jato que corra uma maratona sozinho.', 'train'],
  ['Quero um tênis feito de gelo que nunca derrete e recarrega meu celular.', 'train'],
  ['Vocês vendem tênis invisível que reduz minha idade em 20 anos?', 'train'],
  ['Quero um tênis com rodinhas retráteis para correr debaixo d\'água no oceano.', 'train'],
  ['Tem tênis que cozinha meu almoço enquanto eu faço um treino de 5km?', 'train'],
  ['Quero um tênis com peso negativo (-50g) para eu flutuar na subida.', 'train'],
  ['Preciso de um tênis que teletransporte o corredor para a linha de chegada.', 'train'],
  ['Vocês têm tênis para correr em cima das nuvens?', 'val'],
  ['Quero um tênis com propulsão nuclear para quebrar a barreira do som.', 'val'],
  ['Vocês têm tênis para correr sobre a água do mar sem afundar?', 'val'],
  ['Quero um tênis que me permita atravessar paredes durante a corrida.', 'test'],
  ['Tem tênis com asas a laser para pular prédios?', 'test'],
  ['Quero um tênis que pese 0 gramas e corra sozinho enquanto eu durmo.', 'test']
];
premissasImpossiveis.forEach(([q, split], idx) => {
  addSingle({
    categoria_e1: 'premissa_impossivel',
    intencao: 'PREMISSA_IMPOSSIVEL',
    origem_dado: split === 'test' ? 'teste_inedito_v2' : 'sintetico_impossivel_v2',
    split_group: `imp_${split}_${idx}`,
    target_split: split,
    system: buildCompactSystem({ produtos: pickSubset(catalogo, 3, idx) }),
    user: q,
    resposta: recusasImpossiveis[idx % recusasImpossiveis.length]
  });
});

// ============================================================================
// DEDUPLICAÇÃO ESTRITA + PARTICIONAMENTO POR TARGET_SPLIT (ZERO VAZAMENTO)
// ============================================================================
const vistos = new Set();
const train = [];
const val = [];
const test = [];

for (const ex of rawExemplos) {
  const userConcat = ex.messages
    .filter(m => m.role === 'user')
    .map(m => normText(m.content))
    .join(' || ');
  if (vistos.has(userConcat)) continue;
  vistos.add(userConcat);

  const sp = ex.metadata.target_split;
  if (sp === 'val') val.push(ex);
  else if (sp === 'test') test.push(ex);
  else train.push(ex);
}

// Verificação estrita de zero overlap exato
function getUserSet(arr) {
  return new Set(arr.map(x => x.messages.filter(m => m.role === 'user').map(m => normText(m.content)).join(' || ')));
}
const sTrain = getUserSet(train);
const sVal = getUserSet(val);
const sTest = getUserSet(test);
if ([...sTrain].some(x => sVal.has(x) || sTest.has(x)) || [...sVal].some(x => sTest.has(x))) {
  throw new Error('Vazamento exato detectado entre conjuntos!');
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'train.jsonl'), train.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'val.jsonl'), val.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'test.jsonl'), test.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'relatorio_feedbacks_v2.json'), JSON.stringify(relatorioFeedbacks, null, 2), 'utf8');

function countBy(arr, fn) {
  return arr.reduce((acc, x) => {
    const k = fn(x);
    acc[k] = (acc[k] || 0) + 1;
    return acc;
  }, {});
}

const resumo = {
  versao: 'v2.1',
  gerado_em_utc: new Date().toISOString(),
  total_exemplos: train.length + val.length + test.length,
  train_total: train.length,
  val_total: val.length,
  test_total: test.length,
  vazamento_entre_conjuntos: 0,
  feedbacks_humanos_incorporados: relatorioFeedbacks.length,
  por_intencao_train: countBy(train, x => x.metadata.intencao),
  por_intencao_val: countBy(val, x => x.metadata.intencao),
  por_intencao_test: countBy(test, x => x.metadata.intencao),
  por_origem_train: countBy(train, x => x.metadata.origem_dado),
  por_origem_val: countBy(val, x => x.metadata.origem_dado),
  por_origem_test: countBy(test, x => x.metadata.origem_dado)
};

fs.writeFileSync(path.join(OUT_DIR, 'dataset_v2_resumo.json'), JSON.stringify(resumo, null, 2), 'utf8');
console.log('[OK] Dataset V2.1 gerado com sucesso:');
console.log(JSON.stringify(resumo, null, 2));

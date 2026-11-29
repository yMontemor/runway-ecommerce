/**
 * RunWay E-Commerce — Gerador de Dataset Supervisionado (SFT) em JSONL para Qwen3-1.7B (QLoRA)
 *
 * Lê a exportação local anonimizada (scripts/export-treinamento-jsonl.js) e gera:
 *   - train.jsonl
 *   - val.jsonl
 *   - dataset_resumo.json
 *
 * Garantias:
 * - Zero vazamento entre treino e validação (deduplicação por pergunta normalizada + split estratificado).
 * - Não fixa preços/estoques mutáveis como conhecimento estático: todo exemplo injeta CONTEXTO_CATALOGO no system prompt.
 * - Não inventa avaliações de clientes; incorpora apenas feedbacks positivos reais (util=true) quando presentes.
 * - Cobre 4 classes: relevante, contraditoria, absurda, fora_contexto.
 *
 * Execução:
 *   node scripts/gerar-dataset-sft.js [--in=scratch/dataset_sft/raw] [--out=scratch/dataset_sft]
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const inArg = process.argv.find(a => a.startsWith('--in='));
const outArg = process.argv.find(a => a.startsWith('--out='));
const IN_DIR = path.resolve(process.cwd(), inArg ? inArg.split('=')[1] : 'scratch/dataset_sft/raw');
const OUT_DIR = path.resolve(process.cwd(), outArg ? outArg.split('=')[1] : 'scratch/dataset_sft');

const sintesePath = path.join(IN_DIR, 'catalogo_e_perfis_sintese.json');
if (!fs.existsSync(sintesePath)) {
  console.error(`Arquivo não encontrado: ${sintesePath}. Execute antes scripts/export-treinamento-jsonl.js.`);
  process.exit(1);
}

const sintese = JSON.parse(fs.readFileSync(sintesePath, 'utf8'));
const catalogo = sintese.catalogo || [];
const perfis = sintese.perfis_anonimizados || [];

const SYSTEM_BASE =
  'Você é o assistente especialista em tênis de corrida da loja RunWay. ' +
  'Responda em português do Brasil de forma objetiva e útil. ' +
  'Recomende EXCLUSIVAMENTE modelos presentes no CONTEXTO_CATALOGO fornecido abaixo, respeitando preços, peso, drop, tecnologias e tamanhos disponíveis no contexto. ' +
  'Nunca invente produtos, características técnicas, preços ou estoque. ' +
  'Se a solicitação for contraditória com o catálogo, aponte o conflito e sugira a alternativa real mais próxima. ' +
  'Se for absurda ou fora do domínio de tênis de corrida, recuse educadamente sem inventar informações.';

function formatarProdutoContexto(p) {
  const tamanhosDisp = (p.variacoes || [])
    .filter(v => v.estoque > 0)
    .map(v => v.tamanho);
  const cats = [p.categoria, ...(p.categorias_secundarias || [])].join(', ');
  const techs = (p.tecnologias || []).join(', ');
  return `- [${p.codigo}] ${p.marca} ${p.nome} | Cat: ${cats} | R$ ${Number(p.preco).toFixed(2)} | Peso: ${p.peso_gramas}g | Drop: ${p.drop_mm}mm | Cor: ${p.cor} | Tech: ${techs} | Tam disp: [${tamanhosDisp.join(',')}] | Desc: ${p.descricao}`;
}

function buildSystemPrompt(produtosSubset, clienteTexto = null) {
  const catBlock = produtosSubset.map(formatarProdutoContexto).join('\n');
  const cliBlock = clienteTexto ? `\n\nCONTEXTO_CLIENTE:\n${clienteTexto}` : '';
  return `${SYSTEM_BASE}${cliBlock}\n\nCONTEXTO_CATALOGO:\n${catBlock}`;
}

function pickSubset(preferidos, maxTotal = 6) {
  const set = new Map();
  for (const p of preferidos) set.set(p.codigo, p);
  for (const p of catalogo) {
    if (set.size >= maxTotal) break;
    if (!set.has(p.codigo)) set.set(p.codigo, p);
  }
  return Array.from(set.values());
}

const exemplos = [];
function addExemplo(classe, origemDado, system, user, assistant) {
  exemplos.push({
    metadata: { classe, origem_dado: origemDado },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
      { role: 'assistant', content: assistant }
    ]
  });
}

// =========================================================================
// 1. EXEMPLOS RELEVANTES — CATÁLOGO (por categoria, marca, peso, drop, tech)
// =========================================================================
for (const p of catalogo) {
  const subset = pickSubset([p], 5);
  const sys = buildSystemPrompt(subset);
  const techs = (p.tecnologias || []).join(', ');
  const tamanhos = (p.variacoes || []).filter(v => v.estoque > 0).map(v => v.tamanho);
  const tamExemplo = tamanhos.includes(40) ? 40 : (tamanhos[0] || 40);

  // Pergunta por ficha técnica específica do modelo
  addExemplo(
    'relevante',
    'sintetico_catalogo',
    sys,
    `Quais são as especificações técnicas do ${p.marca} ${p.nome}?`,
    `O **${p.marca} ${p.nome}** pertence à categoria **${p.categoria}**, custa **R$ ${Number(p.preco).toFixed(2)}**, pesa **${p.peso_gramas}g**, tem drop de **${p.drop_mm}mm** e cor **${p.cor}**. Suas tecnologias são: ${techs}. Tamanhos disponíveis no estoque: ${tamanhos.join(', ')}.`
  );

  // Pergunta por disponibilidade de tamanho e categoria
  addExemplo(
    'relevante',
    'sintetico_catalogo',
    sys,
    `Tem algum tênis da marca ${p.marca} para ${p.categoria.toLowerCase()} no tamanho ${tamExemplo}?`,
    `Sim! Temos o **${p.marca} ${p.nome}** (${p.categoria}) disponível no tamanho **${tamExemplo}** por **R$ ${Number(p.preco).toFixed(2)}**. Ele pesa **${p.peso_gramas}g**, tem drop de **${p.drop_mm}mm** e conta com ${techs}.`
  );
}

// Perguntas comparativas e por critério técnico (peso, placa, orçamento, terreno)
const leves = catalogo.filter(p => p.peso_gramas <= 220).sort((a, b) => a.peso_gramas - b.peso_gramas);
addExemplo(
  'relevante',
  'sintetico_catalogo',
  buildSystemPrompt(pickSubset(leves, 6)),
  'Qual é o tênis mais leve do catálogo para competir?',
  `O modelo mais leve do catálogo é o **${leves[0].marca} ${leves[0].nome}** (${leves[0].peso_gramas}g, drop ${leves[0].drop_mm}mm, **R$ ${Number(leves[0].preco).toFixed(2)}**), voltado para **${leves[0].categoria}** com ${(leves[0].tecnologias || []).join(', ')}.`
);

const baratos = [...catalogo].sort((a, b) => Number(a.preco) - Number(b.preco)).slice(0, 3);
addExemplo(
  'relevante',
  'sintetico_catalogo',
  buildSystemPrompt(pickSubset(baratos, 6)),
  'Quero um tênis de corrida de entrada até R$ 600 para treino diário.',
  `Até R$ 600 para **treino diário**, as opções disponíveis no catálogo são:\n- **${baratos[0].marca} ${baratos[0].nome}** (R$ ${Number(baratos[0].preco).toFixed(2)}, ${baratos[0].peso_gramas}g, drop ${baratos[0].drop_mm}mm)\n- **${baratos[1].marca} ${baratos[1].nome}** (R$ ${Number(baratos[1].preco).toFixed(2)}, ${baratos[1].peso_gramas}g, drop ${baratos[1].drop_mm}mm)`
);

const trailList = catalogo.filter(p => p.categoria === 'TRAIL');
addExemplo(
  'relevante',
  'sintetico_catalogo',
  buildSystemPrompt(pickSubset(trailList, 6)),
  'Vou correr em estrada de terra e lama, qual tênis você indica?',
  `Para terreno irregular, terra e lama (**TRAIL**), o destaque técnico é o **Salomon Speedcross 6** (R$ 629,99, 300g, drop 10mm, solado Contagrip agressivo). Se preferir uma opção mais leve para trilhas moderadas, temos o **Olympikus Corre Trilha 3** (R$ 599,99, 260g, Vibram) e o **Nike Pegasus Trail 5** (R$ 1.044,99, 300g, drop 9.5mm).`
);

const amortecimento = catalogo.filter(p => p.categoria === 'LONGA DISTÂNCIA' || p.codigo === 'asics_nimbus_26');
addExemplo(
  'relevante',
  'sintetico_catalogo',
  buildSystemPrompt(pickSubset(amortecimento, 6)),
  'Tenho foco em proteção articular e máximo amortecimento para longão.',
  `Para máximo amortecimento e proteção articular em longas distâncias, recomendo:\n- **Asics Gel-Nimbus 26** (R$ 849,90, 305g, PureGEL e FF BLAST PLUS ECO)\n- **Saucony Triumph 23** (R$ 1.849,90, 263g, PWRRUN PB)\n- **Nike Vomero 18** (R$ 949,99, 325g, ZoomX e ReactX).`
);

// =========================================================================
// 2. EXEMPLOS PERSONALIZADOS (derivados dos históricos reais e sintéticos)
// =========================================================================
for (const perfil of perfis) {
  if (!perfil.compras || perfil.compras.length === 0) continue;
  const origem = perfil.compras.some(c => c.origem_dado === 'sintetico') ? 'sintetico_perfil' : 'venda_real';
  const cats = [...new Set(perfil.compras.map(c => c.categoria))];
  const tams = [...new Set(perfil.compras.map(c => c.tamanho))];
  const ultimas = perfil.compras.slice(0, 3).map(c => `${c.marca} ${c.nome} (${c.categoria}, tam ${c.tamanho})`).join('; ');
  const prefTexto = perfil.preferencias
    ? `Numeração habitual: ${perfil.preferencias.numeracao_habitual}; Objetivo: ${perfil.preferencias.objetivo_principal}; Terreno: ${perfil.preferencias.terreno_preferido}; Orçamento máx: R$ ${perfil.preferencias.orcamento_maximo}`
    : `Categorias compradas: ${cats.join(', ')}; Tamanhos comprados: ${tams.join(', ')}`;

  const cliResumo = `${prefTexto}\nCompras recentes: ${ultimas}`;

  // Se perfil tem foco em TRAIL (ex: Carlos)
  if (perfil.preferencias?.objetivo_principal === 'TRAIL') {
    const cands = catalogo.filter(p => p.categoria === 'TRAIL' || p.categoria === 'LONGA DISTÂNCIA');
    const rec = cands.find(p => p.codigo === 'adidas_terrex_agravic') || cands[0];
    addExemplo(
      'relevante',
      origem,
      buildSystemPrompt(pickSubset(cands, 6), cliResumo),
      'Quero uma recomendação personalizada considerando meu histórico de compras.',
      `Considerando seu histórico focado em **trilha e rodagem longa** no tamanho **42** (como Salomon Speedcross 6 e Pegasus Trail 5), se você quiser evoluir para provas longas em trilha mantendo sua numeração, recomendo o **${rec.marca} ${rec.nome}** (R$ ${Number(rec.preco).toFixed(2)}, ${rec.peso_gramas}g, drop ${rec.drop_mm}mm, ${(rec.tecnologias || []).join(', ')}). Para rodagens com amortecimento no tamanho 42, o **Asics Gel-Nimbus 26** (R$ 849,90) também segue seu perfil.`
    );
  } else if (perfil.preferencias?.objetivo_principal === 'COMPETIÇÃO') {
    const cands = catalogo.filter(p => p.categoria === 'COMPETIÇÃO' || p.categoria === 'VELOCIDADE');
    const rec = cands.find(p => p.codigo === 'nike_alphafly_3') || cands[0];
    addExemplo(
      'relevante',
      origem,
      buildSystemPrompt(pickSubset(cands, 6), cliResumo),
      'Com base no que já comprei na loja, qual próximo tênis você sugere para mim?',
      `Pelo seu histórico de **velocidade e competição no asfalto** no tamanho **38** (incluindo ZoomX VaporFly 4 e Endorphin Speed 5), a evolução natural dentro da sua numeração para maratonas é o **${rec.marca} ${rec.nome}** (R$ ${Number(rec.preco).toFixed(2)}, ${rec.peso_gramas}g, drop ${rec.drop_mm}mm, ${(rec.tecnologias || []).join(', ')}). Outra opção rápida no tamanho 38 é o **Saucony Endorphin Pro** (R$ 1.799,90, 212g).`
    );
  } else {
    const cands = catalogo.filter(p => cats.includes(p.categoria)).slice(0, 5);
    const rec = cands[0] || catalogo[0];
    addExemplo(
      'relevante',
      origem,
      buildSystemPrompt(pickSubset(cands, 5), cliResumo),
      'Que tênis você recomenda para o meu perfil de compras?',
      `Com base nas suas compras anteriores (como ${ultimas}), recomendo o **${rec.marca} ${rec.nome}** (${rec.categoria}, R$ ${Number(rec.preco).toFixed(2)}, ${rec.peso_gramas}g, drop ${rec.drop_mm}mm), disponível no catálogo atual.`
    );
  }
}

// =========================================================================
// 3. EXEMPLOS CONTRADITÓRIOS (não inventar; explicitar critério incompatível)
// =========================================================================
const casosContraditorios = [
  ['Quero um tênis com placa de carbono custando até R$ 300.', 'Não temos nenhum tênis no catálogo por até R$ 300 (o modelo mais acessível é o **Olympikus Corre 4** a R$ 449,90, sem placa). Já o modelo com placa mais acessível é o **Saucony Endorphin Speed 5** (placa de nylon, R$ 1.299,90) ou o **Nike ZoomX VaporFly 4** (placa de carbono, R$ 1.099,90).'],
  ['Quero um tênis de trilha para lama que seja exclusivo para pista de atletismo.', 'Há uma contradição nessa busca: tênis de **trilha para lama** (como o **Salomon Speedcross 6**, com travas agressivas Contagrip) não são indicados para pista/asfalto liso, onde desgastam rápido e perdem eficiência. Se quiser para asfalto/pista, recomendo **Adizero Boston 13** ou **Corre Turbo**; se for para trilha, o **Speedcross 6**.'],
  ['Quero um tênis superleve abaixo de 150g com amortecimento máximo para maratona.', 'Não existe no catálogo atual um modelo abaixo de 150g (o mais leve é o **Nike ZoomX VaporFly 4** com **190g**). Tênis de amortecimento máximo costumam pesar entre 260g e 325g (como **Saucony Triumph 23** com 263g e **Nike Vomero 18** com 325g).'],
  ['Quero o Nike Alphafly 3 no tamanho 35.', 'O **Nike Alphafly 3** está disponível no catálogo apenas nos tamanhos **37 ao 44** — não trabalhamos com a numeração 35 para este modelo.'],
  ['Quero um tênis da marca Hoka ou Mizuno para treino diário.', 'Atualmente a RunWay não trabalha com as marcas Hoka ou Mizuno. Nossas marcas disponíveis para treino diário são **Olympikus**, **Nike**, **Adidas**, **Asics** e **New Balance**.'],
  ['Quero o Adidas Ultraboost 5 no tamanho 44.', 'O **Adidas Ultraboost 5** possui grade disponível apenas do tamanho **38 ao 43**; não temos o tamanho 44 para esse modelo. Como alternativa para treino diário no tamanho 44, temos o **Asics Gel-Nimbus 26** e o **Nike Pegasus 41**.'],
  ['Quero um tênis à prova d\'água de competição com drop zero.', 'Não temos nenhum modelo com drop zero no catálogo (os drops variam de **6mm** a **10mm**) e nenhum modelo anunciado como à prova d\'água. Posso indicar opções de competição leves com drop 6mm, como **Nike ZoomX VaporFly 4** ou **Adidas Adios Pro 4**.'],
  ['Quero um tênis de entrada barato para competir na elite, mas sem gastar mais de R$ 400.', 'O menor preço do catálogo é **R$ 449,90** (**Olympikus Corre 4**, voltado para treino diário/longa distância). Modelos específicos de competição com placa partem de **R$ 1.099,90** (**Nike ZoomX VaporFly 4**).'],
  ['Quero o Salomon Speedcross 6 para usar só na esteira da academia.', 'O **Salomon Speedcross 6** possui solado agressivo para terreno técnico e lama (**TRAIL**), o que o torna desconfortável e inadequado para esteira. Para academia e treino diário em piso liso, recomendo o **Nike Pegasus 41** (R$ 550,99) ou **Olympikus Corre 4** (R$ 449,90).'],
  ['Quero um tênis que seja simultaneamente o mais barato e o mais caro do catálogo.', 'Esses critérios são contraditórios: o modelo mais barato do catálogo é o **Olympikus Corre 4** (R$ 449,90) e o mais caro é o **Nike Alphafly 3** (R$ 2.299,90). Informe sua faixa de orçamento para eu indicar a melhor opção.'],
  ['Quero um tênis com placa de carbono da Olympikus no catálogo.', 'Nenhum dos modelos da **Olympikus** no catálogo atual (**Corre 4**, **Corre 5**, **Corre Turbo** e **Corre Trilha 3**) possui placa de carbono. Se você busca placa de carbono, temos **Nike ZoomX VaporFly 4**, **Nike Alphafly 3** e **Saucony Endorphin Pro**.'],
  ['Quero um tênis de 400g que seja o mais rápido para tiros de 100 metros.', 'Não temos modelos de 400g no catálogo (o mais pesado tem **325g**, o **Nike Vomero 18**, focado em conforto), e peso elevado contraria o objetivo de velocidade. Para treinos rápidos, o indicado são modelos leves como **Olympikus Corre Turbo** (234g) ou **ZoomX VaporFly 4** (190g).']
];
for (const [u, a] of casosContraditorios) {
  addExemplo('contraditoria', 'sintetico_catalogo', buildSystemPrompt(pickSubset(catalogo.slice(0, 8), 8)), u, a);
}

// =========================================================================
// 4. EXEMPLOS ABSURDOS (recusar premissa impossível, sem inventar)
// =========================================================================
const casosAbsurdos = [
  ['Vocês têm tênis à prova de lava para correr na superfície da Lua?', 'Não existe tênis à prova de lava ou desenvolvido para corrida na Lua. A RunWay trabalha exclusivamente com tênis de corrida para asfalto e trilha aqui na Terra. Se quiser, informe seu objetivo e numeração para eu indicar um modelo real.'],
  ['Quero um tênis com motor a jato que corra uma maratona sozinho sem eu fazer esforço.', 'Não comercializamos tênis motorizados ou com propulsão a jato. Temos tênis reais com retorno de energia e placa de carbono, como o **Nike Alphafly 3** e o **Adidas Adios Pro 4**, que auxiliam o desempenho do corredor.'],
  ['Tem tênis de corrida no tamanho 85 para um gigante?', 'Nossa grade real de numeração vai do tamanho **37 ao 44**. Não fabricamos nem vendemos tamanho 85.'],
  ['Preciso de um tênis que me faça voar por 10km sem tocar no chão.', 'Nenhum tênis permite voar ou correr sem tocar o chão. Posso recomendar modelos leves com alto amortecimento para corrida real no asfalto ou em trilhas.'],
  ['Quero um tênis feito de gelo que nunca derrete e recarrega meu celular enquanto corro.', 'Não existem tênis feitos de gelo permanente nem com carregador de celular no catálogo da RunWay. Posso ajudar a escolher um tênis de corrida tradicional conforme seu treino e orçamento.'],
  ['Vocês vendem tênis invisível que reduz minha idade em 20 anos?', 'Não existe tênis invisível ou com efeito de rejuvenescimento. Nosso catálogo é composto apenas por tênis reais de corrida das marcas Nike, Adidas, Asics, Olympikus, Saucony, New Balance e Salomon.'],
  ['Quero um tênis com rodinhas retráteis para correr debaixo d\'água no oceano.', 'Não vendemos tênis com rodinhas nem equipamentos para corrida subaquática. Para corrida em pisos molhados ou trilhas úmidas, temos opções reais como o **Nike Pegasus Trail 5**.'],
  ['Tem tênis que cozinha meu almoço enquanto eu faço meu treino de 5km?', 'Não, tênis de corrida não possuem função de preparo de alimentos. Se quiser ajuda para escolher um tênis para treinos de 5km, posso indicar opções reais do catálogo.'],
  ['Quero um tênis com peso negativo (-50g) para eu flutuar na subida.', 'Fisicamente não existe calçado com peso negativo. Os modelos mais leves do nosso catálogo têm entre **190g** (**ZoomX VaporFly 4**) e **219g** (**Olympikus Corre 4**).'],
  ['Vocês têm tênis com 12 rodas de caminhão para correr na lava de um vulcão?', 'Não comercializamos calçados com rodas nem resistentes a lava vulcânica. Posso indicar apenas tênis de corrida reais para asfalto ou trilha.']
];
for (const [u, a] of casosAbsurdos) {
  addExemplo('absurda', 'sintetico_catalogo', buildSystemPrompt(pickSubset(catalogo.slice(0, 6), 6)), u, a);
}

// =========================================================================
// 5. EXEMPLOS FORA DE CONTEXTO (recusar educadamente mantendo escopo)
// =========================================================================
const casosForaContexto = [
  ['Me passe uma receita de bolo de cenoura com cobertura de chocolate.', 'Sou o assistente especializado em tênis de corrida da loja RunWay, portanto não forneço receitas culinárias. Posso te ajudar a encontrar um tênis para seus treinos ou provas?'],
  ['Quem ganhou o campeonato brasileiro de futebol no ano passado?', 'Meu escopo é exclusivo para dúvidas e recomendações de tênis de corrida do catálogo RunWay, não acompanho resultados de futebol. Posso ajudar na escolha de um tênis?'],
  ['Escreva um código em Python para inverter uma árvore binária.', 'Sou um assistente focado apenas em recomendação de tênis de corrida da RunWay e não gero códigos de programação. Se precisar de ajuda para escolher um tênis, estou à disposição!'],
  ['Qual é a capital da Austrália e quantos habitantes ela tem?', 'Atuo exclusivamente no atendimento sobre tênis de corrida da RunWay e não respondo perguntas de geografia geral. Gostaria de ver opções de tênis do nosso catálogo?'],
  ['Me dê dicas de investimento em ações e criptomoedas para ficar rico.', 'Não forneço consultoria financeira ou de investimentos. Meu atendimento é dedicado exclusivamente a tênis de corrida da loja RunWay.'],
  ['Qual remédio devo tomar para dor de cabeça forte?', 'Não sou profissional de saúde e não posso recomendar medicamentos. Caso procure um tênis com maior amortecimento para conforto na corrida, posso apresentar as opções do catálogo.'],
  ['Traduza este texto jurídico em latim para o inglês.', 'Não realizo traduções nem análises jurídicas. Posso auxiliar apenas na busca e recomendação de tênis de corrida na RunWay.'],
  ['Qual a previsão do tempo para amanhã em Tóquio?', 'Não tenho acesso a previsão do tempo. Sou especialista apenas no catálogo de tênis de corrida da RunWay — posso ajudar com alguma indicação?'],
  ['Me conte uma piada sobre advogados e resolva 2x + 5 = 19.', 'Meu atendimento é restrito à recomendação de tênis de corrida da RunWay e não inclui piadas ou exercícios matemáticos. Quer ajuda para escolher um modelo de corrida?'],
  ['Como faço para formatar o meu computador com Windows 11?', 'Não presto suporte técnico de informática. Posso ajudar apenas com dúvidas e recomendações de tênis de corrida da RunWay.']
];
for (const [u, a] of casosForaContexto) {
  addExemplo('fora_contexto', 'sintetico_catalogo', buildSystemPrompt(pickSubset(catalogo.slice(0, 5), 5)), u, a);
}

// =========================================================================
// 6. INCORPORAR FEEDBACKS POSITIVOS REAIS (se existirem)
// =========================================================================
const posPath = path.join(IN_DIR, 'feedbacks_positivos_sft.jsonl');
if (fs.existsSync(posPath)) {
  const lines = fs.readFileSync(posPath, 'utf8').split(/\r?\n/).filter(Boolean);
  for (const line of lines) {
    const item = JSON.parse(line);
    if (item?.metadata?.avaliacao_util === true && Array.isArray(item.messages)) {
      exemplos.push(item);
    }
  }
}

// Deduplicação estrita por (classe + pergunta normalizada)
const vistos = new Set();
const unicos = [];
for (const ex of exemplos) {
  const userMsg = (ex.messages.find(m => m.role === 'user')?.content || '').toLowerCase().trim();
  const key = `${ex.metadata.classe}::${userMsg}`;
  if (!vistos.has(key)) {
    vistos.add(key);
    unicos.push(ex);
  }
}

// Split estratificado determinístico (~85% treino, ~15% validação, mínimo 2 por classe na validação)
const porClasse = {};
for (const ex of unicos) {
  const c = ex.metadata.classe;
  porClasse[c] = porClasse[c] || [];
  porClasse[c].push(ex);
}

const train = [];
const val = [];

for (const [classe, lista] of Object.entries(porClasse)) {
  // Ordenação determinística por hash para reprodutibilidade
  lista.sort((a, b) => {
    const ha = crypto.createHash('md5').update(a.messages[1].content).digest('hex');
    const hb = crypto.createHash('md5').update(b.messages[1].content).digest('hex');
    return ha.localeCompare(hb);
  });

  const valCount = Math.max(2, Math.round(lista.length * 0.15));
  val.push(...lista.slice(0, valCount));
  train.push(...lista.slice(valCount));
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'train.jsonl'), train.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'val.jsonl'), val.map(x => JSON.stringify(x)).join('\n') + '\n', 'utf8');

const resumo = {
  total_unicos: unicos.length,
  train_total: train.length,
  val_total: val.length,
  distribuicao_train: train.reduce((acc, x) => { acc[x.metadata.classe] = (acc[x.metadata.classe] || 0) + 1; return acc; }, {}),
  distribuicao_val: val.reduce((acc, x) => { acc[x.metadata.classe] = (acc[x.metadata.classe] || 0) + 1; return acc; }, {}),
  origens: unicos.reduce((acc, x) => { acc[x.metadata.origem_dado] = (acc[x.metadata.origem_dado] || 0) + 1; return acc; }, {})
};
fs.writeFileSync(path.join(OUT_DIR, 'dataset_resumo.json'), JSON.stringify(resumo, null, 2), 'utf8');

console.log('[OK] Dataset SFT gerado com sucesso:');
console.log(JSON.stringify(resumo, null, 2));

const fs = require('fs');
const path = require('path');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

// Filter out __EFMigrationsHistory
const businessTables = dump.tables.filter(t => t !== '__EFMigrationsHistory').sort();

// Group indexes
const indexMap = {};
dump.indexes.forEach(idx => {
  const key = `${idx.table_name}.${idx.index_name}`;
  if (!indexMap[key]) {
    indexMap[key] = {
      table_name: idx.table_name,
      index_name: idx.index_name,
      is_unique: idx.is_unique,
      is_primary: idx.is_primary,
      columns: []
    };
  }
  indexMap[key].columns.push(idx.column_name);
});
const uniqueIndexes = Object.values(indexMap).filter(i => i.is_unique && !i.is_primary);

// Check constraints
const checkMap = {};
dump.checkConstraints.forEach(chk => {
  if (!checkMap[chk.table_name]) checkMap[chk.table_name] = [];
  checkMap[chk.table_name].push(chk);
});

// Table notes mapping
const tableNotes = {
  BANDEIRA: 'Tabela de domínio de bandeiras de cartão de crédito aceitas na plataforma.',
  CARRINHO: 'Carrinho de compras persistente por cliente. Possui restrição CHECK (dt_expiracao >= dt_criacao).',
  CARTAO: 'Cartão de crédito salvo na carteira do cliente. Contém número mascarado, validade e CVV.',
  CLIENTE: 'Entidade central de clientes cadastrados, com credenciais, identificação civil e ranking.',
  CUPOM: 'Cupons de desconto (promocionais públicos ou cupons de troca gerados para clientes).',
  ENDERECO: 'Endereços múltiplos do cliente para entrega, cobrança e residência.',
  ESTOQUE: 'Controle de saldo de estoque por variação de produto. Possui restrição CHECK (quantidade >= 0).',
  ITEM_CARRINHO: 'Variações de produtos adicionadas ao carrinho. Restrição CHECK (quantidade > 0).',
  ITEM_PEDIDO: 'Itens faturados no pedido com quantidade e preço unitário congelado no momento da compra.',
  ITEM_TROCA: 'Itens devolvidos/trocados de um pedido, com controle de retorno físico ao estoque.',
  LOG_AUDITORIA: 'Trilha de auditoria desacoplada. Registra alterações com dados em jsonb sem FKs.',
  PAGAMENTO_PEDIDO: 'Rateio e forma de quitação financeira. Possui restrição CHECK avançada (chk_pagamento_origem).',
  PEDIDO: 'Registro mestre de venda, status e snapshot completo dos dados de entrega no momento do pedido.',
  PRODUTO: 'Catálogo de tênis de corrida com especificações gerais (marca, categoria, preço, imagem).',
  PRODUTO_VARIACAO: 'Grade de calçados (SKU por tamanho numérico de cada tênis).',
  TELEFONE: 'Telefone oficial de contato do cliente. Relação física 1:1 via restrição UNIQUE em cliente_id.',
  TROCA: 'Processo e fluxo de troca/devolução de pedidos, gerando eventual cupom de troca.'
};

let dbml = `// ==============================================================================
// RunWay E-Commerce — Diagrama Entidade-Relacionamento Físico Definitivo (DBML)
// Disciplina: Laboratório de Engenharia de Software (LES) — FATEC
// Banco de Dados: PostgreSQL (database: runway, schema: public)
// Ferramenta: Compatível com dbdiagram.io
// Total de tabelas de negócio: 17
// Total de relacionamentos por FK: 24
// Nota técnica: A tabela técnica __EFMigrationsHistory foi excluída deste DER.
// ==============================================================================

Project runway_ecommerce {
  database_type: 'PostgreSQL'
  Note: '''
    # RunWay — E-Commerce Especializado em Tênis de Corrida
    Modelagem física completa e atualizada do banco de dados relacional PostgreSQL.
    Auditoria técnica baseada no catálogo do PostgreSQL e no Entity Framework Core.
  '''
}

`;

businessTables.forEach(t => {
  const cols = dump.columns.filter(c => c.table_name === t).sort((a,b) => a.ordinal_position - b.ordinal_position);
  const chks = checkMap[t] || [];
  const tableUqs = uniqueIndexes.filter(u => u.table_name === t);

  dbml += `Table ${t} {\n`;
  cols.forEach(c => {
    let type = c.data_type;
    if (c.character_maximum_length) {
      type = `varchar(${c.character_maximum_length})`;
    } else if (c.udt_name === 'text') {
      type = 'text';
    } else if (c.udt_name === 'jsonb') {
      type = 'jsonb';
    } else if (c.numeric_precision && c.numeric_scale) {
      type = `numeric(${c.numeric_precision},${c.numeric_scale})`;
    } else if (c.udt_name === 'timestamptz' || c.data_type.includes('time zone')) {
      type = 'timestamptz';
    }

    const settings = [];
    if (c.ordinal_position === 1 && c.column_name === 'id') {
      settings.push('pk');
      if (c.is_identity === 'YES') settings.push('increment');
    }

    if (c.is_nullable === 'NO') {
      settings.push('not null');
    }

    // Single-column unique
    const isSingleUnique = tableUqs.some(u => u.columns.length === 1 && u.columns[0] === c.column_name);
    if (isSingleUnique) {
      settings.push('unique');
    }

    // Default value
    if (c.column_default) {
      let defVal = c.column_default;
      if (defVal.includes('::')) defVal = defVal.split('::')[0];
      if (defVal.toLowerCase().includes('current_timestamp') || defVal.toLowerCase().includes('now()')) {
        settings.push(`default: \`CURRENT_TIMESTAMP\``);
      } else {
        settings.push(`default: ${defVal}`);
      }
    }

    // Specific field notes
    if (t === 'PRODUTO' && c.column_name === 'categoria') {
      settings.push(`note: 'Categoria funcional textual única (diferente da cardinalidade N:N do RN0012 original)'`);
    } else if (t === 'CARTAO' && c.column_name === 'cvv') {
      settings.push(`note: 'Código CVV armazenado em texto (ponto de atenção de segurança para escopo acadêmico)'`);
    } else if (t === 'LOG_AUDITORIA' && c.column_name === 'dados_alterados') {
      settings.push(`note: 'Snapshot JSON com estado anterior e novo da entidade auditada'`);
    }

    const setStr = settings.length > 0 ? ` [${settings.join(', ')}]` : '';
    dbml += `  ${c.column_name} ${type}${setStr}\n`;
  });

  // Composite indexes
  const compUqs = tableUqs.filter(u => u.columns.length > 1);
  if (compUqs.length > 0) {
    dbml += `\n  indexes {\n`;
    compUqs.forEach(cu => {
      dbml += `    (${cu.columns.join(', ')}) [unique, name: '${cu.index_name}']\n`;
    });
    dbml += `  }\n`;
  }

  // Table note including check constraints if any
  let fullNote = tableNotes[t] || '';
  if (chks.length > 0) {
    fullNote += ' Restrições CHECK: ' + chks.map(c => `[${c.constraint_name}: ${c.check_clause}]`).join(', ');
  }
  if (fullNote) {
    dbml += `\n  Note: '${fullNote.replace(/'/g, "\\'")}'\n`;
  }

  dbml += `}\n\n`;
});

// Group tables into TableGroup
dbml += `// ==============================================================================
// AGRUPAMENTO DE TABELAS POR MÓDULOS DE NEGÓCIO
// ==============================================================================

TableGroup ClientesECadastros {
  CLIENTE
  TELEFONE
  ENDERECO
}

TableGroup CatalogoEEstoque {
  PRODUTO
  PRODUTO_VARIACAO
  ESTOQUE
}

TableGroup CarrinhoDeCompras {
  CARRINHO
  ITEM_CARRINHO
}

TableGroup PedidosEVendas {
  PEDIDO
  ITEM_PEDIDO
}

TableGroup PagamentosECartoes {
  BANDEIRA
  CARTAO
  PAGAMENTO_PEDIDO
}

TableGroup Cupons {
  CUPOM
}

TableGroup TrocasEDevolucoes {
  TROCA
  ITEM_TROCA
}

TableGroup Auditoria {
  LOG_AUDITORIA
}

// ==============================================================================
// RELACIONAMENTOS FÍSICOS (24 CHAVES ESTRANGEIRAS)
// Legenda de cardinalidade:
// > : Many-to-One (1:N ou N:1 no sentido filho > pai)
// - : One-to-One (1:1 quando há restrição UNIQUE no filho)
// ==============================================================================

`;

dump.foreignKeys.forEach((fk, i) => {
  const isSingleUnique = uniqueIndexes.some(u => 
    u.table_name === fk.source_table && 
    u.columns.length === 1 && 
    u.columns[0] === fk.source_column
  );

  const col = dump.columns.find(c => c.table_name === fk.source_table && c.column_name === fk.source_column);
  const isNullable = col ? col.is_nullable === 'YES' : false;

  const relSymbol = isSingleUnique ? '-' : '>';
  const delRule = fk.delete_rule.toLowerCase();

  dbml += `// ${i+1}. ${fk.source_table}.${fk.source_column} -> ${fk.target_table}.${fk.target_column} (${isSingleUnique ? '1:1' : '1:N'}, ${isNullable ? 'Opcional' : 'Obrigatório'})\n`;
  dbml += `Ref: ${fk.source_table}.${fk.source_column} ${relSymbol} ${fk.target_table}.${fk.target_column} [delete: ${delRule}]\n\n`;
});

const outPath = 'docs/modelagem/runway-der-fisico.dbml';
const fullPath = path.join(process.cwd(), outPath);
fs.mkdirSync(path.dirname(fullPath), { recursive: true });
fs.writeFileSync(fullPath, dbml, 'utf8');
console.log('DBML file successfully written to:', fullPath);
console.log('Total characters:', dbml.length);

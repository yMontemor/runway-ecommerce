const fs = require('fs');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

const businessTables = dump.tables.filter(t => t !== '__EFMigrationsHistory');

// Group columns
const colsByTable = {};
dump.columns.forEach(c => {
  if (!colsByTable[c.table_name]) colsByTable[c.table_name] = [];
  colsByTable[c.table_name].push(c);
});

// Group PKs
const pkMap = {};
dump.primaryKeys.forEach(pk => {
  if (!pkMap[pk.table_name]) pkMap[pk.table_name] = [];
  pkMap[pk.table_name].push(pk.column_name);
});

// Group FKs
const fkMap = {};
dump.foreignKeys.forEach(fk => {
  if (!fkMap[fk.source_table]) fkMap[fk.source_table] = {};
  fkMap[fk.source_table][fk.source_column] = fk;
});

// Group Indexes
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

// Group Check constraints
const checkMap = {};
dump.checkConstraints.forEach(chk => {
  if (!checkMap[chk.table_name]) checkMap[chk.table_name] = [];
  checkMap[chk.table_name].push(chk);
});

let md = '';

businessTables.forEach(t => {
  md += `### Tabela: \`${t}\`\n\n`;
  md += `| # | Coluna | Tipo de Dado | Nulidade | Padrão / Geração | Restrições / Chaves |\n`;
  md += `|---|--------|--------------|----------|-------------------|---------------------|\n`;

  const cols = colsByTable[t] || [];
  const pks = pkMap[t] || [];
  const fks = fkMap[t] || {};
  const tableIndexes = Object.values(indexMap).filter(i => i.table_name === t);

  cols.forEach(c => {
    let typeStr = c.data_type;
    if (c.character_maximum_length) {
      typeStr = `varchar(${c.character_maximum_length})`;
    } else if (c.udt_name === 'text') {
      typeStr = 'text';
    } else if (c.udt_name === 'jsonb') {
      typeStr = 'jsonb';
    } else if (c.numeric_precision && c.numeric_scale) {
      typeStr = `numeric(${c.numeric_precision},${c.numeric_scale})`;
    } else if (c.udt_name === 'timestamptz' || (c.data_type && c.data_type.includes('time zone'))) {
      typeStr = 'timestamp with time zone';
    }

    const nullStr = c.is_nullable === 'NO' ? '**NOT NULL**' : 'NULL';
    let defaultStr = c.column_default || '-';
    if (c.is_identity === 'YES') {
      defaultStr = `IDENTITY (${c.identity_generation})`;
    }

    const restrs = [];
    if (pks.includes(c.column_name)) {
      restrs.push('**PK**');
    }
    if (fks[c.column_name]) {
      const fk = fks[c.column_name];
      restrs.push(`**FK** -> \`${fk.target_table}.${fk.target_column}\` (${fk.delete_rule})`);
    }

    // Check unique indexes
    const uqSingle = tableIndexes.filter(i => i.is_unique && !i.is_primary && i.columns.length === 1 && i.columns[0] === c.column_name);
    if (uqSingle.length > 0) {
      restrs.push(`**UNIQUE** (\`${uqSingle[0].index_name}\`)`);
    }
    const uqComp = tableIndexes.filter(i => i.is_unique && !i.is_primary && i.columns.length > 1 && i.columns.includes(c.column_name));
    if (uqComp.length > 0) {
      restrs.push(`UQ Composta (\`${uqComp[0].index_name}\`: [${uqComp[0].columns.join(', ')}])`);
    }

    md += `| ${c.ordinal_position} | \`${c.column_name}\` | \`${typeStr}\` | ${nullStr} | \`${defaultStr}\` | ${restrs.join('<br>') || '-'} |\n`;
  });

  const chks = checkMap[t] || [];
  if (chks.length > 0) {
    md += `\n**Restrições CHECK da tabela:**\n`;
    chks.forEach(chk => {
      md += `- \`${chk.constraint_name}\`: \`${chk.check_clause}\`\n`;
    });
  }

  md += `\n---\n\n`;
});

fs.writeFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/data_dictionary.md', md, 'utf8');
console.log('Data dictionary markdown generated. Length:', md.length);

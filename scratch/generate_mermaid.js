const fs = require('fs');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

// Generate Mermaid ER Diagram
let mermaid = 'erDiagram\n';

// 1. Entities & Attributes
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
  if (!fkMap[fk.source_table]) fkMap[fk.source_table] = [];
  fkMap[fk.source_table].push(fk.source_column);
});

businessTables.forEach(t => {
  mermaid += `    ${t} {\n`;
  const cols = colsByTable[t] || [];
  cols.forEach(c => {
    let type = c.udt_name || c.data_type;
    if (c.character_maximum_length) {
      type = `${type}_${c.character_maximum_length}`;
    }
    type = type.replace(/\s+/g, '_');
    const isPk = (pkMap[t] || []).includes(c.column_name);
    const isFk = (fkMap[t] || []).includes(c.column_name);
    let keyMarker = '';
    if (isPk) keyMarker = 'PK';
    else if (isFk) keyMarker = 'FK';
    
    // In Mermaid: type name keyMarker "comment"
    mermaid += `        ${type} ${c.column_name} ${keyMarker}\n`;
  });
  mermaid += `    }\n\n`;
});

// 2. Relationships
// Syntax:
// One-to-many: TABLE_A ||--o{ TABLE_B : "relates"
// One-to-one: TABLE_A ||--|| TABLE_B : "relates" or ||--o|
// Zero-or-one to many: TABLE_A |o--o{ TABLE_B
// Let's analyze each FK

// Unique indexes for 1:1 detection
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

dump.foreignKeys.forEach(fk => {
  const isUnique = uniqueIndexes.some(u => 
    u.table_name === fk.source_table && 
    u.columns.length === 1 && 
    u.columns[0] === fk.source_column
  );

  const isNullable = fk.is_nullable === 'YES';

  // target_table (parent) --- source_table (child)
  // If child column has UNIQUE -> 1:1 (or 1:0..1)
  // If child column nullable -> |o (zero or one)
  // If not unique -> o{ (zero or many) or |{ (one or many)
  // Let's determine relationship symbols:
  let relSymbol = '';
  if (isUnique) {
    // 1 to (0..1) or 1 to 1
    relSymbol = isNullable ? '||--o|' : '||--||';
  } else {
    // 1 to (0..N)
    relSymbol = '||--o{';
  }

  // Label: column name or action
  const label = `"${fk.source_column}"`;
  mermaid += `    ${fk.target_table} ${relSymbol} ${fk.source_table} : ${label}\n`;
});

fs.writeFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/mermaid_er.mmd', mermaid, 'utf8');
console.log('Mermaid ER written. Length:', mermaid.length);

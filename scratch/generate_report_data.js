const fs = require('fs');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

// Filter out __EFMigrationsHistory for business tables
const businessTables = dump.tables.filter(t => t !== '__EFMigrationsHistory');

// Group columns by table
const tableColumns = {};
businessTables.forEach(t => {
  tableColumns[t] = dump.columns.filter(c => c.table_name === t).sort((a,b) => a.ordinal_position - b.ordinal_position);
});

// Primary keys
const pkMap = {};
dump.primaryKeys.forEach(pk => {
  if (!pkMap[pk.table_name]) pkMap[pk.table_name] = [];
  pkMap[pk.table_name].push(pk.column_name);
});

// Indexes grouped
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

// Check constraints by table
const checkMap = {};
dump.checkConstraints.forEach(chk => {
  if (!checkMap[chk.table_name]) checkMap[chk.table_name] = [];
  checkMap[chk.table_name].push(chk);
});

// Foreign keys by source table
const fkSourceMap = {};
dump.foreignKeys.forEach(fk => {
  if (!fkSourceMap[fk.source_table]) fkSourceMap[fk.source_table] = [];
  fkSourceMap[fk.source_table].push(fk);
});

console.log('--- SUMMARY PER TABLE ---');
businessTables.forEach(t => {
  const cols = tableColumns[t] || [];
  const pks = pkMap[t] || [];
  const fks = fkSourceMap[t] || [];
  const uqs = Object.values(indexMap).filter(i => i.table_name === t && i.is_unique && !i.is_primary);
  const chks = checkMap[t] || [];
  console.log(`Table: ${t.padEnd(20, ' ')} | Cols: ${cols.length.toString().padStart(2, ' ')} | PK: [${pks.join(', ')}] | FKs: ${fks.length} | UQs: ${uqs.length} | CHKs: ${chks.length}`);
});

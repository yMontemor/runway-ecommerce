const fs = require('fs');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

// 1. Group indexes by table & index_name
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

// Unique non-primary indexes:
const uniqueIndexes = Object.values(indexMap).filter(i => i.is_unique && !i.is_primary);
console.log('=== UNIQUE INDEXES (NON-PK) ===');
uniqueIndexes.forEach(u => {
  console.log(`${u.table_name} [${u.index_name}]: (${u.columns.join(', ')})`);
});

// Non-unique indexes:
const nonUniqueIndexes = Object.values(indexMap).filter(i => !i.is_unique && !i.is_primary);
console.log('\n=== NON-UNIQUE INDEXES ===');
nonUniqueIndexes.forEach(nu => {
  console.log(`${nu.table_name} [${nu.index_name}]: (${nu.columns.join(', ')})`);
});

// 2. Foreign Keys Analysis
console.log('\n=== ALL 24 FOREIGN KEYS WITH CARDINALITY & UNIQUE CHECK ===');
dump.foreignKeys.forEach((fk, i) => {
  // Check if source_column is unique
  const isUnique = uniqueIndexes.some(u => 
    u.table_name === fk.source_table && 
    u.columns.length === 1 && 
    u.columns[0] === fk.source_column
  );
  
  // composite unique?
  const inCompositeUnique = uniqueIndexes.filter(u =>
    u.table_name === fk.source_table &&
    u.columns.includes(fk.source_column) &&
    u.columns.length > 1
  ).map(u => u.columns.join('+'));

  const card = isUnique ? '1:1 (ou 1:0..1)' : '1:N';
  const nullDesc = fk.is_nullable === 'YES' ? 'Opcional (NULL)' : 'Obrigatório (NOT NULL)';
  
  console.log(`${i+1}. ${fk.source_table}.${fk.source_column} -> ${fk.target_table}.${fk.target_column}`);
  console.log(`   Cardinalidade: ${card} | FK Nullable: ${fk.is_nullable} (${nullDesc}) | ON DELETE: ${fk.delete_rule} | ON UPDATE: ${fk.update_rule}`);
  if (inCompositeUnique.length > 0) {
    console.log(`   * Participa de UNIQUE Composta: ${inCompositeUnique.join('; ')}`);
  }
});

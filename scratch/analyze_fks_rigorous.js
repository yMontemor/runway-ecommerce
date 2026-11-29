const fs = require('fs');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

// Unique non-primary indexes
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

console.log('=== TABELAS E TODAS AS 24 FKS DETALHADAS ===');
dump.foreignKeys.forEach((fk, idx) => {
  const col = dump.columns.find(c => c.table_name === fk.source_table && c.column_name === fk.source_column);
  const isNullable = col ? col.is_nullable === 'YES' : false;
  
  const isSingleUnique = uniqueIndexes.some(u => 
    u.table_name === fk.source_table && 
    u.columns.length === 1 && 
    u.columns[0] === fk.source_column
  );

  const compUnique = uniqueIndexes.filter(u => 
    u.table_name === fk.source_table && 
    u.columns.length > 1 && 
    u.columns.includes(fk.source_column)
  ).map(u => u.columns.join(' + '));

  let cardFisica = '';
  if (isSingleUnique) {
    cardFisica = isNullable ? '0..1 : 0..1 (1:1 opcional)' : '1 : 0..1 (1:1 obrigatório no filho)';
  } else {
    cardFisica = isNullable ? '0..1 : 0..N (1:N com FK opcional)' : '1 : 0..N (1:N com FK obrigatória)';
  }

  console.log(`${(idx+1).toString().padStart(2, ' ')}. ${fk.source_table}.${fk.source_column} -> ${fk.target_table}.${fk.target_column}`);
  console.log(`    Cardinalidade Física: ${cardFisica}`);
  console.log(`    Nulidade FK: ${isNullable ? 'NULL (Opcional)' : 'NOT NULL (Obrigatório)'}`);
  console.log(`    ON DELETE: ${fk.delete_rule} | ON UPDATE: ${fk.update_rule}`);
  if (isSingleUnique) console.log(`    -> Possui UNIQUE Index na coluna FK: SIM (força 1:1)`);
  if (compUnique.length > 0) console.log(`    -> Participa de UNIQUE Composta: ${compUnique.join('; ')}`);
});

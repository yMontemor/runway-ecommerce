const fs = require('fs');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

const businessTables = dump.tables.filter(t => t !== '__EFMigrationsHistory').sort();

console.log('=== VERIFICAÇÃO COMPLETA DE TODAS AS TABELAS ===');
businessTables.forEach(t => {
  const cols = dump.columns.filter(c => c.table_name === t).sort((a,b) => a.ordinal_position - b.ordinal_position);
  console.log(`\nTABELA: ${t} (${cols.length} colunas)`);
  cols.forEach(c => {
    let tStr = c.data_type;
    if (c.character_maximum_length) tStr += `(${c.character_maximum_length})`;
    if (c.numeric_precision && c.numeric_scale) tStr += `(${c.numeric_precision},${c.numeric_scale})`;
    console.log(`  ${c.ordinal_position}. ${c.column_name.padEnd(25, ' ')} ${tStr.padEnd(30, ' ')} ${c.is_nullable === 'NO' ? 'NOT NULL' : 'NULL    '} def: ${c.column_default || (c.is_identity === 'YES' ? 'IDENTITY' : '-')}`);
  });
});

const fs = require('fs');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

const businessTables = dump.tables.filter(t => t !== '__EFMigrationsHistory').sort();

console.log('=== EXACT COLUMN COUNT PER TABLE ===');
let totalCols = 0;
businessTables.forEach(t => {
  const cols = dump.columns.filter(c => c.table_name === t);
  console.log(`${t.padEnd(20, ' ')}: ${cols.length.toString().padStart(2, ' ')} colunas`);
  totalCols += cols.length;
});
console.log(`TOTAL DE COLUNAS DE NEGÓCIO: ${totalCols}`);

const efCols = dump.columns.filter(c => c.table_name === '__EFMigrationsHistory');
console.log(`__EFMigrationsHistory: ${efCols.length} colunas`);
console.log(`TOTAL GERAL NO BANCO: ${totalCols + efCols.length}`);

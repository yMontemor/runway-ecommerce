const fs = require('fs');
const path = require('path');

const dbmlPath = path.join(__dirname, '../docs/modelagem/runway-der-fisico.dbml');
const content = fs.readFileSync(dbmlPath, 'utf8');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));
const businessTables = dump.tables.filter(t => t !== '__EFMigrationsHistory').sort();

console.log('=== VALIDAÇÃO ESTRUTURAL E PROGRAMÁTICA DO DBML ===');

// 1. Check Tables declared
const tableMatches = [...content.matchAll(/Table\s+(\w+)\s*\{([^}]+)\}/gs)];
console.log(`1. Tabelas declaradas no DBML: ${tableMatches.length} (esperado: 17)`);

const foundTables = tableMatches.map(m => m[1]).sort();
const missingTables = businessTables.filter(t => !foundTables.includes(t));
const extraTables = foundTables.filter(t => !businessTables.includes(t));

console.log(`   - Tabelas ausentes: ${missingTables.length === 0 ? 'NENHUMA (OK)' : missingTables.join(', ')}`);
console.log(`   - Tabelas extras: ${extraTables.length === 0 ? 'NENHUMA (OK)' : extraTables.join(', ')}`);

// 2. Check Columns per table
let totalColumnsFound = 0;
let columnDiscrepancies = [];

tableMatches.forEach(m => {
  const tableName = m[1];
  const tableBody = m[2];
  
  // get lines in body excluding indexes and Note
  const lines = tableBody.split('\n')
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('indexes') && !l.startsWith('(') && !l.startsWith('Note:') && !l.startsWith('//') && l !== '}');

  const expectedCols = dump.columns.filter(c => c.table_name === tableName).sort((a,b) => a.ordinal_position - b.ordinal_position);
  
  // Extract column names from lines
  const declaredCols = lines.map(l => l.split(/\s+/)[0]);
  totalColumnsFound += declaredCols.length;

  if (declaredCols.length !== expectedCols.length) {
    columnDiscrepancies.push(`${tableName}: esperava ${expectedCols.length}, encontrou ${declaredCols.length}`);
  }

  // Check each column
  expectedCols.forEach(ec => {
    if (!declaredCols.includes(ec.column_name)) {
      columnDiscrepancies.push(`${tableName}.${ec.column_name} ausente no DBML`);
    }
  });
});

console.log(`2. Total de colunas encontradas nos blocos Table: ${totalColumnsFound} (esperado: 139)`);
console.log(`   - Discrepâncias de colunas: ${columnDiscrepancies.length === 0 ? 'NENHUMA (OK)' : columnDiscrepancies.join('; ')}`);

// 3. Check Relationships (Refs)
const refMatches = [...content.matchAll(/Ref:\s+(\w+\.\w+)\s*([->])\s*(\w+\.\w+)(?:\s*\[([^\]]+)\])?/g)];
console.log(`3. Relacionamentos Ref declarados: ${refMatches.length} (esperado: 24)`);

// Check uniqueness of refs
const refKeys = refMatches.map(m => `${m[1]} ${m[2]} ${m[3]}`);
const duplicateRefs = refKeys.filter((item, index) => refKeys.indexOf(item) !== index);
console.log(`   - Relacionamentos duplicados: ${duplicateRefs.length === 0 ? 'NENHUM (OK)' : duplicateRefs.join(', ')}`);

// Verify against dump foreignKeys
let missingFks = [];
dump.foreignKeys.forEach((fk, i) => {
  const expectedSource = `${fk.source_table}.${fk.source_column}`;
  const expectedTarget = `${fk.target_table}.${fk.target_column}`;
  const found = refMatches.find(m => m[1] === expectedSource && m[3] === expectedTarget);
  if (!found) {
    missingFks.push(`${expectedSource} -> ${expectedTarget}`);
  }
});
console.log(`   - Chaves estrangeiras ausentes no DBML: ${missingFks.length === 0 ? 'NENHUMA (OK)' : missingFks.join('; ')}`);

// 4. Check TableGroups
const groupMatches = [...content.matchAll(/TableGroup\s+(\w+)\s*\{([^}]+)\}/gs)];
console.log(`4. TableGroups declarados: ${groupMatches.length}`);
let groupedTables = [];
groupMatches.forEach(gm => {
  const tList = gm[2].split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//'));
  groupedTables = groupedTables.concat(tList);
});
console.log(`   - Total de tabelas agrupadas: ${groupedTables.length} (esperado: 17)`);
const ungrouped = businessTables.filter(t => !groupedTables.includes(t));
console.log(`   - Tabelas sem grupo: ${ungrouped.length === 0 ? 'NENHUMA (OK)' : ungrouped.join(', ')}`);

// 5. Check Bracket Matching & Syntax integrity
let openBraces = (content.match(/\{/g) || []).length;
let closeBraces = (content.match(/\}/g) || []).length;
console.log(`5. Integridade de chaves: Abertas = ${openBraces}, Fechadas = ${closeBraces} (Match: ${openBraces === closeBraces})`);

const fs = require('fs');
const path = require('path');

const dump = JSON.parse(fs.readFileSync('C:/Users/bielm/.gemini/antigravity-ide/brain/27e3b44a-6cce-4467-8d5f-f0a42b0b70a4/scratch/schema_dump.json', 'utf8'));

console.log('Total tables:', dump.tables.length);
console.log('Total columns:', dump.columns.length);
console.log('Total PKs:', dump.primaryKeys.length);
console.log('Total FKs:', dump.foreignKeys.length);
console.log('Total Unique Constraints/Indexes:', dump.uniqueConstraints.length);

console.log('\n--- ALL FOREIGN KEYS ---');
dump.foreignKeys.forEach((fk, i) => {
  // check if column in table is nullable
  const col = dump.columns.find(c => c.table_name === fk.table_name && c.column_name === fk.column_name);
  const nullable = col ? col.is_nullable : '?';
  // check if this FK column has unique index
  const isUnique = dump.uniqueConstraints.some(u => 
    u.table_name === fk.table_name && 
    (u.column_name === fk.column_name || (Array.isArray(u.columns) && u.columns.length === 1 && u.columns[0] === fk.column_name))
  );

  console.log(`${(i+1).toString().padStart(2, ' ')}. ${fk.table_name}.${fk.column_name} (Null: ${nullable}, Unique: ${isUnique}) -> ${fk.foreign_table_name}.${fk.foreign_column_name} | ON DELETE: ${fk.delete_rule} | [${fk.constraint_name}]`);
});

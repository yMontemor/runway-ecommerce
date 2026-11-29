const fs = require('fs');

const content = fs.readFileSync('backend/Data/RunWayDbContext.cs', 'utf8');

// find all DbSet<T>
const dbSets = [...content.matchAll(/public DbSet<(\w+)>\s+(\w+)\s*\{\s*get;\s*set;\s*\}/g)].map(m => ({ entity: m[1], prop: m[2] }));
console.log('DbSets in RunWayDbContext (Total:', dbSets.length, '):');
dbSets.forEach(d => console.log(` - ${d.prop}: DbSet<${d.entity}>`));

// find all ToTable mappings
const toTables = [...content.matchAll(/ToTable\("([^"]+)"\)/g)].map(m => m[1]);
console.log('\nToTable mappings (Total:', toTables.length, '):');
toTables.forEach(t => console.log(` - ${t}`));

// find all HasOne / WithOne / HasMany / WithMany
console.log('\n--- HasOne/HasMany relationships in DbContext ---');
const relLines = content.split('\n').filter(l => l.includes('.HasOne') || l.includes('.HasMany') || l.includes('.WithOne') || l.includes('.WithMany') || l.includes('.HasForeignKey'));
console.log('Total relationship lines:', relLines.length);


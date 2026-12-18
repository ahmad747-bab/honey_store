// يقرأ بنية قاعدة البيانات فقط (أسماء الجداول والأعمدة وقيم enum) بدون أي بيانات أو كلمات سر.
// التشغيل من Replit Shell:  cd ~/workspace/lib/db && node dump-schema.cjs
const fs = require('fs');
const path = require('path');
const pg = require('pg');

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

const columnsSql = `
  select table_name, column_name, data_type, udt_name, is_nullable, column_default
  from information_schema.columns
  where table_schema = 'public'
  order by table_name, ordinal_position`;

const enumsSql = `
  select t.typname, string_agg(e.enumlabel, ',' order by e.enumsortorder) as labels
  from pg_type t join pg_enum e on e.enumtypid = t.oid
  group by t.typname order by t.typname`;

const constraintsSql = `
  select conrelid::regclass::text as table_name, conname, contype, pg_get_constraintdef(oid) as definition
  from pg_constraint
  where connamespace = 'public'::regnamespace
  order by 1, 2`;

(async () => {
  try {
    await client.connect();
    const [columns, enums, constraints] = await Promise.all([
      client.query(columnsSql),
      client.query(enumsSql),
      client.query(constraintsSql),
    ]);
    const out = path.resolve(__dirname, '../../schema.json');
    fs.writeFileSync(out, JSON.stringify({
      columns: columns.rows,
      enums: enums.rows,
      constraints: constraints.rows,
    }, null, 1));
    console.log('OK  columns:', columns.rows.length, ' enums:', enums.rows.length, ' constraints:', constraints.rows.length);
    console.log('Saved to:', out);
  } catch (e) {
    console.error('ERR', e.message);
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => { });
  }
})();

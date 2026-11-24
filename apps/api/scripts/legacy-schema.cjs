// The immutable initial snapshot is the baseline contract, not the latest schema.
const snapshot = require('../drizzle/meta/0000_snapshot.json');

function expression(value) {
  let text = String(value).trim().replace(/\s+/g, ' ');
  while (text.startsWith('(') && text.endsWith(')')) {
    let depth = 0,
      wraps = true;
    for (let i = 0; i < text.length - 1; i++) {
      if (text[i] === '(') depth++;
      if (text[i] === ')') depth--;
      if (depth === 0) {
        wraps = false;
        break;
      }
    }
    if (!wraps) break;
    text = text.slice(1, -1).trim();
  }
  return text;
}
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

async function validateLegacySchema(client) {
  const fail = (detail) => {
    throw new Error(
      `Legacy schema is incomplete or incompatible (${detail}); no baseline recorded. Restore or upgrade the schema explicitly before retrying.`,
    );
  };
  const columns = (
    await client.query(`
    select t.relname as table_name, a.attname as name, format_type(a.atttypid,a.atttypmod) as type,
      a.attnotnull as not_null, pg_get_expr(d.adbin,d.adrelid) as default_value
    from pg_class t join pg_namespace n on n.oid=t.relnamespace
    join pg_attribute a on a.attrelid=t.oid and a.attnum>0 and not a.attisdropped
    left join pg_attrdef d on d.adrelid=t.oid and d.adnum=a.attnum
    where n.nspname='public' and t.relkind='r'`)
  ).rows;
  const constraints = (
    await client.query(`
    select t.relname as table_name,c.contype as kind,c.convalidated as validated,
      array(select a.attname::text from unnest(c.conkey) with ordinality k(num,ord)
        join pg_attribute a on a.attrelid=c.conrelid and a.attnum=k.num order by k.ord) as columns,
      rt.relname as ref_table,rn.nspname as ref_schema,
      array(select a.attname::text from unnest(c.confkey) with ordinality k(num,ord)
        join pg_attribute a on a.attrelid=c.confrelid and a.attnum=k.num order by k.ord) as ref_columns,
      c.confdeltype as on_delete,c.confupdtype as on_update,pg_get_expr(c.conbin,c.conrelid) as expression
    from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace
    left join pg_class rt on rt.oid=c.confrelid left join pg_namespace rn on rn.oid=rt.relnamespace
    where n.nspname='public'`)
  ).rows;
  const indexes = (
    await client.query(`
    select t.relname as table_name,i.indisunique as unique,i.indisvalid as valid,i.indisready as ready,
      am.amname as method,pg_get_expr(i.indpred,i.indrelid) as predicate,
      array(select pg_get_indexdef(i.indexrelid,k,true) from generate_series(1,i.indnkeyatts) k) as columns
    from pg_index i join pg_class t on t.oid=i.indrelid join pg_namespace n on n.oid=t.relnamespace
    join pg_class ix on ix.oid=i.indexrelid join pg_am am on am.oid=ix.relam where n.nspname='public'`)
  ).rows;
  const actions = {
    'no action': 'a',
    cascade: 'c',
    restrict: 'r',
    'set null': 'n',
    'set default': 'd',
  };
  for (const table of Object.values(snapshot.tables)) {
    const checks = constraints.filter((c) => c.table_name === table.name && c.validated);
    for (const column of Object.values(table.columns)) {
      const actual = columns.find((c) => c.table_name === table.name && c.name === column.name);
      if (!actual || actual.type !== column.type || actual.not_null !== column.notNull)
        fail(`${table.name}.${column.name}`);
      if (
        column.default !== undefined &&
        expression(actual.default_value).replace(/::text$/, '') !==
          expression(column.default).replace(/::text$/, '')
      )
        fail(`${table.name}.${column.name} default`);
      if (
        column.primaryKey &&
        !checks.some((c) => c.kind === 'p' && same(c.columns, [column.name]))
      )
        fail(`${table.name} primary key`);
    }
    for (const unique of Object.values(table.uniqueConstraints)) {
      if (!checks.some((c) => c.kind === 'u' && same(c.columns, unique.columns)))
        fail(`${table.name} unique ${unique.name}`);
    }
    for (const foreign of Object.values(table.foreignKeys)) {
      if (
        !checks.some(
          (c) =>
            c.kind === 'f' &&
            same(c.columns, foreign.columnsFrom) &&
            c.ref_schema === 'public' &&
            c.ref_table === foreign.tableTo &&
            same(c.ref_columns, foreign.columnsTo) &&
            c.on_delete === actions[foreign.onDelete] &&
            c.on_update === actions[foreign.onUpdate],
        )
      )
        fail(`${table.name} foreign key ${foreign.name}`);
    }
    for (const check of Object.values(table.checkConstraints)) {
      if (
        !checks.some((c) => c.kind === 'c' && expression(c.expression) === expression(check.value))
      )
        fail(`${table.name} check ${check.name}`);
    }
    for (const index of Object.values(table.indexes)) {
      if (
        !indexes.some(
          (i) =>
            i.table_name === table.name &&
            i.valid &&
            i.ready &&
            i.unique === index.isUnique &&
            i.method === index.method &&
            same(
              i.columns,
              index.columns.map((c) => c.expression),
            ) &&
            expression(i.predicate) === expression(index.where),
        )
      )
        fail(`${table.name} index ${index.name}`);
    }
  }
}
module.exports = { validateLegacySchema };

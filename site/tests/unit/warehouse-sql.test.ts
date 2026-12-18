import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Warehouse T-SQL is tested code (Plan 10 Task 2).
 * FreshMart reference scripts:  evaluation/reference/freshmart/m09-warehouse/**.sql
 * FreshMart stage snapshots:    evaluation/reference/freshmart/stages/<lessonId>/m09-warehouse/**.sql
 * SwiftShip answers (Task 3):   evaluation/reference/swiftship/m09-warehouse/**.sql (checked when present)
 * The rules mirror what the Fabric warehouse cannot do (plan rulings W3, W5, W9).
 */

const SITE = join(__dirname, '..', '..');
const ROOT = join(SITE, '..');
const REF = join(ROOT, 'evaluation', 'reference');
const FIX = join(SITE, 'tests', 'fixtures', 'warehouse-sql');

type Company = 'freshmart' | 'swiftship';

/** Plan 9 ruling T5: the lakehouse tables a warehouse script may read (silver and gold only). */
const LAKEHOUSE_TABLES: Record<Company, Record<'silver' | 'gold', string[]>> = {
  freshmart: {
    silver: ['supplier_prices', 'orders', 'order_lines', 'products', 'stores', 'customers', 'promotions', 'sales_lines', 'promotion_days'],
    gold: ['daily_store_sales', 'product_promo_sales'],
  },
  swiftship: {
    silver: ['rate_cards', 'shipments', 'parcels', 'routes', 'depots', 'customers', 'fuel_surcharges', 'parcel_shipments', 'surcharge_days'],
    gold: ['daily_route_shipments', 'parcel_surcharges'],
  },
};

/** Plan 10 rulings W4 and W5: the fixed course names in the warehouse. */
const WAREHOUSE_NAMES: Record<Company, string[]> = {
  freshmart: [
    'dim.calendar', 'dim.store', 'dim.product', 'dim.customer', 'dim.product_range', 'dim.product_range_bridge',
    'fact.sales',
    'stg.category_paths', 'stg.product_ranges', 'stg.product_range_members',
    'etl.usp_load_dim_store', 'etl.usp_load_dim_product', 'etl.usp_load_dim_customer', 'etl.usp_load_fact_sales', 'etl.usp_load_product_ranges',
    'rpt.v_sales', 'rpt.fn_store_day_sales',
    'sec.region_managers', 'sec.fn_region_filter', 'sec.region_policy', // Plan 14 SG5
  ],
  swiftship: [
    'dim.calendar', 'dim.depot', 'dim.route', 'dim.customer', 'dim.route_group', 'dim.route_group_bridge',
    'fact.parcels',
    'stg.area_paths', 'stg.route_groups', 'stg.route_group_members',
    'etl.usp_load_dim_depot', 'etl.usp_load_dim_route', 'etl.usp_load_dim_customer', 'etl.usp_load_fact_parcels', 'etl.usp_load_route_groups',
    'rpt.v_parcels', 'rpt.fn_route_day_shipments',
    'sec.area_managers', 'sec.fn_area_filter', 'sec.area_policy', // Plan 14 SG5
  ],
};

/**
 * Plan 14 SG6: the column the managers group may not read (hidden in L07). No `rpt.` object may name it, or it
 * would leave through a side door. SwiftShip's rpt.v_parcels no longer selects first_name (Plan 14 Task 3, P5).
 */
const HIDDEN_COLUMN: Partial<Record<Company, string>> = { freshmart: 'unit_cost', swiftship: 'first_name' };

/** Plan 14 SG6: the only grantee in a Fabric warehouse script. */
const GRANTEE = '{{MANAGERS_GROUP}}';

const BANNED_TYPES = [
  'nvarchar', 'nchar', 'datetime', 'smalldatetime', 'datetimeoffset', 'money', 'smallmoney', 'tinyint',
  'text', 'ntext', 'image', 'xml', 'geography', 'geometry',
];

// The check.py rule: strings, line comments and block comments are blanked out (an unclosed /* runs to the end).
const SQL_TOKEN_RE = /'(?:[^']|'')*'?|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g;
const stripSql = (sql: string) => sql.replace(SQL_TOKEN_RE, ' ');
/** Comments out, strings kept (for the '*' region row). */
const keepStrings = (sql: string) => sql.replace(/('(?:[^']|'')*')|--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, (_m, str) => str ?? ' ');

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

/** Names of the CTEs whose body mentions their own name (a recursive CTE). */
function recursiveCtes(code: string): string[] {
  const out: string[] = [];
  const head = /(?:\bWITH|,)\s*(\w+)\s*(?:\([^)]*\))?\s+AS\s*\(/gi;
  for (const m of code.matchAll(head)) {
    let depth = 1;
    let i = m.index! + m[0].length;
    const start = i;
    for (; i < code.length && depth > 0; i++) {
      if (code[i] === '(') depth++;
      else if (code[i] === ')') depth--;
    }
    const body = code.slice(start, i - 1);
    if (new RegExp(`\\b${m[1]}\\b`, 'i').test(body)) out.push(m[1]);
  }
  return out;
}

/** One problem string per rule broken. An empty array means the script follows every rule. */
function warehouseProblems(sql: string, company: Company): string[] {
  const code = stripSql(sql);
  const problems: string[] = [];

  for (const t of BANNED_TYPES) {
    if (new RegExp(`\\b${t}\\b`, 'i').test(code)) problems.push(`type ${t} is not supported in a Fabric warehouse table`);
  }

  for (const m of code.matchAll(/\bIDENTITY\b/gi)) {
    const before = code.slice(0, m.index);
    const after = code.slice(m.index! + m[0].length);
    if (!/\bbigint\s+$/i.test(before)) problems.push('IDENTITY is only allowed on a bigint column');
    if (/^\s*\(/.test(after)) problems.push('IDENTITY takes no (seed, increment) in a Fabric warehouse');
  }

  for (const name of recursiveCtes(code)) problems.push(`CTE ${name} refers to itself (recursive queries are not supported)`);

  const banned: [RegExp, string][] = [
    [/\bCREATE\s+TRIGGER\b/i, 'CREATE TRIGGER is not supported'],
    [/\bSET\s+TRANSACTION\s+ISOLATION\s+LEVEL\b/i, 'SET TRANSACTION ISOLATION LEVEL is not supported'],
    [/\bCREATE\s+SYNONYM\b/i, 'CREATE SYNONYM is not supported'],
    [/\bCREATE\s+MATERIALIZED\s+VIEW\b/i, 'CREATE MATERIALIZED VIEW is not supported'],
  ];
  for (const [re, msg] of banned) if (re.test(code)) problems.push(msg);

  const lakehouse = /\b(INSERT\s+INTO|MERGE(?:\s+INTO)?|UPDATE|DELETE\s+FROM|TRUNCATE\s+TABLE)\s+(?:\{\{LAKEHOUSE\}\}|lh_\w+)\./gi;
  for (const m of code.matchAll(lakehouse)) problems.push(`writes to the lakehouse (${m[1].replace(/\s+/g, ' ')}): the warehouse only reads it`);

  for (const m of code.matchAll(/\bTRUNCATE\s+TABLE\s+([\w.]+)/gi)) {
    const target = m[1].toLowerCase();
    if (!/^fact\.\w+$/.test(target) && !/^dim\.\w+_bridge$/.test(target)) problems.push(`TRUNCATE TABLE ${m[1]}: only fact tables and bridge tables may be truncated`);
  }

  for (const m of code.matchAll(/\bINSERT\s+INTO\s+(dim\.\w+)/gi)) {
    const table = m[1];
    const at = m.index!;
    const stmtStart = code.lastIndexOf(';', at) + 1;
    const semi = code.indexOf(';', at);
    const stmt = code.slice(stmtStart, semi === -1 ? code.length : semi);
    const before = code.slice(0, at);
    const guarded = /\bNOT\s+EXISTS\b/i.test(stmt);
    const unknownMember = new RegExp(`\\bSET\\s+IDENTITY_INSERT\\s+${table}\\s+ON\\b`, 'i').test(before);
    const sinceProc = before.slice(Math.max(0, before.search(/\bCREATE\s+PROCEDURE\b(?![\s\S]*\bCREATE\s+PROCEDURE\b)/i)));
    const bridge = /_bridge$/i.test(table) && new RegExp(`\\bTRUNCATE\\s+TABLE\\s+${table}\\b`, 'i').test(sinceProc);
    if (!guarded && !unknownMember && !bridge) problems.push(`INSERT INTO ${table} has no NOT EXISTS guard (a rerun would double the rows)`);
  }

  // Plan 14 SG6: grants and denies go only to the managers group; a policy is dropped only under IF EXISTS.
  for (const m of code.matchAll(/\b(GRANT|DENY|REVOKE)\b([^;]*)/gi)) {
    const to = /[\s\S]*\b(?:TO|FROM)\s+([\w[\]{}, .@-]+?)\s*$/i.exec(m[2]);
    if (!to) {
      problems.push(`${m[1].toUpperCase()} has no TO or FROM`);
      continue;
    }
    for (const who of to[1].split(',').map((w) => w.trim().replace(/^\[|\]$/g, ''))) {
      if (who !== GRANTEE) problems.push(`${m[1].toUpperCase()} to ${who} is not allowed: only [${GRANTEE}]`);
    }
  }
  for (const m of code.matchAll(/\bDROP\s+SECURITY\s+POLICY\b/gi)) {
    const stmtStart = code.lastIndexOf(';', m.index) + 1;
    if (!/\bIF\s+EXISTS\b/i.test(code.slice(stmtStart, m.index))) problems.push('DROP SECURITY POLICY must sit inside IF EXISTS');
  }
  // Plan 16 MO10: statistics made by hand are made only when they are missing, so a rerun changes nothing.
  for (const m of code.matchAll(/\bCREATE\s+STATISTICS\b/gi)) {
    const stmtStart = code.lastIndexOf(';', m.index) + 1;
    if (!/\bIF\s+NOT\s+EXISTS\s*\(\s*SELECT\b[\s\S]*\bFROM\s+sys\.stats\b/i.test(code.slice(stmtStart, m.index))) problems.push('CREATE STATISTICS must be guarded by IF NOT EXISTS on sys.stats');
  }
  // The predicate file: a schema-bound function that reads USER_NAME() and a '*' row for the pipeline's user.
  if (/\bCREATE\s+(?:OR\s+ALTER\s+)?FUNCTION\s+sec\./i.test(code)) {
    if (!/\bWITH\s+SCHEMABINDING\b/i.test(code)) problems.push('a predicate function must be WITH SCHEMABINDING');
    if (!/\bUSER_NAME\s*\(\s*\)/i.test(code)) problems.push('a predicate function must compare USER_NAME()');
    if (!/'\*'/.test(keepStrings(sql))) problems.push("the predicate file needs a '*' region row (the work user must see every row)");
  }
  const hidden = HIDDEN_COLUMN[company];
  if (hidden) {
    for (const stmt of code.split(/;|^\s*GO\s*$/im)) {
      const object = /\bCREATE\s+(?:OR\s+ALTER\s+)?(?:VIEW|FUNCTION|PROCEDURE|PROC)\s+(rpt\.\w+)/i.exec(stmt);
      if (object && new RegExp(`\\b${hidden}\\b`, 'i').test(stmt)) problems.push(`${object[1]} names ${hidden}, a column the managers may not read`);
    }
  }

  const known = new Set(WAREHOUSE_NAMES[company]);
  for (const m of code.matchAll(/(?<![\w.])(dim|fact|etl|rpt|stg|sec)\.(\w+)/gi)) {
    const full = `${m[1]}.${m[2]}`.toLowerCase();
    if (!known.has(full)) problems.push(`unknown warehouse name ${full}`);
  }
  for (const m of code.matchAll(/(?:\{\{LAKEHOUSE\}\}|\blh_\w+)\.(\w+)\.(\w+)/gi)) {
    const schema = m[1].toLowerCase() as 'silver' | 'gold';
    const table = m[2].toLowerCase();
    const list = LAKEHOUSE_TABLES[company][schema];
    if (!list || !list.includes(table)) problems.push(`unknown lakehouse table ${m[1]}.${m[2]}`);
  }

  return problems;
}

const fixture = (name: string) => readFileSync(join(FIX, name), 'utf8');

describe('warehouse T-SQL lint (fixtures)', () => {
  it('passes a good script: comments, strings, datetime2, CTEs and guarded writes are fine', () => {
    expect(warehouseProblems(fixture('good.sql'), 'freshmart')).toEqual([]);
  });

  const bad: [string, RegExp][] = [
    ['bad-nvarchar.sql', /type nvarchar/],
    ['bad-datetime.sql', /type datetime /],
    ['bad-identity-seed.sql', /no \(seed, increment\)/],
    ['bad-identity-int.sql', /only allowed on a bigint/],
    ['bad-recursive-cte.sql', /CTE t refers to itself/],
    ['bad-write-lakehouse.sql', /writes to the lakehouse \(UPDATE\)/],
    ['bad-truncate-dim.sql', /TRUNCATE TABLE dim\.store/],
    ['bad-unknown-table.sql', /unknown warehouse name dim\.stores/],
    ['bad-unguarded-insert.sql', /INSERT INTO dim\.store has no NOT EXISTS/],
    ['bad-trigger.sql', /CREATE TRIGGER/],
    ['bad-unknown-lakehouse-table.sql', /unknown lakehouse table silver\.store_list/],
  ];
  for (const [file, expected] of bad) {
    it(`rejects ${file}`, () => {
      const p = warehouseProblems(fixture(file), 'freshmart');
      expect(p.length, p.join('; ')).toBeGreaterThan(0);
      expect(p.some((x) => expected.test(x)), p.join('; ')).toBe(true);
    });
  }

  it('allows the unknown-member insert and a bridge fill right after its TRUNCATE', () => {
    const sql = [
      'SET IDENTITY_INSERT dim.store ON;',
      "INSERT INTO dim.store (store_key, store_id) SELECT -1, -1;",
      'SET IDENTITY_INSERT dim.store OFF;',
      'CREATE PROCEDURE etl.usp_load_product_ranges AS BEGIN',
      '  TRUNCATE TABLE dim.product_range_bridge;',
      '  INSERT INTO dim.product_range_bridge (range_key, product_key) SELECT 1, 2;',
      'END;',
    ].join('\n');
    expect(warehouseProblems(sql, 'freshmart')).toEqual([]);
  });
  it('rejects a bridge insert with no TRUNCATE in the same procedure', () => {
    const sql = 'CREATE PROCEDURE etl.usp_load_product_ranges AS BEGIN\n  INSERT INTO dim.product_range_bridge (range_key, product_key) SELECT 1, 2;\nEND;';
    expect(warehouseProblems(sql, 'freshmart').some((x) => x.includes('NOT EXISTS'))).toBe(true);
  });
  it('knows the SwiftShip names and rejects FreshMart names there', () => {
    expect(warehouseProblems('SELECT * FROM fact.parcels JOIN dim.depot ON 1 = 1;', 'swiftship')).toEqual([]);
    expect(warehouseProblems('SELECT * FROM fact.sales;', 'swiftship')).toHaveLength(1);
  });
});

describe('warehouse statistics lint (Plan 16, inline fixtures)', () => {
  const GUARD = "IF NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'st_a' AND object_id = OBJECT_ID('fact.sales'))\n    ";
  const check = (sql: string) => warehouseProblems(sql, 'freshmart');
  it('passes a guarded CREATE STATISTICS and an UPDATE STATISTICS', () => {
    expect(check(GUARD + 'CREATE STATISTICS st_a ON fact.sales (date_key) WITH FULLSCAN;\nUPDATE STATISTICS fact.sales;')).toEqual([]);
  });
  it('fails an unguarded CREATE STATISTICS, one guarded by something else, and an unknown table', () => {
    expect(check('CREATE STATISTICS st_a ON fact.sales (date_key);').join()).toContain('CREATE STATISTICS must be guarded');
    expect(check('IF NOT EXISTS (SELECT 1 FROM sys.objects WHERE name = \'x\')\n    CREATE STATISTICS st_a ON fact.sales (date_key);').join()).toContain('CREATE STATISTICS must be guarded');
    expect(check('UPDATE STATISTICS fact.sale;').join()).toContain('unknown warehouse name fact.sale');
  });
});

describe('warehouse security lint (Plan 14, inline fixtures)', () => {
  const PREDICATE = [
    "CREATE OR ALTER FUNCTION sec.fn_region_filter (@store_key bigint) RETURNS TABLE WITH SCHEMABINDING AS RETURN",
    "(SELECT 1 AS passes FROM dim.store AS s WHERE s.store_key = @store_key AND EXISTS",
    "(SELECT 1 FROM sec.region_managers AS m WHERE m.user_upn = USER_NAME() AND (m.region = '*' OR m.region = s.region)));",
  ].join('\n');
  const bad = (sql: string) => warehouseProblems(sql, 'freshmart');

  it('passes a grant to the managers group, a guarded drop, a policy and a mask', () => {
    const sql = [
      'GRANT SELECT ON SCHEMA::fact TO [{{MANAGERS_GROUP}}];',
      'DENY EXECUTE ON SCHEMA::etl TO [{{MANAGERS_GROUP}}];',
      'GRANT SELECT ON dim.product (product_key, product_name) TO [{{MANAGERS_GROUP}}];',
      "IF EXISTS (SELECT 1 FROM sys.security_policies WHERE name = 'region_policy') DROP SECURITY POLICY sec.region_policy;",
      PREDICATE,
      'CREATE SECURITY POLICY sec.region_policy ADD FILTER PREDICATE sec.fn_region_filter(store_key) ON fact.sales WITH (STATE = ON);',
      "ALTER TABLE dim.customer ALTER COLUMN first_name ADD MASKED WITH (FUNCTION = 'partial(1,\"xxxx\",0)');",
    ].join('\n');
    expect(bad(sql)).toEqual([]);
  });
  it.each([
    ['a grant to PUBLIC', 'GRANT SELECT ON dim.store TO PUBLIC;', 'GRANT to PUBLIC is not allowed'],
    ['a grant to one person', 'GRANT SELECT ON dim.store TO [manager.ab@example.com];', 'GRANT to manager.ab@example.com is not allowed'],
    ['a deny to a role', 'DENY SELECT ON SCHEMA::stg TO store_reader;', 'DENY to store_reader is not allowed'],
    ['a second grantee', 'GRANT SELECT ON dim.store TO [{{MANAGERS_GROUP}}], public;', 'GRANT to public is not allowed'],
    ['an unguarded policy drop', 'DROP SECURITY POLICY sec.region_policy;', 'DROP SECURITY POLICY must sit inside IF EXISTS'],
    ['a predicate with no USER_NAME()', PREDICATE.replace('USER_NAME()', "'someone'"), 'a predicate function must compare USER_NAME()'],
    ['a predicate with no star row', PREDICATE.replace("m.region = '*' OR ", ''), "the predicate file needs a '*' region row"],
    ['a predicate with no SCHEMABINDING', PREDICATE.replace('WITH SCHEMABINDING ', ''), 'a predicate function must be WITH SCHEMABINDING'],
    ['an unknown sec name', 'SELECT * FROM sec.store_managers;', 'unknown warehouse name sec.store_managers'],
    ['a view that names unit_cost', 'CREATE VIEW rpt.v_costs AS SELECT unit_cost FROM dim.product;', 'rpt.v_costs names unit_cost'],
    ['a function that names unit_cost', 'CREATE FUNCTION rpt.fn_cost () RETURNS TABLE AS RETURN (SELECT unit_cost FROM dim.product);', 'rpt.fn_cost names unit_cost'],
  ])('fails %s', (_name, sql, message) => {
    expect(bad(sql).some((x) => x.includes(message)), bad(sql).join('; ')).toBe(true);
  });
  it('SwiftShip: a view that names first_name fails', () => {
    expect(
      warehouseProblems('CREATE VIEW rpt.v_names AS SELECT first_name FROM dim.customer;', 'swiftship').some((x) => x.includes('rpt.v_names names first_name')),
    ).toBe(true);
  });
  it('allows unit_cost in a dim script and in a grant list', () => {
    expect(bad('ALTER TABLE dim.product ADD unit_cost decimal(10, 2) NULL;')).toEqual([]);
  });
  it('knows the SwiftShip security names', () => {
    expect(warehouseProblems('SELECT * FROM sec.area_managers;', 'swiftship')).toEqual([]);
    expect(warehouseProblems('SELECT * FROM sec.region_managers;', 'swiftship')).toHaveLength(1);
  });
});

describe('FreshMart and SwiftShip warehouse scripts follow the Fabric rules', () => {
  const fmFiles = [
    ...walk(join(REF, 'freshmart', 'm09-warehouse')),
    ...walk(join(REF, 'freshmart', 'stages'))
      .filter((f) => /^[^/\\]+[/\\]m09-warehouse[/\\]/.test(relative(join(REF, 'freshmart', 'stages'), f))),
    ...walk(join(REF, 'freshmart', 'm15-monitoring', 'warehouse')), // Plan 16: read-only monitoring and tuning queries
  ].filter((f) => f.endsWith('.sql'));
  const ssFiles = [
    ...walk(join(REF, 'swiftship', 'm09-warehouse')),
    ...walk(join(REF, 'swiftship', 'm15-monitoring', 'warehouse')), // Plan 16: the SwiftShip answers to the same queries
  ].filter((f) => f.endsWith('.sql'));

  it('the FreshMart m09-warehouse reference folder has its scripts', () => {
    expect(fmFiles.length).toBeGreaterThanOrEqual(20);
  });
  for (const [company, files] of [['freshmart', fmFiles], ['swiftship', ssFiles]] as const) {
    for (const f of files) {
      it(`${company}: ${relative(REF, f).replace(/\\/g, '/')}`, () => {
        expect(warehouseProblems(readFileSync(f, 'utf8'), company)).toEqual([]);
      });
    }
  }
});

describe('FreshMart security scripts use the values of m13-expected.json', () => {
  const expected = JSON.parse(readFileSync(join(SITE, 'public', 'datasets', 'm13-expected.json'), 'utf8')).freshmart;
  const read = (f: string) => readFileSync(join(REF, 'freshmart', 'm09-warehouse', f), 'utf8');

  it('the region row, the mask and the visible product columns', () => {
    const rows = read('16-row-security.sql');
    expect(rows).toContain(`'${expected.test_region}'`);
    expect(rows).toContain("'*'");
    const mask = /partial\((\d+),"([^"]*)",(\d+)\)/.exec(read('15-columns-and-masks.sql'))!;
    const name: string = expected.mask_example.first_name;
    expect(name.slice(0, Number(mask[1])) + mask[2]).toBe(expected.mask_example.masked);
    const grant = /GRANT SELECT ON dim\.product \(([^)]*)\)/.exec(read('15-columns-and-masks.sql'))![1].split(',');
    expect(grant).toHaveLength(expected.warehouse.product_columns_visible);
    expect(grant.map((c) => c.trim())).not.toContain('unit_cost');
  });
});

describe('SwiftShip security scripts use the values of m13-expected.json', () => {
  const expected = JSON.parse(readFileSync(join(SITE, 'public', 'datasets', 'm13-expected.json'), 'utf8')).swiftship;
  const read = (f: string) => readFileSync(join(REF, 'swiftship', 'm09-warehouse', f), 'utf8');

  it('the area row, the mask and the visible customer columns', () => {
    const rows = read('16-row-security.sql');
    expect(rows).toContain(`'${expected.test_area}'`);
    expect(rows).toContain("'*'");
    const mask = read('15-columns-and-masks.sql');
    expect(mask).toContain("FUNCTION = 'default()'");
    expect(mask).toContain('ALTER COLUMN city ADD MASKED');
    expect(expected.mask_example.masked).toBe('xxxx'); // default() on text shows xxxx
    const grant = /GRANT SELECT ON dim\.customer \(([^)]*)\)/.exec(mask)![1].split(',');
    expect(grant).toHaveLength(expected.warehouse.customer_columns_visible);
    expect(grant.map((c) => c.trim())).not.toContain('first_name');
  });
  it('the report view no longer names first_name, and the policy covers the depot and the fact', () => {
    expect(read('09-report-objects.sql')).not.toMatch(/first_name/);
    const rows = read('16-row-security.sql');
    expect(rows).toContain('ON dim.depot');
    expect(rows).toContain('ON fact.parcels');
  });
});

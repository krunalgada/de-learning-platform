import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

/**
 * Notebook cells are tested code (Plan 9 Task 2).
 * FreshMart reference cells: evaluation/reference/freshmart/m08-transform/<notebook>/<nn>-<name>.py|.sql
 * (and stage snapshots under evaluation/reference/freshmart/stages/<lessonId>/m08-transform/).
 * M11 streaming cells live under evaluation/reference/freshmart/m11-real-time/<notebook>/ (Plan 12).
 * SwiftShip answers (Task 3): evaluation/reference/swiftship/m08-transform/**.ipynb, checked when present.
 */

const SITE = join(__dirname, '..', '..');
const ROOT = join(SITE, '..');
const REF = join(ROOT, 'evaluation', 'reference');
const FM_NB = join(REF, 'freshmart', 'm08-transform');
const FM_STAGES = join(REF, 'freshmart', 'stages');
const SS_NB = join(REF, 'swiftship', 'm08-transform');
const FM_M11 = join(REF, 'freshmart', 'm11-real-time');
const FM_M15 = join(REF, 'freshmart', 'm15-monitoring');
const FIX = join(SITE, 'tests', 'fixtures', 'notebook-cells');

type Company = 'freshmart' | 'swiftship';

/** Plan 9 ruling T5: the only lakehouse tables a cell may name. */
const TABLES: Record<Company, Record<'bronze' | 'silver' | 'gold', string[]>> = {
  freshmart: {
    bronze: ['orders', 'order_lines', 'products', 'stores', 'customers', 'supplier_price_lists', 'promotions', 'till_events'],
    silver: ['supplier_prices', 'orders', 'order_lines', 'products', 'stores', 'customers', 'promotions', 'sales_lines', 'promotion_days', 'till_sales_live'],
    gold: ['daily_store_sales', 'product_promo_sales'],
  },
  swiftship: {
    bronze: ['shipments', 'parcels', 'routes', 'depots', 'customers', 'rate_cards', 'fuel_surcharges', 'van_pings'],
    silver: ['rate_cards', 'shipments', 'parcels', 'routes', 'depots', 'customers', 'fuel_surcharges', 'parcel_shipments', 'surcharge_days', 'van_status_live'],
    gold: ['daily_route_shipments', 'parcel_surcharges'],
  },
};

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

const isSqlCell = (text: string) => text.replace(/^﻿/, '').startsWith('%%sql');

/**
 * Problems in one cell's text (no parsing). `kind` is 'py' or 'sql' for a reference file,
 * 'nb' for an .ipynb code cell (either language; the file-type rules do not apply).
 */
function cellProblems(text: string, company: Company, kind: 'py' | 'sql' | 'nb'): string[] {
  const problems: string[] = [];
  if (kind === 'sql' && !isSqlCell(text)) problems.push('a .sql cell must start with %%sql');
  if (kind === 'py' && /^\s*%/m.test(text)) problems.push('a .py cell must not use % magics');

  for (const m of text.matchAll(/\b(bronze|silver|gold)\.([A-Za-z_]\w*)/g)) {
    const layer = m[1] as 'bronze' | 'silver' | 'gold';
    if (!TABLES[company][layer].includes(m[2])) problems.push(`unknown table ${m[1]}.${m[2]}`);
  }

  const bronzeWrites = [/saveAsTable\(\s*["']bronze\./, /\bINTO\s+bronze\./i, /\bTABLE\s+bronze\./i, /\bMERGE\s+INTO\s+bronze\./i];
  if (bronzeWrites.some((r) => r.test(text))) problems.push('writes to bronze');

  const appends = [/\.mode\(\s*["']append["']\s*\)/i, /\bmode\s*=\s*["']append["']/i, /\bINSERT\s+INTO\b/i];
  if (appends.some((r) => r.test(text))) problems.push('appends (use overwrite or MERGE)');

  for (const m of text.matchAll(/saveAsTable\(([^)]*)\)/g)) {
    if (!/^\s*["'](silver|gold)\.\w+["']/.test(m[1])) problems.push(`saveAsTable(${m[1].trim()}) must name silver. or gold.`);
  }

  if (/\bwriteStream\b/.test(text)) {
    const stops = /availableNow\s*=\s*True/.test(text) && /checkpointLocation/.test(text) && /toTable\(\s*["']silver\./.test(text);
    if (!stops) problems.push('a stream must stop by itself and remember where it was (RT8)');
  }
  return problems;
}

let pythonExe: string | undefined;
function python(): string {
  if (pythonExe) return pythonExe;
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['--version'], { encoding: 'utf8' });
    if (r.status === 0) return (pythonExe = exe);
  }
  throw new Error('python not found');
}

/**
 * Parse error by file ('' = parses). The brief's per-file check
 * `python -I -c "import ast,sys; ast.parse(open(sys.argv[1],encoding='utf-8').read())"`, run as one loop over
 * every file, because one python start per cell is too slow on Windows.
 */
const PARSE = [
  'import ast, sys',
  'for f in sys.argv[1:]:',
  '    try:',
  "        ast.parse(open(f, encoding='utf-8').read())",
  '    except SyntaxError as e:',
  "        print(f + '\\t' + str(e))",
].join('\n');
function pythonParseErrors(files: string[]): Map<string, string> {
  const out = new Map<string, string>(files.map((f) => [f, '']));
  if (files.length === 0) return out;
  const r = spawnSync(python(), ['-I', '-c', PARSE, ...files], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`python failed: ${r.stderr}`);
  for (const line of r.stdout.split(/\r?\n/).filter(Boolean)) {
    const [f, err] = line.split('\t');
    out.set(f, err);
  }
  return out;
}

/** The code cells of an .ipynb as text. */
function notebookCodeCells(file: string): string[] {
  const nb = JSON.parse(readFileSync(file, 'utf8')) as { cells: { cell_type: string; source: string | string[] }[] };
  return nb.cells.filter((c) => c.cell_type === 'code').map((c) => (Array.isArray(c.source) ? c.source.join('') : c.source));
}

const companyOf = (file: string): Company => (/[\\/]swiftship[\\/]/.test(file) ? 'swiftship' : 'freshmart');

/** Every problem in a reference cell file (.py / .sql) or notebook (.ipynb), as "<file>: <problem>". */
function fileProblems(file: string, base: string, parsed?: Map<string, string>): string[] {
  const name = relative(base, file).replace(/\\/g, '/');
  const company = companyOf(file);
  if (file.endsWith('.ipynb')) {
    // Python cells (first line not a %% magic) go to temp .py files, parsed in one batch
    const tmp = mkdtempSync(join(tmpdir(), 'nbcell-'));
    try {
      const cells = notebookCodeCells(file);
      const pyFiles = new Map<number, string>();
      cells.forEach((src, i) => {
        if (/^\s*%%/.test(src.split(/\r?\n/)[0])) return;
        const cellFile = join(tmp, `cell-${i + 1}.py`);
        writeFileSync(cellFile, src, 'utf8');
        pyFiles.set(i, cellFile);
      });
      const errors = pythonParseErrors([...pyFiles.values()]);
      return cells.flatMap((src, i) => {
        const out = cellProblems(src, company, 'nb').map((p) => `${name} cell ${i + 1}: ${p}`);
        const err = pyFiles.has(i) ? errors.get(pyFiles.get(i)!) : '';
        if (err) out.push(`${name} cell ${i + 1}: python does not parse: ${err}`);
        return out;
      });
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  const kind = file.endsWith('.sql') ? 'sql' : 'py';
  const out = cellProblems(readFileSync(file, 'utf8'), company, kind).map((p) => `${name}: ${p}`);
  if (kind === 'py') {
    const err = (parsed ?? pythonParseErrors([file])).get(file);
    if (err) out.push(`${name}: python does not parse: ${err}`);
  }
  return out;
}

const cellFiles = (dir: string) => walk(dir).filter((f) => /\.(py|sql|ipynb)$/.test(f));

describe('notebook cell rules (fixtures)', () => {
  const fm = (name: string) => fileProblems(join(FIX, 'freshmart', name), FIX);

  it('passes good cells', () => {
    expect(fm('nb_good/01-clean.py')).toEqual([]);
    expect(fm('nb_good/02-check.sql')).toEqual([]);
  });
  it('rejects a bronze write (saveAsTable and MERGE INTO)', () => {
    expect(fm('nb_bad/bronze-write.py').join()).toContain('writes to bronze');
    expect(fm('nb_bad/bronze-write.sql').join()).toContain('writes to bronze');
  });
  it('rejects an append (mode append and INSERT INTO)', () => {
    expect(fm('nb_bad/append.py').join()).toContain('appends');
    expect(fm('nb_bad/insert-into.sql').join()).toContain('appends');
  });
  it('rejects an unknown table silver.order', () => {
    expect(fm('nb_bad/unknown-table.sql')).toEqual(['freshmart/nb_bad/unknown-table.sql: unknown table silver.order']);
  });
  it('rejects a bare saveAsTable("orders")', () => {
    expect(fm('nb_bad/bare-save.py').join()).toContain('must name silver. or gold.');
  });
  it('rejects a Python syntax error', () => {
    expect(fm('nb_bad/syntax-error.py').join()).toContain('python does not parse');
  });
  it('rejects a .sql cell without %%sql and a .py cell with a magic', () => {
    expect(fm('nb_bad/no-magic.sql').join()).toContain('must start with %%sql');
    expect(fm('nb_bad/magic.py').join()).toContain('must not use % magics');
  });
  it('rejects a stream with no availableNow, checkpoint or silver table', () => {
    expect(fm('nb_good/03-stream.py')).toEqual([]);
    for (const f of ['endless-stream.py', 'no-checkpoint.py']) {
      expect(fm(`nb_bad/${f}`).join(), f).toContain('a stream must stop by itself and remember where it was (RT8)');
    }
  });
  it('checks .ipynb code cells: skips %%sql cells for parsing, uses the SwiftShip table list', () => {
    expect(fileProblems(join(FIX, 'swiftship', 'nb_good.ipynb'), FIX)).toEqual([]);
    const bad = fileProblems(join(FIX, 'swiftship', 'nb_bad.ipynb'), FIX);
    expect(bad).toHaveLength(2);
    expect(bad[0]).toContain('cell 1: unknown table silver.orders');
    expect(bad[1]).toContain('cell 2: python does not parse');
  });
});

describe('FreshMart M08 reference notebooks', () => {
  const NOTEBOOKS = ['nb_explore_bronze', 'nb_silver_supplier_prices', 'nb_silver_orders', 'nb_silver_sales_lines', 'nb_gold_daily_sales', 'nb_gold_promotions'];
  const files = () => [...cellFiles(FM_NB), ...cellFiles(FM_STAGES).filter((f) => /[\\/]m08-transform[\\/]/.test(f))];

  it('has every notebook from ruling T4, with numbered cells', () => {
    for (const nb of NOTEBOOKS) {
      const cells = readdirSync(join(FM_NB, nb));
      expect(cells.length, nb).toBeGreaterThan(0);
      for (const c of cells) expect(c, `${nb}/${c}`).toMatch(/^\d\d-[a-z0-9-]+\.(py|sql)$/);
    }
    for (const f of walk(join(FM_STAGES)).filter((f) => /[\\/]m08-transform[\\/]/.test(f))) {
      expect(f.split(/[\\/]/).pop()).toMatch(/^\d\d-[a-z0-9-]+\.(py|sql)$/);
    }
  });
  it('nb_silver_orders/01-parameters.py holds exactly lookback_days = 7', () => {
    expect(readFileSync(join(FM_NB, 'nb_silver_orders', '01-parameters.py'), 'utf8').replace(/\r\n/g, '\n')).toBe('lookback_days = 7\n');
  });
  it('the L04 (as at 31 October) version of nb_silver_orders is a stage snapshot', () => {
    expect(cellFiles(join(FM_STAGES, 'M08-L05', 'm08-transform', 'nb_silver_orders')).length).toBeGreaterThan(0);
  });
  it('every cell follows the rules (parses, T5 tables, no bronze writes, no appends, schema on saveAsTable, %%sql)', () => {
    const all = files();
    expect(all.length).toBeGreaterThan(20);
    const parsed = pythonParseErrors(all.filter((f) => f.endsWith('.py')));
    expect(all.flatMap((f) => fileProblems(f, ROOT, parsed))).toEqual([]);
  }, 30000);
  it('every Python cell that writes a table ends with a count check', () => {
    const bad = files()
      .filter((f) => f.endsWith('.py'))
      .filter((f) => {
        const t = readFileSync(f, 'utf8');
        return /saveAsTable\(/.test(t) && !/COUNT\(\*\)|\.count\(\)/.test(t);
      });
    expect(bad).toEqual([]);
  });
});

describe('FreshMart M11 streaming notebook', () => {
  const files = () => [
    ...cellFiles(join(FM_M11, 'nb_till_stream')),
    ...cellFiles(FM_STAGES).filter((f) => /[\\/]m11-real-time[\\/]nb_/.test(f)),
  ];
  it('has the four cells of ruling RT8', () => {
    expect(readdirSync(join(FM_M11, 'nb_till_stream')).sort()).toEqual(['01-read-stream.py', '02-shape.py', '03-write-stream.py', '04-check.sql']);
  });
  it('every cell follows the rules', () => {
    const all = files();
    const parsed = pythonParseErrors(all.filter((f) => f.endsWith('.py')));
    expect(all.flatMap((f) => fileProblems(f, ROOT, parsed))).toEqual([]);
  }, 30000);
});

describe('FreshMart M15 nb_table_health (Plan 16 MO10)', () => {
  const dir = join(FM_M15, 'nb_table_health');
  it('has the four numbered cells, all %%sql', () => {
    expect(readdirSync(dir).sort()).toEqual(['01-describe.sql', '02-optimize.sql', '03-vacuum.sql', '04-describe-stream.sql']);
    for (const c of readdirSync(dir)) expect(c).toMatch(/^\d\d-[a-z0-9-]+\.sql$/);
  });
  it('every cell follows the M08 rules (T5 tables, %%sql, no bronze write, no append)', () => {
    expect(cellFiles(dir).flatMap((f) => fileProblems(f, ROOT))).toEqual([]);
  });
  it('the M08-L11 read cell and its stage snapshot both follow the rules, and the new one has one action fewer', () => {
    const now = join(FM_NB, 'nb_silver_sales_lines', '02-read.py');
    const old = join(FM_STAGES, 'M08-L11', 'm08-transform', 'nb_silver_sales_lines', '02-read.py');
    const parsed = pythonParseErrors([now, old]);
    expect([...fileProblems(now, ROOT, parsed), ...fileProblems(old, ROOT, parsed)]).toEqual([]);
    const actions = (f: string) => (readFileSync(f, 'utf8').match(/\.(count|collect|show|toPandas)\(|display\(/g) ?? []).length;
    expect(actions(now)).toBe(actions(old) - 1);
  });
});

describe('SwiftShip M15 answers (Plan 16 Task 3)', () => {
  const dir = join(REF, 'swiftship', 'm15-monitoring', 'nb_table_health');
  it('nb_table_health has the same four numbered cells, all %%sql, on SwiftShip tables', () => {
    expect(readdirSync(dir).sort()).toEqual(['01-describe.sql', '02-optimize.sql', '03-vacuum.sql', '04-describe-stream.sql']);
    expect(cellFiles(dir).flatMap((f) => fileProblems(f, ROOT))).toEqual([]);
  });
  it('the FreshMart table names are not allowed in a SwiftShip cell', () => {
    expect(cellProblems('%%sql\nDESCRIBE DETAIL gold.daily_store_sales;', 'swiftship', 'sql')).toEqual(['unknown table gold.daily_store_sales']);
  });
  it('the SwiftShip join notebook no longer reads the table early (L26): no action before the write cell', () => {
    const file = join(SS_NB, 'nb_silver_parcel_shipments.ipynb');
    expect(fileProblems(file, ROOT)).toEqual([]);
    const cells = notebookCodeCells(file);
    const actions = (src: string) => (src.match(/\.(count|collect|show|toPandas)\(|display\(/g) ?? []).length;
    expect(actions(cells[1])).toBe(0);
    expect(cells[1]).toContain('reading is lazy');
    expect(actions(cells[3])).toBe(1); // the count that checks the result
  });
});

describe('SwiftShip M11 answer notebook (Task 3)', () => {
  it('nb_van_stream has the four cells of ruling RT8', () => {
    const cells = notebookCodeCells(join(REF, 'swiftship', 'm11-real-time', 'nb_van_stream.ipynb'));
    expect(cells).toHaveLength(4);
    expect(cells[0]).toContain('spark.readStream.table("bronze.van_pings")');
    expect(cells[2]).toContain('.outputMode("append")');
    expect(cells[2]).toContain('"Files/checkpoints/van_status_live"');
    expect(cells[2]).toContain('.toTable("silver.van_status_live")');
    expect(cells[3]).toContain("run_id = 'M11-L10'");
  });
  it('every .ipynb code cell follows the rules', () => {
    const nbs = cellFiles(join(REF, 'swiftship', 'm11-real-time')).filter((f) => f.endsWith('.ipynb'));
    expect(nbs.flatMap((f) => fileProblems(f, ROOT))).toEqual([]);
  }, 30000);
});

describe('SwiftShip M08 answer notebooks (Task 3)', () => {
  it('every .ipynb code cell follows the rules', () => {
    const nbs = cellFiles(SS_NB).filter((f) => f.endsWith('.ipynb'));
    expect(nbs.length).toBeGreaterThanOrEqual(6);
    expect(nbs.flatMap((f) => fileProblems(f, ROOT))).toEqual([]);
  }, 30000);
});

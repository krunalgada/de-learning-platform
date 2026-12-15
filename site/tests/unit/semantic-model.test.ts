import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

/**
 * Semantic model code is tested code (Plan 11 Task 2).
 * FreshMart reference: evaluation/reference/freshmart/m10-semantic-model/
 * SwiftShip answers: evaluation/reference/swiftship/m10-semantic-model/ (same rules, SwiftShip names).
 * The TMDL folders are hand-written references, so these tests tie the .dax and .pq files to them.
 */

const ROOT = join(__dirname, '..', '..', '..');
const REF = join(ROOT, 'evaluation', 'reference');

interface Company {
  name: string;
  dir: string;
  model: string;
  large: string;
  theme: string;
  pbids: string;
  measureFiles: Record<string, string>; // file name -> measure name
  sourceTables: string[]; // the tables chosen when the model is created
  securityTables: string[]; // hidden warehouse tables added by M13 (no relationship)
  roles: Record<string, { table: string; file: string }[]>; // role -> its row filters and the .dax file each one equals
  olsRole?: { role: string; table: string; column: string }; // object-level security (M13-L11)
  whatIfTable: string;
  relationships: [string, string][]; // [many side, one side]
  bothWays: [string, string];
  starTables: string[]; // described (tables L23, measures L24)
  largeModes: Record<string, string>;
  aggTable: string;
  aggQuery: string; // the incremental Power Query file of the aggregation table
}

const COMPANIES: Company[] = [
  {
    name: 'freshmart',
    dir: join(REF, 'freshmart', 'm10-semantic-model'),
    model: 'sm_sales.SemanticModel',
    large: 'sm_sales_large.SemanticModel',
    theme: 'freshmart-theme.json',
    pbids: 'freshmart-warehouse.pbids',
    measureFiles: {
      '01-sales-amount.dax': 'Sales amount',
      '02-order-lines.dax': 'Order lines',
      '03-order-count.dax': 'Order count',
      '04-cost.dax': 'Cost',
      '05-margin.dax': 'Margin',
      '06-margin-pct.dax': 'Margin %',
      '07-sales-at-new-price.dax': 'Sales at new price',
    },
    sourceTables: ['Calendar', 'Store', 'Product', 'Customer', 'Sales', 'Product range', 'Product range bridge'],
    securityTables: ['Region manager'],
    roles: {
      'Store manager': [
        { table: 'Store', file: 'security/store-manager-store.dax' },
        { table: 'Region manager', file: 'security/store-manager-region-manager.dax' },
      ],
    },
    olsRole: { role: 'Store manager', table: 'Product', column: 'unit_cost' },
    whatIfTable: 'Price change',
    relationships: [
      ['Sales', 'Calendar'],
      ['Sales', 'Store'],
      ['Sales', 'Product'],
      ['Sales', 'Customer'],
      ['Product range bridge', 'Product'],
      ['Product range bridge', 'Product range'],
    ],
    bothWays: ['Product range bridge', 'Product'],
    starTables: ['Calendar', 'Store', 'Product', 'Customer', 'Sales'],
    largeModes: { Sales: 'directQuery', Calendar: 'dual', Store: 'dual', Product: 'dual', Customer: 'dual', 'Sales agg': 'import' },
    aggTable: 'Sales agg',
    aggQuery: 'sales-agg-incremental.pq',
  },
  {
    name: 'swiftship',
    dir: join(REF, 'swiftship', 'm10-semantic-model'),
    model: 'sm_parcels.SemanticModel',
    large: 'sm_parcels_large.SemanticModel',
    theme: 'swiftship-theme.json',
    pbids: 'swiftship-warehouse.pbids',
    measureFiles: {
      '01-parcel-count.dax': 'Parcel count',
      '02-shipment-count.dax': 'Shipment count',
      '03-total-weight-kg.dax': 'Total weight kg',
      '04-delivered-shipments.dax': 'Delivered shipments',
      '05-on-time-shipments.dax': 'On-time shipments',
      '06-on-time-rate.dax': 'On-time rate',
      '07-parcels-with-growth.dax': 'Parcels with growth',
    },
    sourceTables: ['Calendar', 'Depot', 'Route', 'Customer', 'Parcels', 'Route group', 'Route group bridge'],
    securityTables: ['Area manager'],
    roles: {
      'Depot manager': [
        { table: 'Depot', file: 'security/depot-manager-depot.dax' },
        { table: 'Area manager', file: 'security/depot-manager-area-manager.dax' },
      ],
    },
    olsRole: { role: 'Depot manager', table: 'Customer', column: 'first_name' },
    whatIfTable: 'Volume growth',
    relationships: [
      ['Parcels', 'Calendar'],
      ['Parcels', 'Depot'],
      ['Parcels', 'Route'],
      ['Parcels', 'Customer'],
      ['Route group bridge', 'Route'],
      ['Route group bridge', 'Route group'],
    ],
    bothWays: ['Route group bridge', 'Route'],
    starTables: ['Calendar', 'Depot', 'Route', 'Customer', 'Parcels'],
    largeModes: { Parcels: 'directQuery', Calendar: 'dual', Depot: 'dual', Route: 'dual', Customer: 'dual', 'Parcels agg': 'import' },
    aggTable: 'Parcels agg',
    aggQuery: 'parcels-agg-incremental.pq',
  },
];

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

const read = (p: string) => readFileSync(p, 'utf8').replace(/^﻿/, '').replace(/\r\n/g, '\n');

/** Blanks out double-quoted strings and comments (DAX and M both use // and C-style; DAX also --). */
const strip = (code: string) => code.replace(/"(?:[^"]|"")*"|\/\*[\s\S]*?\*\/|\/\/[^\n]*|--[^\n]*/g, (m) => (m.startsWith('"') ? '""' : ' '));

/** Comments only, strings kept: for comparing expressions. */
const noComments = (code: string) => code.replace(/("(?:[^"]|"")*")|\/\*[\s\S]*?\*\/|\/\/[^\n]*|--[^\n]*/g, (_m, s) => s ?? ' ');

const squash = (code: string) =>
  noComments(code)
    .replace(/\s+/g, ' ')
    .replace(/ ?([(),{}\[\]=]) ?/g, '$1')
    .trim();

const unquote = (n: string) => (n.startsWith("'") ? n.slice(1, -1).replace(/''/g, "'") : n);
const NAME = "('(?:[^']|'')*'|[^\\s=:'.]+)";

interface Measure {
  name: string;
  expression: string;
  formatString?: string;
  described: boolean;
}
interface Table {
  name: string;
  described: boolean;
  hidden?: boolean;
  columns: string[];
  measures: Measure[];
  partitions: { type: string; mode?: string; source: string }[];
  refreshPolicy: boolean;
  refreshSource: string;
}
interface Relationship {
  from: [string, string];
  to: [string, string];
  both: boolean;
}
interface Model {
  tables: Table[];
  relationships: Relationship[];
  expressions: Record<string, string>;
}

const tabs = (line: string) => line.match(/^\t*/)![0].length;

/** The lines after `start` that are indented at least `depth` tabs (blank lines included), de-indented. */
function block(lines: string[], start: number, depth: number): string {
  const out: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].trim() !== '' && tabs(lines[i]) < depth) break;
    out.push(lines[i].slice(depth));
  }
  return out.join('\n').trim();
}

/** A reader for the hand-written reference TMDL only (tab-indented, the layout Desktop writes). */
function readModel(folder: string): Model {
  const model: Model = { tables: [], relationships: [], expressions: {} };
  for (const file of walk(join(folder, 'definition')).filter((f) => f.endsWith('.tmdl'))) {
    const lines = read(file).split('\n');
    let table: Table | undefined;
    let rel: Relationship | undefined;
    let described = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const depth = tabs(line);
      const text = line.trim();
      if (text.startsWith('///')) {
        described = true;
        continue;
      }
      let m: RegExpMatchArray | null;
      if (depth === 0 && text !== '') {
        table = undefined;
        rel = undefined;
        if ((m = text.match(new RegExp(`^table ${NAME}$`)))) {
          table = { name: unquote(m[1]), described, columns: [], measures: [], partitions: [], refreshPolicy: false, refreshSource: '' };
          model.tables.push(table);
        } else if (text.startsWith('relationship ')) {
          rel = { from: ['', ''], to: ['', ''], both: false };
          model.relationships.push(rel);
        } else if ((m = text.match(new RegExp(`^expression ${NAME} =(.*)$`)))) {
          model.expressions[unquote(m[1])] = m[2].trim() !== '' ? m[2].trim() : block(lines, i, 2);
        }
      } else if (rel && (m = text.match(new RegExp(`^(fromColumn|toColumn): ${NAME}\\.${NAME}$`)))) {
        rel[m[1] === 'fromColumn' ? 'from' : 'to'] = [unquote(m[2]), unquote(m[3])];
      } else if (rel && text === 'crossFilteringBehavior: bothDirections') {
        rel.both = true;
      } else if (table && depth === 1) {
        if (text === 'isHidden') table.hidden = true;
        else if ((m = text.match(new RegExp(`^column ${NAME}$`)))) table.columns.push(unquote(m[1]));
        else if ((m = text.match(new RegExp(`^measure ${NAME} =(.*)$`)))) {
          const expression = m[2].trim() !== '' ? m[2].trim() : block(lines, i, 3);
          const props = block(lines, i, 2);
          table.measures.push({ name: unquote(m[1]), expression, formatString: props.match(/^formatString: (.+)$/m)?.[1], described });
        } else if ((m = text.match(new RegExp(`^partition ${NAME} = (\\w+)$`)))) {
          const body = block(lines, i, 2);
          const source = body.match(/^source =(.*)$/m);
          const at = lines.findIndex((l, j) => j > i && /^\t\tsource =/.test(l));
          table.partitions.push({
            type: m[2],
            mode: body.match(/^mode: (\w+)$/m)?.[1],
            source: source ? (source[1].trim() !== '' ? source[1].trim() : block(lines, at, 3)) : '',
          });
        } else if (text === 'refreshPolicy') {
          table.refreshPolicy = true;
          const at = lines.findIndex((l, j) => j > i && /^\t\tsourceExpression =/.test(l));
          if (at > -1) table.refreshSource = block(lines, at, 3);
        }
      }
      described = false;
    }
  }
  return model;
}

/** Problems with the column and measure references in a piece of DAX. `home` is the table a measure sits in. */
function referenceProblems(dax: string, model: Model, home?: string): string[] {
  const problems: string[] = [];
  const measures = new Set(model.tables.flatMap((t) => t.measures.map((m) => m.name)));
  for (const m of strip(dax).matchAll(/(?:'((?:[^']|'')+)'|\b([A-Za-z_]\w*))?\[([^\]]+)\]/g)) {
    const tableName = m[1]?.replace(/''/g, "'") ?? m[2];
    const column = m[3];
    if (tableName) {
      const table = model.tables.find((t) => t.name === tableName);
      if (!table?.columns.includes(column)) problems.push(`no column ${tableName}[${column}]`);
    } else if (!measures.has(column) && !model.tables.find((t) => t.name === home)?.columns.includes(column)) {
      problems.push(`no measure [${column}]`);
    }
  }
  return problems;
}

function balanced(code: string): boolean {
  let depth = 0;
  for (const c of strip(code)) {
    if (c === '(') depth++;
    if (c === ')' && --depth < 0) return false;
  }
  return depth === 0;
}

interface Role {
  name: string;
  permission?: string;
  filters: Record<string, string>; // table -> filterExpression
  ols: Record<string, string[]>; // table -> columns with columnPermission none
  tables: string[]; // every table with a tablePermission
}

/** The roles of a reference model: definition/roles/*.tmdl (tab-indented, as Desktop writes them). */
function readRoles(folder: string): Role[] {
  const roles: Role[] = [];
  for (const file of walk(join(folder, 'definition', 'roles')).filter((f) => f.endsWith('.tmdl'))) {
    const lines = read(file).split('\n');
    let role: Role | undefined;
    let table: string | undefined;
    for (let i = 0; i < lines.length; i++) {
      const text = lines[i].trim();
      const depth = tabs(lines[i]);
      let m: RegExpMatchArray | null;
      if (depth === 0 && (m = text.match(new RegExp(`^role ${NAME}$`)))) {
        role = { name: unquote(m[1]), filters: {}, ols: {}, tables: [] };
        roles.push(role);
      } else if (role && depth === 1) {
        if ((m = text.match(/^modelPermission: (\w+)$/))) role.permission = m[1];
        else if ((m = text.match(new RegExp(`^tablePermission ${NAME}(?: =(.*))?$`)))) {
          table = unquote(m[1]);
          role.tables.push(table);
          if (m[2] !== undefined) role.filters[table] = m[2].trim() !== '' ? m[2].trim() : block(lines, i, 3);
        }
      } else if (role && table && depth === 2 && (m = text.match(new RegExp(`^columnPermission ${NAME} = none$`)))) {
        (role.ols[table] ??= []).push(unquote(m[1]));
      }
    }
  }
  return roles;
}

function oneMeasure(text: string): { name: string; expression: string } | undefined {
  const code = noComments(text).trim();
  const m = code.match(/^([^=\[\]\n(]+?)\s*=\s*([\s\S]+)$/);
  if (!m || /^[A-Z][\w %]*=(?!=)/m.test(m[2])) return undefined;
  return { name: m[1], expression: m[2] };
}

describe('role reader (fixture)', () => {
  it('reads a filter, a multi-line filter and an OLS column', () => {
    const dir = join(tmpdir(), `roles-${process.pid}-${Date.now()}`);
    mkdirSync(join(dir, 'definition', 'roles'), { recursive: true });
    writeFileSync(
      join(dir, 'definition', 'roles', 'R.tmdl'),
      "role R\n\tmodelPermission: read\n\n\ttablePermission A = A[x] = 1\n\n\ttablePermission 'B b' =\n\t\t\tVAR v = 1\n\t\t\tRETURN v\n\n\ttablePermission C\n\t\tcolumnPermission c1 = none\n",
    );
    const [r] = readRoles(dir);
    expect(r.name).toBe('R');
    expect(r.filters).toEqual({ A: 'A[x] = 1', 'B b': 'VAR v = 1\nRETURN v' });
    expect(r.ols).toEqual({ C: ['c1'] });
    expect(r.tables).toEqual(['A', 'B b', 'C']);
  });
});

describe('semantic model helpers', () => {
  const model: Model = {
    tables: [{ name: 'Sales', described: false, columns: ['line_amount'], measures: [{ name: 'Total', expression: '1', described: false }], partitions: [], refreshPolicy: false, refreshSource: '' }],
    relationships: [],
    expressions: {},
  };
  it('finds unknown columns and measures, and ignores strings and comments', () => {
    expect(referenceProblems('SUM(Sales[line_amount]) + [Total] -- Sales[nope]\n & "[x]"', model, 'Sales')).toEqual([]);
    expect(referenceProblems("SUM('Sales'[nope]) + [Nothing]", model, 'Sales')).toEqual(['no column Sales[nope]', 'no measure [Nothing]']);
  });
  it('counts brackets and splits one measure', () => {
    expect(balanced('SUM(a) -- )')).toBe(true);
    expect(balanced('SUM((a)')).toBe(false);
    expect(oneMeasure('Total = SUM(Sales[line_amount])\n')?.name).toBe('Total');
    expect(oneMeasure('A = 1\nB = 2\n')).toBeUndefined();
  });
});

for (const c of COMPANIES) {
  const file = (p: string) => join(c.dir, p);

  describe(`${c.name}: measures and queries`, () => {
    const model = () => readModel(file(c.model));

    it('the measures folder holds exactly the course measures', () => {
      expect(readdirSync(file('measures')).sort()).toEqual(Object.keys(c.measureFiles).sort());
    });

    for (const [name, measureName] of Object.entries(c.measureFiles)) {
      it(`${name} is one measure and the TMDL holds the same expression`, () => {
        const parsed = oneMeasure(read(file(`measures/${name}`)));
        expect(parsed, 'one "Name = expression"').toBeDefined();
        expect(parsed!.name).toBe(measureName);
        const home = model().tables.find((t) => t.measures.some((m) => m.name === measureName));
        expect(home, `measure ${measureName} in the TMDL`).toBeDefined();
        const inModel = home!.measures.find((m) => m.name === measureName)!;
        expect(squash(inModel.expression)).toBe(squash(parsed!.expression));
        expect(inModel.formatString, 'format string').toBeTruthy();
        expect(referenceProblems(parsed!.expression, model(), home!.name)).toEqual([]);
      });
    }

    it('every measure in the TMDL refers to real columns and measures, and no measure is named like a table', () => {
      const m = model();
      for (const t of m.tables) {
        for (const measure of t.measures) {
          expect(referenceProblems(measure.expression, m, t.name), measure.name).toEqual([]);
          expect(m.tables.map((x) => x.name)).not.toContain(measure.name);
        }
      }
    });

    it('every query refers to real columns and measures', () => {
      const queries = walk(file('queries')).filter((f) => f.endsWith('.dax'));
      expect(queries.length).toBeGreaterThanOrEqual(3);
      for (const q of queries) {
        expect(read(q), relative(c.dir, q)).toContain('EVALUATE');
        expect(referenceProblems(read(q), model()), relative(c.dir, q)).toEqual([]);
      }
    });

    it('parentheses balance in every .dax and .pq file', () => {
      const files = walk(c.dir).filter((f) => f.endsWith('.dax') || f.endsWith('.pq'));
      expect(files.length).toBeGreaterThan(0);
      for (const f of files) expect(balanced(read(f)), relative(c.dir, f)).toBe(true);
    });
  });

  describe(`${c.name}: ${c.model}`, () => {
    const model = () => readModel(file(c.model));

    it('has database, model, relationships and expressions files', () => {
      for (const f of ['database.tmdl', 'model.tmdl', 'relationships.tmdl', 'expressions.tmdl']) {
        expect(existsSync(file(`${c.model}/definition/${f}`)), f).toBe(true);
      }
    });

    it('holds the source tables plus the what-if table and the security tables, each with columns, listed in model.tmdl', () => {
      const m = model();
      expect(m.tables.map((t) => t.name).sort()).toEqual([...c.sourceTables, c.whatIfTable, ...c.securityTables].sort());
      const refs = read(file(`${c.model}/definition/model.tmdl`));
      for (const t of m.tables) {
        expect(t.columns.length, t.name).toBeGreaterThan(0);
        expect(refs).toContain(`ref table ${t.name.includes(' ') ? `'${t.name}'` : t.name}`);
      }
    });

    it('source tables are Direct Lake on the shared expression; the what-if table is calculated', () => {
      const m = model();
      for (const t of m.tables) {
        expect(t.partitions, t.name).toHaveLength(1);
        if (t.name === c.whatIfTable) {
          expect(t.partitions[0].type).toBe('calculated');
        } else {
          expect(t.partitions[0].mode, t.name).toBe('directLake');
        }
      }
      expect(Object.values(m.expressions).some((e) => e.includes('AzureStorage.DataLake'))).toBe(true);
    });

    it('every security table is hidden, Direct Lake, and has no relationship', () => {
      const m = model();
      for (const name of c.securityTables) {
        const t = m.tables.find((x) => x.name === name);
        expect(t?.hidden, `${name} hidden`).toBe(true);
        expect(t!.partitions[0].mode).toBe('directLake');
        expect(m.relationships.filter((r) => r.from[0] === name || r.to[0] === name)).toEqual([]);
      }
    });

    it('has the six relationships on real columns, and only the bridge filters both ways', () => {
      const m = model();
      expect(m.relationships.map((r) => `${r.from[0]} -> ${r.to[0]}`).sort()).toEqual(c.relationships.map((r) => `${r[0]} -> ${r[1]}`).sort());
      for (const r of m.relationships) {
        for (const [t, col] of [r.from, r.to]) expect(m.tables.find((x) => x.name === t)?.columns, `${t}.${col}`).toContain(col);
      }
      expect(m.relationships.filter((r) => r.both).map((r) => [r.from[0], r.to[0]])).toEqual([c.bothWays]);
    });

    it('the roles filter with the .dax files, and the OLS role hides the cost column', () => {
      const roles = readRoles(file(c.model));
      expect(roles.map((r) => r.name).sort()).toEqual(Object.keys(c.roles).sort());
      const refs = read(file(`${c.model}/definition/model.tmdl`));
      for (const [name, filters] of Object.entries(c.roles)) {
        const role = roles.find((r) => r.name === name)!;
        expect(refs).toContain(`ref role ${name.includes(' ') ? `'${name}'` : name}`);
        expect(role.permission).toBe('read');
        for (const f of filters) {
          const dax = read(file(f.file));
          expect(balanced(dax), f.file).toBe(true);
          expect(squash(role.filters[f.table] ?? ''), `${name} filter on ${f.table}`).toBe(squash(dax));
          expect(referenceProblems(dax, model()), f.file).toEqual([]);
        }
        // The roles do not add members: the group is added in the service (SG8).
        expect(readFileSync(join(file(c.model), 'definition', 'roles', `${name}.tmdl`), 'utf8')).not.toMatch(/^\s*member\b/m);
      }
      if (c.olsRole) {
        const role = roles.find((r) => r.name === c.olsRole!.role)!;
        expect(role.tables).toContain(c.olsRole.table);
        expect(role.ols[c.olsRole.table]).toEqual([c.olsRole.column]);
        expect(model().tables.find((t) => t.name === c.olsRole!.table)?.columns).toContain(c.olsRole.column);
        expect(role.filters[c.olsRole.table], 'OLS table has no row filter').toBeUndefined();
      }
    });

    it('the star tables and every measure have a /// description', () => {
      const m = model();
      for (const name of c.starTables) expect(m.tables.find((t) => t.name === name)?.described, name).toBe(true);
      for (const t of m.tables) for (const x of t.measures) expect(x.described, x.name).toBe(true);
    });
  });

  describe(`${c.name}: ${c.large}`, () => {
    const model = () => readModel(file(c.large));

    it('has the SM7 storage modes', () => {
      const modes = Object.fromEntries(model().tables.map((t) => [t.name, t.partitions.map((p) => p.mode).join()]));
      expect(modes).toEqual(c.largeModes);
    });

    it('only the aggregation table has a refresh policy, and it uses the incremental query', () => {
      const m = model();
      const withPolicy = m.tables.filter((t) => t.refreshPolicy);
      expect(withPolicy.map((t) => t.name)).toEqual([c.aggTable]);
      const query = squash(read(file(`power-query/${c.aggQuery}`)));
      expect(squash(withPolicy[0].refreshSource)).toBe(query);
      expect(squash(withPolicy[0].partitions[0].source)).toBe(query);
      expect(squash(m.expressions.DateKey)).toBe(squash(read(file('power-query/date-key.pq'))));
      expect(m.expressions.RangeStart).toContain('IsParameterQuery=true');
      expect(m.expressions.RangeEnd).toContain('IsParameterQuery=true');
    });

    it('relationships and measures use real columns', () => {
      const m = model();
      expect(m.relationships.length).toBeGreaterThanOrEqual(6);
      for (const r of m.relationships) {
        for (const [t, col] of [r.from, r.to]) expect(m.tables.find((x) => x.name === t)?.columns, `${t}.${col}`).toContain(col);
      }
      for (const t of m.tables) for (const x of t.measures) expect(referenceProblems(x.expression, m, t.name), x.name).toEqual([]);
    });
  });

  describe(`${c.name}: theme, data source file and Power Query`, () => {
    it('the theme is JSON with at least six #RRGGBB data colours', () => {
      const theme = JSON.parse(read(file(c.theme)));
      expect(typeof theme.name).toBe('string');
      expect(theme.dataColors.length).toBeGreaterThanOrEqual(6);
      for (const colour of [...theme.dataColors, theme.background, theme.foreground, theme.tableAccent]) {
        expect(colour).toMatch(/^#[0-9A-Fa-f]{6}$/);
      }
    });

    it('the data source file is a version 0.1 tds connection', () => {
      const pbids = JSON.parse(read(file(c.pbids)));
      expect(pbids.version).toBe('0.1');
      expect(pbids.connections).toHaveLength(1);
      expect(pbids.connections[0].details.protocol).toBe('tds');
      expect(pbids.connections[0].details.address.database).toBe('{{WAREHOUSE}}');
    });

    it('only the incremental query uses RangeStart and RangeEnd, and it filters before it groups', () => {
      const files = walk(file('power-query')).filter((f) => f.endsWith('.pq'));
      expect(files.length).toBe(3);
      for (const f of files) {
        const code = strip(read(f));
        const incremental = f.endsWith('-incremental.pq');
        expect(/\bRangeStart\b/.test(code), relative(c.dir, f)).toBe(incremental);
        expect(/\bRangeEnd\b/.test(code), relative(c.dir, f)).toBe(incremental);
        if (incremental) {
          expect(code.indexOf('Table.SelectRows')).toBeGreaterThan(-1);
          expect(code.indexOf('Table.SelectRows')).toBeLessThan(code.indexOf('Table.Group'));
        }
      }
    });
  });
}

describe.each([
  { company: 'freshmart', file: 'average-basket.dax', name: 'Average basket', expression: 'DIVIDE([Sales amount], [Order count])', model: 'sm_sales', table: 'Sales', format: '£#,0.00' },
  { company: 'swiftship', file: 'parcels-per-shipment.dax', name: 'Parcels per shipment', expression: 'DIVIDE([Parcel count], [Shipment count])', model: 'sm_parcels', table: 'Parcels', format: '#,0.00' },
])('$company: the measure M14-L23 adds through a pull request (CD15)', (c) => {
  const dir = join(REF, c.company);

  it(`${c.file} equals the model, which has a description and the course format string`, () => {
    const parsed = oneMeasure(read(join(dir, 'm14-cicd', 'fabric', c.file)));
    expect(parsed, 'one "Name = expression"').toBeDefined();
    expect(parsed!.name).toBe(c.name);
    expect(squash(parsed!.expression)).toBe(squash(c.expression));
    const model = readModel(join(dir, 'm10-semantic-model', `${c.model}.SemanticModel`));
    const home = model.tables.find((t) => t.measures.some((m) => m.name === parsed!.name));
    expect(home?.name).toBe(c.table);
    const measure = home!.measures.find((m) => m.name === parsed!.name)!;
    expect(squash(measure.expression)).toBe(squash(parsed!.expression));
    expect(measure.formatString).toBe(c.format);
    expect(measure.described).toBe(true);
    expect(referenceProblems(parsed!.expression, model, home!.name)).toEqual([]);
  });
});

// Plan 16 MO14: the Best Practice Analyzer finding fixed in M15-L30. The rule is "Set IsAvailableInMdx to false on
// non-attribute columns" (Performance): a hidden column that is not a sort-by column or in a hierarchy is not
// something an Excel user slices by, so its attribute hierarchy is never needed. A metadata-only change.
describe('freshmart: the M15-L30 model fix (BPA, MO14)', () => {
  const folder = join(REF, 'freshmart', 'm10-semantic-model', 'sm_sales.SemanticModel', 'definition');
  const MDX_OFF = ['date_key', 'store_key', 'product_key', 'customer_key', 'order_id', 'line_no'];

  /** [column name, its property lines] for every column of a TMDL table file. */
  const columnsOf = (text: string) =>
    [...text.replace(/\r\n/g, '\n').matchAll(/^\tcolumn (\S+)\n((?:\t\t.*\n)+)/gm)].map((m) => [m[1], m[2]] as const);

  it('the six hidden Sales columns are off in MDX, and no other column of any table is', () => {
    const sales = read(join(folder, 'tables', 'Sales.tmdl'));
    const off = columnsOf(sales).filter(([, props]) => props.includes('\t\tisAvailableInMdx: false\n')).map(([name]) => name);
    expect(off).toEqual(MDX_OFF);
    for (const [name, props] of columnsOf(sales)) {
      if (MDX_OFF.includes(name)) expect(props, name).toMatch(/\t\tisHidden\n\t\tisAvailableInMdx: false\n/);
    }
    for (const f of walk(join(folder, 'tables')).filter((x) => !x.endsWith('Sales.tmdl'))) expect(read(f), f).not.toContain('isAvailableInMdx');
  });
  it('only hidden columns that are not a sort-by column are changed', () => {
    const sales = read(join(folder, 'tables', 'Sales.tmdl'));
    for (const [name, props] of columnsOf(sales)) if (props.includes('isAvailableInMdx')) expect({ name, hidden: props.includes('\t\tisHidden\n'), sortBy: props.includes('sortByColumn') }).toEqual({ name, hidden: true, sortBy: false });
    expect(read(join(folder, 'tables', 'Calendar.tmdl'))).toContain('sortByColumn: month_number');
  });
  it('touches no measure expression and no model parameter or expression', () => {
    const sales = read(join(folder, 'tables', 'Sales.tmdl'));
    const withoutFix = sales.replace(/\t\tisAvailableInMdx: false\n/g, '');
    // the measure block (everything before the first column) is exactly what M10 and M14 wrote
    expect(sales.slice(0, sales.indexOf('\tcolumn '))).toBe(withoutFix.slice(0, withoutFix.indexOf('\tcolumn ')));
    expect(read(join(folder, 'expressions.tmdl'))).not.toMatch(/isAvailableInMdx/);
    expect(read(join(folder, 'model.tmdl'))).not.toMatch(/isAvailableInMdx/);
    for (const m of ['Sales amount', 'Order lines', 'Order count', 'Cost', 'Margin', 'Margin %', 'Sales at new price', 'Average basket']) expect(sales).toContain(`measure ${m.includes(' ') || m.includes('%') ? `'${m}'` : m} =`);
  });
});

// Plan 16 Task 3: SwiftShip's answer to the same Best Practice Analyzer finding (sm_parcels, the Parcels table).
describe('swiftship: the M15-L30 model fix (BPA, MO14)', () => {
  const folder = join(REF, 'swiftship', 'm10-semantic-model', 'sm_parcels.SemanticModel', 'definition');
  const MDX_OFF = ['date_key', 'depot_key', 'route_key', 'customer_key', 'shipment_id', 'parcel_id'];
  const columnsOf = (text: string) =>
    [...text.replace(/\r\n/g, '\n').matchAll(/^\tcolumn (\S+)\n((?:\t\t.*\n)+)/gm)].map((m) => [m[1], m[2]] as const);

  it('the six hidden Parcels columns are off in MDX, and no other column of any table is', () => {
    const parcels = read(join(folder, 'tables', 'Parcels.tmdl'));
    const off = columnsOf(parcels).filter(([, props]) => props.includes('\t\tisAvailableInMdx: false\n')).map(([name]) => name);
    expect(off).toEqual(MDX_OFF);
    for (const [name, props] of columnsOf(parcels)) {
      if (MDX_OFF.includes(name)) expect(props, name).toMatch(/\t\tisHidden\n\t\tisAvailableInMdx: false\n/);
    }
    for (const f of walk(join(folder, 'tables')).filter((x) => !x.endsWith('Parcels.tmdl'))) expect(read(f), f).not.toContain('isAvailableInMdx');
  });
  it('only hidden columns that are not a sort-by column are changed', () => {
    const parcels = read(join(folder, 'tables', 'Parcels.tmdl'));
    for (const [name, props] of columnsOf(parcels)) if (props.includes('isAvailableInMdx')) expect({ name, hidden: props.includes('\t\tisHidden\n'), sortBy: props.includes('sortByColumn') }).toEqual({ name, hidden: true, sortBy: false });
  });
  it('touches no measure expression and no model parameter or expression', () => {
    const parcels = read(join(folder, 'tables', 'Parcels.tmdl'));
    const withoutFix = parcels.replace(/\t\tisAvailableInMdx: false\n/g, '');
    expect(parcels.slice(0, parcels.indexOf('\tcolumn '))).toBe(withoutFix.slice(0, withoutFix.indexOf('\tcolumn ')));
    expect(read(join(folder, 'expressions.tmdl'))).not.toMatch(/isAvailableInMdx/);
    expect(read(join(folder, 'model.tmdl'))).not.toMatch(/isAvailableInMdx/);
    for (const m of ['Parcel count', 'Shipment count', 'Total weight kg', 'Delivered shipments', 'On-time shipments', 'On-time rate', 'Parcels with growth', 'Parcels per shipment']) expect(parcels).toContain(`measure '${m}' =`);
  });
});

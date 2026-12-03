import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// m10-expected.json is the single source of every number the M10 lessons quote.
// This test checks its shape, the numbers the plan already knows, the equalities with
// the M08 and M09 files, and recomputes a sample in TypeScript, independently of
// m10_expected.py.

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const SCRIPT = join(DATASETS, 'm10_expected.py');
const JSON_PATH = join(DATASETS, 'm10-expected.json');
const FM = join(DATASETS, 'freshmart');
const SS = join(DATASETS, 'swiftship');

type Row = Record<string, string>;

const KEYS = {
  freshmart: {
    model: ['tables_at_creation', 'relationships', 'star_relationships'],
    measures: ['sales_amount', 'order_lines', 'order_count', 'store_7_2026_10_15_sales',
      'all_stores_2026_10_15_sales', 'sales_by_region', 'sales_by_category', 'sales_by_month'],
    bridge: ['sales_by_range', 'range_rows_sum', 'range_total'],
    margin: ['products_with_cost', 'lines_with_cost', 'covered_sales', 'cost_total', 'margin_total', 'margin_pct',
      'example_product_id', 'example_product_name', 'example_sales', 'example_cost', 'example_margin',
      'margin_by_category'],
    analysis: ['top_region', 'top_store_in_top_region', 'sales_by_department'],
    what_if: ['min', 'max', 'increment', 'default', 'sales_at_plus_5_pct'],
    large: ['sales_rows', 'sales_agg_rows', 'sales_agg_total'],
  },
  swiftship: {
    model: ['tables_at_creation', 'relationships', 'star_relationships'],
    measures: ['parcel_count', 'shipment_count', 'total_weight_kg', 'route_4_2026_09_01_shipments',
      'all_routes_2026_09_01_shipments', 'parcels_by_account_type', 'parcels_by_month'],
    bridge: ['parcels_by_group', 'group_rows_sum', 'group_total'],
    on_time: ['parcels_with_flag', 'delivered_shipments', 'on_time_shipments', 'on_time_rate',
      'route_4_on_time_rate', 'on_time_rate_by_from_depot'],
    analysis: ['top_area', 'top_depot_in_top_area', 'parcels_by_area'],
    what_if: ['min', 'max', 'increment', 'default', 'parcels_at_plus_10_pct'],
    large: ['parcels_rows', 'parcels_agg_rows', 'parcels_agg_count'],
  },
} as const;

const MODEL = { tables_at_creation: 7, relationships: 6, star_relationships: 4 };
const WHAT_IF = { min: -10, max: 10, increment: 1, default: 0 };

const KNOWN: Record<string, Record<string, Record<string, unknown>>> = {
  freshmart: {
    model: MODEL,
    measures: { sales_amount: '38505.36', order_lines: 5790, order_count: 2200,
      store_7_2026_10_15_sales: '23.15', all_stores_2026_10_15_sales: '500.17' },
    bridge: { range_rows_sum: '8270.46', range_total: '7137.67' },
    margin: { products_with_cost: 88 },
    what_if: WHAT_IF,
    large: { sales_rows: 5790, sales_agg_rows: 1520, sales_agg_total: '38505.36' },
  },
  swiftship: {
    model: MODEL,
    measures: { parcel_count: 2746, shipment_count: 1650, route_4_2026_09_01_shipments: 1,
      all_routes_2026_09_01_shipments: 34 },
    bridge: { group_rows_sum: 3354, group_total: 2204 },
    what_if: WHAT_IF,
    large: { parcels_rows: 2746, parcels_agg_rows: 1161, parcels_agg_count: 2746 },
  },
};

function run(script: string, args: string[]) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-I', script, ...args], { encoding: 'utf8' });
    // the Windows Store "python" stub exits non-zero with no real output
    if (!r.error && (r.status === 0 || (r.stdout ?? '').trim() || (r.stderr ?? '').trim())) return r;
  }
  throw new Error('python not found');
}

function csv(path: string): Row[] {
  const lines = readFileSync(path, 'utf8').split('\n');
  expect(lines.pop()).toBe('');
  const header = lines[0].split(',');
  return lines.slice(1).map((l) => {
    const cells = l.split(',');
    expect(cells.length, l).toBe(header.length);
    return Object.fromEntries(header.map((h, i) => [h, cells[i]]));
  });
}

function sqlRows(path: string): Row[] {
  const lines = readFileSync(path, 'utf8').split('\n');
  const insert = lines.find((l) => l.startsWith('INSERT'))!;
  const cols = /\(([^)]*)\)/.exec(insert)![1].split(', ');
  return lines.filter((l) => l.startsWith('(')).map((l) => {
    const cells = l.slice(1, -2).split(', ').map((c) => (c === 'NULL' ? '' : c.replace(/^N'|'$/g, '')));
    return Object.fromEntries(cols.map((c, i) => [c, cells[i]]));
  });
}

// exact decimals as integers
function scaled(text: string, places: number): number {
  const [whole, frac = ''] = text.split('.');
  return Number(whole) * 10 ** places + Number((frac + '0'.repeat(places)).slice(0, places));
}
const cents = (quantity: string, price: string) => Number(quantity) * scaled(price, 2);
const money = (c: number) => `${c < 0 ? '-' : ''}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, '0')}`;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
// one decimal, half-up, in integer arithmetic
function pct(part: number, whole: number): string {
  const tenths = Math.floor((part * 2000 + whole) / (2 * whole));
  return `${Math.floor(tenths / 10)}.${tenths % 10}%`;
}

const fmOrders = () => [...csv(join(FM, 'orders.csv')), ...sqlRows(join(FM, 'sql', 'increments', 'orders_2026-11-w1.sql'))];
const fmLines = () => [...csv(join(FM, 'order_lines.csv')), ...sqlRows(join(FM, 'sql', 'increments', 'order_lines_2026-11-w1.sql'))];
const ssShipments = () => [...csv(join(SS, 'shipments.csv')), ...sqlRows(join(SS, 'sql', 'increments', 'shipments_2026-11-w1.sql'))];
const ssParcels = () => [...csv(join(SS, 'parcels.csv')), ...sqlRows(join(SS, 'sql', 'increments', 'parcels_2026-11-w1.sql'))];

// product_id -> lowest cost in cents over the suppliers that list it, from the landing price lists
// (non-positive prices dropped; ruling P1)
function costs(): Map<string, number> {
  const folder = join(FM, 'landing', 'supplier_price_lists');
  const found = new Map<string, number>();
  for (const name of readdirSync(folder)) {
    for (const r of csv(join(folder, name))) {
      const c = scaled(r.cost_price, 2);
      if (r.cost_price.startsWith('-') || c <= 0) continue;
      found.set(r.product_id, Math.min(c, found.get(r.product_id) ?? c));
    }
  }
  return found;
}

let expected: any;
let tmp: string;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'm10-expected-'));
  expected = existsSync(JSON_PATH) ? JSON.parse(readFileSync(JSON_PATH, 'utf8')) : undefined;
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('m10-expected.json shape', () => {
  it('exists and has exactly the planned keys', () => {
    expect(existsSync(JSON_PATH)).toBe(true);
    expect(Object.keys(expected)).toEqual(['freshmart', 'swiftship']);
    for (const [company, layers] of Object.entries(KEYS)) {
      expect(Object.keys(expected[company])).toEqual(Object.keys(layers));
      for (const [layer, keys] of Object.entries(layers)) {
        expect(Object.keys(expected[company][layer]), `${company}.${layer}`).toEqual([...keys]);
      }
    }
  });

  it('matches every number the plan already knows', () => {
    for (const [company, layers] of Object.entries(KNOWN)) {
      for (const [layer, values] of Object.entries(layers)) {
        for (const [k, v] of Object.entries(values)) {
          expect(expected[company][layer][k], `${company}.${layer}.${k}`).toBe(v);
        }
      }
    }
  });

  it('money has 2 places, percentages one decimal and %, every computed value is filled in', () => {
    const f = expected.freshmart;
    const s = expected.swiftship;
    for (const v of [f.margin.covered_sales, f.margin.cost_total, f.margin.margin_total, f.margin.example_sales, f.margin.example_cost,
      f.margin.example_margin, f.what_if.sales_at_plus_5_pct, f.analysis.top_store_in_top_region.sales]) {
      expect(v).toMatch(/^\d+\.\d\d$/);
    }
    for (const map of [f.measures.sales_by_region, f.measures.sales_by_category, f.measures.sales_by_month,
      f.bridge.sales_by_range, f.margin.margin_by_category, f.analysis.sales_by_department]) {
      expect(Object.keys(map).length).toBeGreaterThan(0);
      for (const v of Object.values(map)) expect(v).toMatch(/^-?\d+\.\d\d$/);
    }
    for (const v of [f.margin.margin_pct, s.on_time.on_time_rate, s.on_time.route_4_on_time_rate,
      ...Object.values(s.on_time.on_time_rate_by_from_depot)]) {
      expect(v).toMatch(/^\d+\.\d%$/);
    }
    // one key per depot that routes start from (no route starts at Leeds)
    const fromDepots = new Set(csv(join(SS, 'routes.csv')).map((r) => r.from_depot_id));
    expect(Object.keys(s.on_time.on_time_rate_by_from_depot).length).toBe(fromDepots.size);
    for (const map of [s.measures.parcels_by_account_type, s.measures.parcels_by_month,
      s.bridge.parcels_by_group, s.analysis.parcels_by_area]) {
      expect(Object.keys(map).length).toBeGreaterThan(0);
      for (const v of Object.values(map)) expect(Number.isInteger(v)).toBe(true);
    }
    expect(s.measures.total_weight_kg).toMatch(/^\d+\.\d$/);
    expect(s.what_if.parcels_at_plus_10_pct).toBe('3020.6');
    for (const k of ['parcels_with_flag', 'delivered_shipments', 'on_time_shipments']) {
      expect(s.on_time[k], k).toBeGreaterThan(0);
    }
    expect(f.margin.example_product_id).toBeGreaterThan(0);
    expect(f.margin.example_product_name.length).toBeGreaterThan(0);
    expect(Object.keys(f.analysis.top_store_in_top_region)).toEqual(['store_id', 'store_name', 'sales']);
    expect(Object.keys(s.analysis.top_depot_in_top_area)).toEqual(['depot_id', 'depot_name', 'parcels']);
  });

  it('the breakdowns add up to the totals', () => {
    const f = expected.freshmart;
    const s = expected.swiftship;
    const total = (map: Record<string, string>) => money(sum(Object.values(map).map((v) => scaled(v, 2))));
    for (const map of [f.measures.sales_by_region, f.measures.sales_by_category, f.measures.sales_by_month,
      f.analysis.sales_by_department]) {
      expect(total(map)).toBe(f.measures.sales_amount);
    }
    expect(total(f.margin.margin_by_category)).toBe(f.margin.margin_total);
    expect(total(f.bridge.sales_by_range)).toBe(f.bridge.range_rows_sum);
    for (const map of [s.measures.parcels_by_account_type, s.measures.parcels_by_month, s.analysis.parcels_by_area]) {
      expect(sum(Object.values(map) as number[])).toBe(s.measures.parcel_count);
    }
    expect(sum(Object.values(s.bridge.parcels_by_group) as number[])).toBe(s.bridge.group_rows_sum);
  });
});

describe('numbers recomputed independently in TypeScript', () => {
  it('FreshMart margin: only lines whose product has a cost (P1)', () => {
    const margin = expected.freshmart.margin;
    const cost = costs();
    const covered = fmLines().filter((l) => cost.has(l.product_id));
    const salesOf = (lines: Row[]) => sum(lines.map((l) => cents(l.quantity, l.unit_price)));
    const costOf = (lines: Row[]) => sum(lines.map((l) => Number(l.quantity) * cost.get(l.product_id)!));
    expect(margin.products_with_cost).toBe(cost.size);
    expect(margin.lines_with_cost).toBe(covered.length);
    expect(margin.covered_sales).toBe(money(salesOf(covered)));
    expect(margin.cost_total).toBe(money(costOf(covered)));
    expect(margin.margin_total).toBe(money(salesOf(covered) - costOf(covered)));
    expect(margin.margin_pct).toBe(pct(salesOf(covered) - costOf(covered), salesOf(covered)));

    // the example: the most order lines among products with a cost, lowest id on a tie
    const count = new Map<string, number>();
    for (const l of covered) count.set(l.product_id, (count.get(l.product_id) ?? 0) + 1);
    const [id] = [...count].sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]))[0];
    expect(margin.example_product_id).toBe(Number(id));
    const mine = covered.filter((l) => l.product_id === id);
    expect(margin.example_sales).toBe(money(salesOf(mine)));
    expect(margin.example_cost).toBe(money(costOf(mine)));
    expect(margin.example_margin).toBe(money(salesOf(mine) - costOf(mine)));
  });

  it('FreshMart top region and aggregation rows', () => {
    const orders = new Map(fmOrders().map((o) => [o.order_id, o]));
    const regionOf = new Map(csv(join(FM, 'stores.csv')).map((s) => [s.store_id, s.region]));
    const byRegion = new Map<string, number>();
    const grain = new Set<string>();
    for (const l of fmLines()) {
      const o = orders.get(l.order_id)!;
      const region = regionOf.get(o.store_id)!;
      byRegion.set(region, (byRegion.get(region) ?? 0) + cents(l.quantity, l.unit_price));
      grain.add(`${o.order_ts.slice(0, 10)}|${o.store_id}`);
    }
    expect(expected.freshmart.analysis.top_region).toBe([...byRegion].sort((a, b) => b[1] - a[1])[0][0]);
    expect(expected.freshmart.large.sales_agg_rows).toBe(grain.size);
  });

  it('SwiftShip on-time rate, overall and for route 4', () => {
    const withParcels = new Set(ssParcels().map((p) => p.shipment_id));
    const delivered = ssShipments().filter((s) => s.delivered_ts !== '' && withParcels.has(s.shipment_id));
    const onTime = (s: Row) => s.delivered_ts.slice(0, 10) <= s.promised_date;
    const rate = (rows: Row[]) => pct(rows.filter(onTime).length, rows.length);
    expect(expected.swiftship.on_time.delivered_shipments).toBe(delivered.length);
    expect(expected.swiftship.on_time.on_time_rate).toBe(rate(delivered));
    expect(expected.swiftship.on_time.route_4_on_time_rate).toBe(rate(delivered.filter((s) => s.route_id === '4')));
  });
});

describe('one number across the files', () => {
  const read = (name: string) => JSON.parse(readFileSync(join(DATASETS, name), 'utf8'));

  it('equals the M08 gold numbers and the M09 warehouse numbers', () => {
    const m08 = read('m08-expected.json');
    const m09 = read('m09-expected.json');
    const f = expected.freshmart;
    const s = expected.swiftship;
    const fw = m09.freshmart.warehouse;
    const sw = m09.swiftship.warehouse;
    expect(f.measures.sales_amount).toBe(fw.fact_sales_total);
    expect(f.measures.store_7_2026_10_15_sales).toBe(fw.store_7_2026_10_15_sales);
    expect(f.measures.all_stores_2026_10_15_sales).toBe(fw.all_stores_2026_10_15_sales);
    expect(f.analysis.sales_by_department).toEqual(fw.sales_by_department);
    expect(f.bridge.range_rows_sum).toBe(fw.sum_of_range_sales);
    expect(f.bridge.range_total).toBe(fw.sales_in_any_range);
    expect(f.large.sales_agg_rows).toBe(m08.freshmart.gold.daily_store_sales);
    expect(s.measures.parcel_count).toBe(sw.fact_parcels);
    expect(s.measures.route_4_2026_09_01_shipments).toBe(sw.route_4_2026_09_01_shipments);
    expect(s.measures.all_routes_2026_09_01_shipments).toBe(sw.all_routes_2026_09_01_shipments);
    expect(s.analysis.parcels_by_area).toEqual(sw.parcels_by_area);
    expect(s.bridge.group_rows_sum).toBe(sw.sum_of_group_parcels);
    expect(s.bridge.group_total).toBe(sw.parcels_in_any_group);
    expect(s.large.parcels_agg_rows).toBe(m08.swiftship.gold.daily_route_shipments);
  });
});

describe('determinism and file hygiene', () => {
  it('a second run of m10_expected.py gives a byte-identical JSON', () => {
    const out = join(tmp, 'm10-expected.json');
    const r = run(SCRIPT, ['--out', out]);
    expect(r.status, r.stderr).toBe(0);
    expect(readFileSync(out).equals(readFileSync(JSON_PATH))).toBe(true);
  });

  it('the JSON is ASCII with LF line endings and a final newline', () => {
    const text = readFileSync(JSON_PATH).toString('latin1');
    expect(/[^\x00-\x7f]/.test(text)).toBe(false);
    expect(text.includes('\r')).toBe(false);
    expect(text.endsWith('}\n')).toBe(true);
  });
});

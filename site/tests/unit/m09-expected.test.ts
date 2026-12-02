import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// m09-expected.json is the single source of every number the M09 lessons quote.
// This test checks its shape, the numbers the plan already knows, the reference data
// against the W8 rows, the December scripts against W7, and recomputes a sample in
// TypeScript, independently of m09_expected.py.

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const SCRIPT = join(DATASETS, 'm09_expected.py');
const GENERATOR = join(DATASETS, 'generate_data.py');
const JSON_PATH = join(DATASETS, 'm09-expected.json');
const FM = join(DATASETS, 'freshmart');
const SS = join(DATASETS, 'swiftship');

type Row = Record<string, string>;

const KEYS = {
  freshmart: {
    source: ['product_categories', 'category_leaves', 'category_max_depth', 'fresh_food_descendants',
      'product_ranges', 'product_range_members', 'products_in_two_ranges',
      'december_tier_changes', 'december_city_moves', 'december_name_fixes', 'december_store_renames',
      'scd2_example_customer_id', 'scd2_example_old_tier', 'scd2_example_new_tier',
      'scd2_example_old_first_name', 'scd2_example_new_first_name', 'renamed_store_id', 'renamed_store_new_name'],
    warehouse: ['calendar', 'dim_store', 'dim_product', 'dim_customer_first_load', 'dim_customer_after_december',
      'dim_customer_current', 'dim_customer_expired', 'fact_sales', 'fact_sales_unknown_customer',
      'fact_sales_null_keys', 'fact_sales_on_expired_versions', 'fact_sales_total',
      'store_7_2026_10_15_sales', 'all_stores_2026_10_15_sales', 'top_store_per_region_2026_10',
      'store_7_running_total_to_2026_10_15', 'products_with_department', 'sales_by_department',
      'dim_product_range', 'product_range_bridge', 'sum_of_range_sales', 'sales_in_any_range'],
  },
  swiftship: {
    source: ['network_areas', 'area_leaves', 'area_max_depth', 'england_descendants',
      'route_groups', 'route_group_members', 'routes_in_two_groups',
      'december_account_type_changes', 'december_city_moves', 'december_name_fixes', 'december_depot_renames',
      'scd2_example_customer_id', 'scd2_example_old_type', 'scd2_example_new_type',
      'scd2_example_old_first_name', 'scd2_example_new_first_name', 'renamed_depot_id', 'renamed_depot_new_name'],
    warehouse: ['calendar', 'dim_depot', 'dim_route', 'dim_customer_first_load', 'dim_customer_after_december',
      'dim_customer_current', 'dim_customer_expired', 'fact_parcels', 'fact_parcels_unknown_customer',
      'fact_parcels_null_keys', 'fact_parcels_on_expired_versions',
      'route_4_2026_09_01_shipments', 'all_routes_2026_09_01_shipments', 'top_route_per_from_depot_2026_09',
      'route_4_running_shipments_to_2026_09_15', 'depots_with_area', 'parcels_by_area',
      'dim_route_group', 'route_group_bridge', 'sum_of_group_parcels', 'parcels_in_any_group'],
  },
} as const;

const KNOWN = {
  freshmart: {
    source: { product_categories: 12, category_leaves: 6, category_max_depth: 3, fresh_food_descendants: 6,
      product_ranges: 5, december_tier_changes: 6, december_city_moves: 2, december_name_fixes: 1, december_store_renames: 1 },
    warehouse: { calendar: 365, dim_store: 41, dim_product: 121, dim_customer_first_load: 501,
      dim_customer_after_december: 509, dim_customer_current: 501, dim_customer_expired: 8, fact_sales: 5790,
      fact_sales_null_keys: 0, products_with_department: 120, dim_product_range: 6 },
  },
  swiftship: {
    source: { network_areas: 19, area_leaves: 12, area_max_depth: 3, england_descendants: 12, route_groups: 4,
      december_account_type_changes: 6, december_city_moves: 2, december_name_fixes: 1, december_depot_renames: 1 },
    warehouse: { calendar: 365, dim_depot: 13, dim_route: 31, dim_customer_first_load: 401,
      dim_customer_after_december: 409, dim_customer_current: 401, dim_customer_expired: 8, fact_parcels: 2746,
      fact_parcels_unknown_customer: 0, fact_parcels_null_keys: 0, depots_with_area: 12, dim_route_group: 5 },
  },
};

// W8, exactly: [id, name, parent] with '' for the root
const FM_CATEGORIES: [string, string, string][] = [
  ['1', 'All products', ''], ['2', 'Fresh food', '1'], ['3', 'Cupboard', '1'], ['4', 'Home', '1'],
  ['5', 'Produce', '2'], ['6', 'Chilled', '2'], ['7', 'Fruit', '5'], ['8', 'Vegetables', '5'],
  ['9', 'Dairy', '6'], ['10', 'Bakery', '2'], ['11', 'Drinks', '3'], ['12', 'Household', '4'],
];
const SS_AREAS: [string, string, string][] = [
  ['1', 'UK network', ''], ['2', 'England', '1'], ['3', 'Scotland', '1'], ['4', 'Wales', '1'],
  ['5', 'North England', '2'], ['6', 'Midlands', '2'], ['7', 'South England', '2'],
  ['8', 'Leeds', '5'], ['9', 'Manchester', '5'], ['10', 'Newcastle', '5'], ['11', 'Sheffield', '5'],
  ['12', 'Birmingham', '6'], ['13', 'Nottingham', '6'],
  ['14', 'Bristol', '7'], ['15', 'London', '7'], ['16', 'Southampton', '7'],
  ['17', 'Glasgow', '3'], ['18', 'Edinburgh', '3'], ['19', 'Cardiff', '4'],
];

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

type Change = { table: string; column: string; value: string; keyColumn: string; key: string };

function statements(path: string): string[] {
  return readFileSync(path, 'utf8').split('\n').filter((l) => l !== '' && !l.startsWith('--'));
}

function changes(path: string): Change[] {
  return statements(path).map((l) => {
    const m = /^UPDATE dbo\.(\w+) SET (\w+) = N'([^']*)' WHERE (\w+) = (\d+);$/.exec(l);
    expect(m, l).not.toBeNull();
    return { table: m![1], column: m![2], value: m![3], keyColumn: m![4], key: m![5] };
  });
}

// cents as integers, so the sums are exact
function cents(quantity: string, unitPrice: string): number {
  const [whole, frac = ''] = unitPrice.split('.');
  return Number(quantity) * (Number(whole) * 100 + Number((frac + '00').slice(0, 2)));
}
const money = (c: number) => `${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

let expected: any;
let tmp: string;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'm09-expected-'));
  expected = existsSync(JSON_PATH) ? JSON.parse(readFileSync(JSON_PATH, 'utf8')) : undefined;
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('m09-expected.json shape', () => {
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

  it('money is a string with 2 places, counts are integers, maps are objects', () => {
    for (const [company, layers] of Object.entries(KEYS)) {
      for (const [layer, keys] of Object.entries(layers)) {
        for (const k of keys) {
          const v = expected[company][layer][k];
          const where = `${company}.${layer}.${k}`;
          if (/_sales$|_total$|^sum_of_range_sales$|^sales_in_any_range$|^store_7_running_total/.test(k) && typeof v === 'string') {
            expect(v, where).toMatch(/^\d+\.\d\d$/);
          } else if (/^(top_|sales_by_|parcels_by_)/.test(k)) {
            expect(typeof v, where).toBe('object');
            expect(Object.keys(v).length, where).toBeGreaterThan(0);
          } else if (/new_name$|_tier$|_type$|first_name$/.test(k)) {
            expect(typeof v, where).toBe('string');
            expect(v.length, where).toBeGreaterThan(0);
          } else {
            expect(Number.isInteger(v), where).toBe(true);
          }
        }
      }
    }
    for (const k of ['fact_sales_total', 'store_7_2026_10_15_sales', 'all_stores_2026_10_15_sales',
      'store_7_running_total_to_2026_10_15', 'sum_of_range_sales', 'sales_in_any_range']) {
      expect(typeof expected.freshmart.warehouse[k], k).toBe('string');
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

  it('bridges hold what W8 asks for', () => {
    expect(expected.freshmart.source.products_in_two_ranges).toBeGreaterThanOrEqual(6);
    expect(expected.swiftship.source.routes_in_two_groups).toBeGreaterThanOrEqual(4);
    expect(expected.freshmart.warehouse.product_range_bridge).toBe(expected.freshmart.source.product_range_members);
    expect(expected.swiftship.warehouse.route_group_bridge).toBe(expected.swiftship.source.route_group_members);
    // the double count L16 shows
    const w = expected.freshmart.warehouse;
    expect(Number(w.sum_of_range_sales)).toBeGreaterThan(Number(w.sales_in_any_range));
    expect(expected.swiftship.warehouse.sum_of_group_parcels).toBeGreaterThan(expected.swiftship.warehouse.parcels_in_any_group);
  });
});

describe('reference data and December scripts', () => {
  it('the tree CSVs equal the W8 rows exactly', () => {
    expect(csv(join(FM, 'product_categories.csv')).map((r) => [r.category_id, r.category_name, r.parent_category_id])).toEqual(FM_CATEGORIES);
    expect(csv(join(SS, 'network_areas.csv')).map((r) => [r.area_id, r.area_name, r.parent_area_id])).toEqual(SS_AREAS);
  });

  it('the leaves are the product categories and the twelve depot cities', () => {
    const leaves = (rows: [string, string, string][]) => {
      const parents = new Set(rows.map((r) => r[2]));
      return rows.filter((r) => !parents.has(r[0])).map((r) => r[1]);
    };
    const categories = new Set(csv(join(FM, 'products.csv')).map((p) => p.category));
    expect(new Set(leaves(FM_CATEGORIES))).toEqual(categories);
    const cities = new Set(csv(join(SS, 'depots.csv')).map((d) => d.city));
    expect(cities.size).toBe(12);
    expect(new Set(leaves(SS_AREAS))).toEqual(cities);
  });

  it('range and group files are shaped as W8 says', () => {
    expect(csv(join(FM, 'product_ranges.csv')).map((r) => r.range_name))
      .toEqual(['Breakfast', 'Lunchbox', 'Healthy choice', 'Baking', 'Cleaning']);
    expect(csv(join(SS, 'route_groups.csv')).map((r) => r.group_name))
      .toEqual(['Night trunk', 'Scotland link', 'Coastal', 'Express corridor']);
    const members = csv(join(FM, 'product_range_members.csv'));
    const perRange = new Map<string, number>();
    for (const m of members) perRange.set(m.range_id, (perRange.get(m.range_id) ?? 0) + 1);
    expect([...perRange.keys()].sort()).toEqual(['1', '2', '3', '4', '5']);
    for (const n of perRange.values()) {
      expect(n).toBeGreaterThanOrEqual(5);
      expect(n).toBeLessThanOrEqual(10);
    }
    const productIds = new Set(csv(join(FM, 'products.csv')).map((p) => p.product_id));
    expect(members.every((m) => productIds.has(m.product_id))).toBe(true);
    expect(new Set(members.map((m) => `${m.range_id}|${m.product_id}`)).size).toBe(members.length);
    const routeIds = new Set(csv(join(SS, 'routes.csv')).map((r) => r.route_id));
    const gm = csv(join(SS, 'route_group_members.csv'));
    expect(gm.every((m) => routeIds.has(m.route_id))).toBe(true);
    expect(new Set(gm.map((m) => m.group_id))).toEqual(new Set(['1', '2', '3', '4']));
  });

  it('each December script is only plain UPDATEs and touches the W7 counts of distinct rows', () => {
    for (const [dir, tier, other] of [[FM, 'loyalty_tier', 'stores'], [SS, 'account_type', 'depots']] as const) {
      const path = join(dir, 'sql', 'increments', 'customers_2026-12-changes.sql');
      const lines = statements(path);
      expect(lines.length).toBe(10);
      for (const l of lines) expect(l, l).toMatch(/^UPDATE dbo\.\w+ SET \w+ = N'[^']*' WHERE \w+ = \d+;$/);
      const cs = changes(path);
      const distinct = (col: string, table = 'customers') => new Set(cs.filter((c) => c.table === table && c.column === col).map((c) => c.key));
      expect(distinct(tier).size).toBe(6);
      expect(distinct('city').size).toBe(2);
      expect(distinct('first_name').size).toBe(1);
      expect(distinct(other === 'stores' ? 'store_name' : 'depot_name', other).size).toBe(1);
      // the 2 movers are not among the 6; the name fix is one of the 6
      expect([...distinct('city')].some((k) => distinct(tier).has(k))).toBe(false);
      expect(distinct(tier).has([...distinct('first_name')][0])).toBe(true);
      // one statement per (table, column, key): running twice changes nothing more
      expect(new Set(cs.map((c) => `${c.table}|${c.column}|${c.key}`)).size).toBe(cs.length);
    }
  });
});

describe('numbers recomputed independently in TypeScript', () => {
  const fmOrders = () => [...csv(join(FM, 'orders.csv')), ...sqlRows(join(FM, 'sql', 'increments', 'orders_2026-11-w1.sql'))];
  const fmLines = () => [...csv(join(FM, 'order_lines.csv')), ...sqlRows(join(FM, 'sql', 'increments', 'order_lines_2026-11-w1.sql'))];
  const ssShipments = () => [...csv(join(SS, 'shipments.csv')), ...sqlRows(join(SS, 'sql', 'increments', 'shipments_2026-11-w1.sql'))];
  const ssParcels = () => [...csv(join(SS, 'parcels.csv')), ...sqlRows(join(SS, 'sql', 'increments', 'parcels_2026-11-w1.sql'))];

  it('FreshMart hierarchy, customers after December, walk-ins', () => {
    const children = (id: string): string[] => FM_CATEGORIES.filter((r) => r[2] === id).flatMap((r) => [r[0], ...children(r[0])]);
    expect(children('2').length).toBe(expected.freshmart.source.fresh_food_descendants);

    const customers = csv(join(FM, 'customers.csv'));
    const cs = changes(join(FM, 'sql', 'increments', 'customers_2026-12-changes.sql')).filter((c) => c.table === 'customers');
    const type2 = new Set(cs.filter((c) => c.column === 'loyalty_tier' || c.column === 'city').map((c) => c.key));
    expect(customers.length + 1 + type2.size).toBe(expected.freshmart.warehouse.dim_customer_after_december);

    const orders = fmOrders();
    const lines = fmLines();
    const walkIn = new Set(orders.filter((o) => o.customer_id === '').map((o) => o.order_id));
    expect(lines.filter((l) => walkIn.has(l.order_id)).length).toBe(expected.freshmart.warehouse.fact_sales_unknown_customer);
    expect(lines.length).toBe(expected.freshmart.warehouse.fact_sales);

    const expiredOrders = new Set(orders.filter((o) => type2.has(o.customer_id)).map((o) => o.order_id));
    expect(lines.filter((l) => expiredOrders.has(l.order_id)).length).toBe(expected.freshmart.warehouse.fact_sales_on_expired_versions);
    expect(money(sum(lines.map((l) => cents(l.quantity, l.unit_price))))).toBe(expected.freshmart.warehouse.fact_sales_total);
  });

  it('FreshMart top store, running total and departments', () => {
    const orders = fmOrders();
    const lines = fmLines();
    const orderById = new Map(orders.map((o) => [o.order_id, o]));
    const stores = csv(join(FM, 'stores.csv'));

    // Scotland, October 2026, RANK 1
    const october = new Map<string, number>();
    for (const l of lines) {
      const o = orderById.get(l.order_id)!;
      if (o.order_ts.startsWith('2026-10')) october.set(o.store_id, (october.get(o.store_id) ?? 0) + cents(l.quantity, l.unit_price));
    }
    const scotland = stores.filter((s) => s.region === 'Scotland');
    const best = Math.max(...scotland.map((s) => october.get(s.store_id) ?? 0));
    const top = scotland.filter((s) => (october.get(s.store_id) ?? 0) === best);
    expect(expected.freshmart.warehouse.top_store_per_region_2026_10.Scotland).toEqual(
      top.map((s) => ({ store_id: Number(s.store_id), store_name: s.store_name, sales: money(best) })),
    );

    const running = sum(lines.filter((l) => {
      const o = orderById.get(l.order_id)!;
      const d = o.order_ts.slice(0, 10);
      return o.store_id === '7' && d >= '2026-10-01' && d <= '2026-10-15';
    }).map((l) => cents(l.quantity, l.unit_price)));
    expect(expected.freshmart.warehouse.store_7_running_total_to_2026_10_15).toBe(money(running));

    // departments: category -> depth-1 ancestor
    const parent = new Map(FM_CATEGORIES.map((r) => [r[0], r[2]]));
    const idByName = new Map(FM_CATEGORIES.map((r) => [r[1], r[0]]));
    const nameById = new Map(FM_CATEGORIES.map((r) => [r[0], r[1]]));
    const department = (categoryName: string) => {
      let id = idByName.get(categoryName)!;
      while (parent.get(id) !== '1') id = parent.get(id)!;
      return nameById.get(id)!;
    };
    const categoryOf = new Map(csv(join(FM, 'products.csv')).map((p) => [p.product_id, p.category]));
    const byDept = new Map<string, number>();
    for (const l of lines) {
      const d = department(categoryOf.get(l.product_id)!);
      byDept.set(d, (byDept.get(d) ?? 0) + cents(l.quantity, l.unit_price));
    }
    expect(Object.fromEntries([...byDept].sort().map(([k, v]) => [k, money(v)]))).toEqual(expected.freshmart.warehouse.sales_by_department);
  });

  it('FreshMart range sales: the sum of ranges double counts, any-range does not', () => {
    const lines = fmLines();
    const members = csv(join(FM, 'product_range_members.csv'));
    const price = (l: Row) => cents(l.quantity, l.unit_price);
    let sumOfRanges = 0;
    for (const range of new Set(members.map((m) => m.range_id))) {
      const ids = new Set(members.filter((m) => m.range_id === range).map((m) => m.product_id));
      sumOfRanges += sum(lines.filter((l) => ids.has(l.product_id)).map(price));
    }
    const any = new Set(members.map((m) => m.product_id));
    expect(expected.freshmart.warehouse.sum_of_range_sales).toBe(money(sumOfRanges));
    expect(expected.freshmart.warehouse.sales_in_any_range).toBe(money(sum(lines.filter((l) => any.has(l.product_id)).map(price))));
    const perProduct = new Map<string, number>();
    for (const m of members) perProduct.set(m.product_id, (perProduct.get(m.product_id) ?? 0) + 1);
    expect([...perProduct.values()].filter((n) => n >= 2).length).toBe(expected.freshmart.source.products_in_two_ranges);
  });

  it('SwiftShip hierarchy, customers, running total and one depot ranking', () => {
    const children = (id: string): string[] => SS_AREAS.filter((r) => r[2] === id).flatMap((r) => [r[0], ...children(r[0])]);
    expect(children('2').length).toBe(expected.swiftship.source.england_descendants);

    const cs = changes(join(SS, 'sql', 'increments', 'customers_2026-12-changes.sql')).filter((c) => c.table === 'customers');
    const type2 = new Set(cs.filter((c) => c.column === 'account_type' || c.column === 'city').map((c) => c.key));
    const customers = csv(join(SS, 'customers.csv'));
    expect(customers.length + 1 + type2.size).toBe(expected.swiftship.warehouse.dim_customer_after_december);

    const shipments = ssShipments();
    const parcels = ssParcels();
    expect(parcels.length).toBe(expected.swiftship.warehouse.fact_parcels);
    const expiredShipments = new Set(shipments.filter((s) => type2.has(s.customer_id)).map((s) => s.shipment_id));
    expect(parcels.filter((p) => expiredShipments.has(p.shipment_id)).length).toBe(expected.swiftship.warehouse.fact_parcels_on_expired_versions);

    expect(shipments.filter((s) => s.route_id === '4' && s.booked_ts.slice(0, 10) >= '2026-09-01' && s.booked_ts.slice(0, 10) <= '2026-09-15').length)
      .toBe(expected.swiftship.warehouse.route_4_running_shipments_to_2026_09_15);

    // routes leaving depot 12, September 2026, RANK 1
    const routes = csv(join(SS, 'routes.csv')).filter((r) => r.from_depot_id === '12');
    const september = (routeId: string) => shipments.filter((s) => s.route_id === routeId && s.booked_ts.startsWith('2026-09')).length;
    const best = Math.max(...routes.map((r) => september(r.route_id)));
    expect(expected.swiftship.warehouse.top_route_per_from_depot_2026_09['12']).toEqual(
      routes.filter((r) => september(r.route_id) === best).map((r) => ({ route_id: Number(r.route_id), shipments: best })),
    );
  });

  it('SwiftShip group parcels and parcels by area', () => {
    const shipments = ssShipments();
    const parcels = ssParcels();
    const routeOf = new Map(shipments.map((s) => [s.shipment_id, s.route_id]));
    const members = csv(join(SS, 'route_group_members.csv'));
    let sumOfGroups = 0;
    for (const group of new Set(members.map((m) => m.group_id))) {
      const ids = new Set(members.filter((m) => m.group_id === group).map((m) => m.route_id));
      sumOfGroups += parcels.filter((p) => ids.has(routeOf.get(p.shipment_id)!)).length;
    }
    const any = new Set(members.map((m) => m.route_id));
    expect(expected.swiftship.warehouse.sum_of_group_parcels).toBe(sumOfGroups);
    expect(expected.swiftship.warehouse.parcels_in_any_group).toBe(parcels.filter((p) => any.has(routeOf.get(p.shipment_id)!)).length);

    const fromDepot = new Map(csv(join(SS, 'routes.csv')).map((r) => [r.route_id, r.from_depot_id]));
    const cityOf = new Map(csv(join(SS, 'depots.csv')).map((d) => [d.depot_id, d.city]));
    const country = (city: string) => {
      const node = SS_AREAS.find((r) => r[1] === city)!;
      let id = node[0];
      while (SS_AREAS.find((r) => r[0] === id)![2] !== '1') id = SS_AREAS.find((r) => r[0] === id)![2];
      return SS_AREAS.find((r) => r[0] === id)![1];
    };
    const byArea: Record<string, number> = {};
    for (const p of parcels) {
      const area = country(cityOf.get(fromDepot.get(routeOf.get(p.shipment_id)!)!)!);
      byArea[area] = (byArea[area] ?? 0) + 1;
    }
    expect(expected.swiftship.warehouse.parcels_by_area).toEqual(Object.fromEntries(Object.entries(byArea).sort()));
  });
});

describe('three layers, one number', () => {
  it('the warehouse numbers equal the M08 gold numbers', () => {
    const m08 = JSON.parse(readFileSync(join(DATASETS, 'm08-expected.json'), 'utf8'));
    expect(expected.freshmart.warehouse.store_7_2026_10_15_sales).toBe(m08.freshmart.gold.store_7_2026_10_15_sales);
    expect(expected.freshmart.warehouse.all_stores_2026_10_15_sales).toBe(m08.freshmart.gold.all_stores_2026_10_15_sales);
    expect(expected.swiftship.warehouse.route_4_2026_09_01_shipments).toBe(m08.swiftship.gold.route_4_2026_09_01_shipments);
    expect(expected.swiftship.warehouse.all_routes_2026_09_01_shipments).toBe(m08.swiftship.gold.all_routes_2026_09_01_shipments);
  });
});

describe('determinism and file hygiene', () => {
  it('a second run of m09_expected.py gives a byte-identical JSON', () => {
    const out = join(tmp, 'm09-expected.json');
    const r = run(SCRIPT, ['--out', out]);
    expect(r.status, r.stderr).toBe(0);
    expect(readFileSync(out).equals(readFileSync(JSON_PATH))).toBe(true);
  });

  it('a second run of the generator gives byte-identical reference and December files', () => {
    const out = join(tmp, 'generated');
    const r = run(GENERATOR, ['--out', out]);
    expect(r.status, r.stderr).toBe(0);
    for (const rel of [
      'freshmart/product_categories.csv', 'freshmart/product_ranges.csv', 'freshmart/product_range_members.csv',
      'swiftship/network_areas.csv', 'swiftship/route_groups.csv', 'swiftship/route_group_members.csv',
      'freshmart/sql/increments/customers_2026-12-changes.sql', 'swiftship/sql/increments/customers_2026-12-changes.sql',
    ]) {
      expect(readFileSync(join(out, rel)).equals(readFileSync(join(DATASETS, rel))), rel).toBe(true);
    }
  });

  it('the JSON is ASCII with LF line endings and a final newline', () => {
    const text = readFileSync(JSON_PATH).toString('latin1');
    expect(/[^\x00-\x7f]/.test(text)).toBe(false);
    expect(text.includes('\r')).toBe(false);
    expect(text.endsWith('}\n')).toBe(true);
  });
});

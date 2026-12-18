import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const GENERATOR = join(DATASETS, 'generate_data.py');
let out: string;

function runGenerator(dir: string) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, [GENERATOR, '--out', dir], { encoding: 'utf8' });
    // the Windows Store "python" stub exits non-zero with no real output
    if (!r.error && (r.status === 0 || (r.stdout ?? '').trim())) return r;
  }
  throw new Error('python not found or generator failed');
}

function listFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    // sql/m12 is made by generate_gen_ai_data.py and m12-expected.json by m12_expected.py (their own tests)
    // sql/m13 is made by generate_security_data.py and m13-expected.json by m13_expected.py (security-data.test.ts, m13-expected.test.ts)
    if (statSync(p).isDirectory()) { if (name !== 'm12' && name !== 'm13') found.push(...listFiles(p)); }
    // m08-expected.json is made by m08_expected.py, not generate_data.py (its own test checks it)
    // m09-expected.json and m10-expected.json likewise (m09_expected.py, m10_expected.py, their own tests)
    // m11-expected.json too (m11_expected.py, its own test)
    // m14-expected.json too (m14_expected.py, m14-expected.test.ts); m15-expected.json (m15_expected.py, m15-expected.test.ts)
    else if (name !== 'generate_data.py' && name !== 'm08-expected.json' && name !== 'm09-expected.json' && name !== 'm10-expected.json' && name !== 'm11-expected.json' && name !== 'm12-expected.json' && name !== 'm13-expected.json' && name !== 'm14-expected.json' && name !== 'm15-expected.json' && name !== 'generate_gen_ai_data.py' && name !== 'generate_security_data.py' && /\.(csv|json|sql)$/.test(name)) found.push(p);
  }
  return found.sort();
}

function csv(root: string, rel: string): Record<string, string>[] {
  const text = readFileSync(join(root, rel), 'utf8');
  const lines = text.split('\n');
  expect(lines[lines.length - 1]).toBe('');
  lines.pop();
  const header = lines[0].split(',');
  return lines.slice(1).map((l) => {
    const cells = l.split(',');
    expect(cells.length).toBe(header.length);
    return Object.fromEntries(header.map((h, i) => [h, cells[i]]));
  });
}

beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'datasets-'));
  const r = runGenerator(out);
  expect(r.status).toBe(0);
});
afterAll(() => rmSync(out, { recursive: true, force: true }));

const SQL_TABLES: Record<string, string[]> = {
  freshmart: ['stores', 'products', 'customers', 'orders', 'order_lines'],
  swiftship: ['depots', 'routes', 'customers', 'shipments', 'parcels'],
};

describe('seed datasets', () => {
  it('generator output equals the committed files byte for byte', () => {
    const committed = listFiles(DATASETS).map((p) => relative(DATASETS, p));
    const generated = listFiles(out).map((p) => relative(out, p));
    expect(generated).toEqual(committed);
    expect(generated.length).toBe(41); // 28 seed files + 4 increment scripts + increments.json + 6 reference CSVs + 2 December scripts
    for (const rel of committed) {
      expect(readFileSync(join(out, rel)).equals(readFileSync(join(DATASETS, rel))), rel).toBe(true);
    }
  });

  it('files are ASCII, LF only, no quotes, and CSV fields have no commas', () => {
    let total = 0;
    for (const p of listFiles(DATASETS)) {
      const bytes = readFileSync(p);
      total += bytes.length;
      const text = bytes.toString('latin1');
      expect(/[^\x00-\x7f]/.test(text), p).toBe(false);
      expect(text.includes('\r'), p).toBe(false);
      if (p.endsWith('.csv')) expect(text.includes('"'), p).toBe(false);
    }
    expect(total).toBeLessThan(1_000_000);
  });

  it('FreshMart row counts, headers and foreign keys', () => {
    const fm = join(DATASETS, 'freshmart');
    const stores = csv(fm, 'stores.csv');
    const products = csv(fm, 'products.csv');
    const customers = csv(fm, 'customers.csv');
    const orders = csv(fm, 'orders.csv');
    const lines = csv(fm, 'order_lines.csv');
    expect(stores.length).toBe(40);
    const set = (rows: Record<string, string>[], k: string) => new Set(rows.map((r) => r[k]));
    expect(set(stores, 'region')).toEqual(new Set(['North', 'Midlands', 'South', 'London', 'Scotland', 'Wales']));
    expect(set(products, 'category')).toEqual(new Set(['Fruit', 'Vegetables', 'Dairy', 'Bakery', 'Drinks', 'Household']));
    expect(set(customers, 'loyalty_tier')).toEqual(new Set(['None', 'Silver', 'Gold']));
    expect(products.length).toBe(120);
    expect(customers.length).toBe(500);
    expect(orders.length).toBe(2000);
    expect(lines.length).toBeGreaterThan(4500);
    expect(lines.length).toBeLessThan(5500);
    expect(Object.keys(stores[0])).toEqual(['store_id', 'store_name', 'city', 'region', 'opened_on']);
    expect(Object.keys(products[0])).toEqual(['product_id', 'product_name', 'category', 'unit_price', 'is_active']);
    expect(Object.keys(customers[0])).toEqual(['customer_id', 'first_name', 'city', 'loyalty_tier', 'joined_on']);
    expect(Object.keys(orders[0])).toEqual(['order_id', 'store_id', 'customer_id', 'order_ts', 'payment_method']);
    expect(Object.keys(lines[0])).toEqual(['order_id', 'line_no', 'product_id', 'quantity', 'unit_price']);
    const ids = (rows: Record<string, string>[], k: string) => new Set(rows.map((r) => r[k]));
    const storeIds = ids(stores, 'store_id');
    const custIds = ids(customers, 'customer_id');
    const prodIds = ids(products, 'product_id');
    const orderIds = ids(orders, 'order_id');
    expect(orders.every((o) => storeIds.has(o.store_id))).toBe(true);
    expect(orders.every((o) => o.customer_id === '' || custIds.has(o.customer_id))).toBe(true);
    expect(orders.some((o) => o.customer_id === '')).toBe(true);
    expect(lines.every((l) => orderIds.has(l.order_id) && prodIds.has(l.product_id))).toBe(true);
    expect(new Set(orders.map((o) => o.payment_method))).toEqual(new Set(['card', 'cash', 'mobile']));
    expect(orders.every((o) => /^2026-(09|10)-\d\dT\d\d:\d\d:\d\d$/.test(o.order_ts))).toBe(true);
  });

  it('FreshMart landing files', () => {
    const fm = join(DATASETS, 'freshmart');
    const prodIds = new Set(csv(fm, 'products.csv').map((p) => p.product_id));
    const dir = join(fm, 'landing', 'supplier_price_lists');
    const names = readdirSync(dir).sort();
    expect(names).toEqual([
      'price_list_SUP-A_2026-11.csv',
      'price_list_SUP-B_2026-11.csv',
      'price_list_SUP-C_2026-11.csv',
    ]);
    for (const n of names) {
      const rows = csv(dir, n);
      expect(Object.keys(rows[0])).toEqual(['supplier_code', 'product_id', 'cost_price', 'valid_from']);
      expect(rows.every((r) => prodIds.has(r.product_id))).toBe(true);
      const keys = rows.map((r) => r.supplier_code + '|' + r.product_id + '|' + r.cost_price + '|' + r.valid_from);
      expect(keys.length - new Set(keys).size).toBe(2);
      expect(rows.some((r) => /^\d\d\/\d\d\/\d{4}$/.test(r.valid_from))).toBe(true);
      expect(rows.some((r) => /^\d{4}-\d\d-\d\d$/.test(r.valid_from))).toBe(true);
    }
    const promos = JSON.parse(readFileSync(join(fm, 'landing', 'promotions', 'promotions_2026-11.json'), 'utf8'));
    expect(Array.isArray(promos)).toBe(true);
    expect(Object.keys(promos[0])).toEqual(['promotion_id', 'product_id', 'discount_pct', 'starts_on', 'ends_on']);
    expect(promos.every((p: { product_id: number }) => prodIds.has(String(p.product_id)))).toBe(true);
  });

  it('SwiftShip row counts, headers and foreign keys', () => {
    const ss = join(DATASETS, 'swiftship');
    const depots = csv(ss, 'depots.csv');
    const routes = csv(ss, 'routes.csv');
    const customers = csv(ss, 'customers.csv');
    const shipments = csv(ss, 'shipments.csv');
    const parcels = csv(ss, 'parcels.csv');
    expect(depots.length).toBe(12);
    expect(routes.length).toBe(30);
    expect(customers.length).toBe(400);
    expect(shipments.length).toBe(1500);
    expect(parcels.length).toBeGreaterThan(2250);
    expect(parcels.length).toBeLessThan(2750);
    expect(Object.keys(depots[0])).toEqual(['depot_id', 'depot_name', 'city', 'opened_on']);
    expect(Object.keys(routes[0])).toEqual(['route_id', 'from_depot_id', 'to_depot_id', 'distance_km']);
    expect(Object.keys(customers[0])).toEqual(['customer_id', 'first_name', 'city', 'account_type', 'joined_on']);
    expect(Object.keys(shipments[0])).toEqual(['shipment_id', 'customer_id', 'route_id', 'booked_ts', 'promised_date', 'delivered_ts', 'status']);
    expect(Object.keys(parcels[0])).toEqual(['parcel_id', 'shipment_id', 'weight_kg', 'length_cm', 'width_cm', 'height_cm']);
    const ids = (rows: Record<string, string>[], k: string) => new Set(rows.map((r) => r[k]));
    const depotIds = ids(depots, 'depot_id');
    expect(routes.every((r) => depotIds.has(r.from_depot_id) && depotIds.has(r.to_depot_id))).toBe(true);
    expect(routes.every((r) => r.from_depot_id !== r.to_depot_id)).toBe(true);
    const custIds = ids(customers, 'customer_id');
    const routeIds = ids(routes, 'route_id');
    const shipIds = ids(shipments, 'shipment_id');
    expect(shipments.every((s) => custIds.has(s.customer_id) && routeIds.has(s.route_id))).toBe(true);
    expect(parcels.every((p) => shipIds.has(p.shipment_id))).toBe(true);
    expect(new Set(shipments.map((s) => s.status))).toEqual(new Set(['booked', 'in_transit', 'delivered', 'failed']));
    expect(shipments.every((s) => (s.status === 'delivered') === (s.delivered_ts !== ''))).toBe(true);
    const delivered = shipments.filter((s) => s.status === 'delivered');
    const late = delivered.filter((s) => s.delivered_ts.slice(0, 10) > s.promised_date);
    expect(late.length).toBeGreaterThan(0);
    expect(late.length).toBeLessThan(delivered.length);
    expect(new Set(customers.map((c) => c.account_type))).toEqual(new Set(['personal', 'business']));
  });

  it('SwiftShip landing files', () => {
    const ss = join(DATASETS, 'swiftship');
    const dir = join(ss, 'landing', 'rate_cards');
    const names = readdirSync(dir).sort();
    expect(names).toEqual([
      'rate_card_CAR-A_2026-11.csv',
      'rate_card_CAR-B_2026-11.csv',
      'rate_card_CAR-C_2026-11.csv',
    ]);
    for (const n of names) {
      const rows = csv(dir, n);
      expect(Object.keys(rows[0])).toEqual(['carrier_code', 'max_weight_kg', 'price_gbp', 'valid_from']);
      const keys = rows.map((r) => Object.values(r).join('|'));
      expect(keys.length - new Set(keys).size).toBe(2);
      expect(rows.some((r) => /^\d\d\/\d\d\/\d{4}$/.test(r.valid_from))).toBe(true);
      expect(rows.some((r) => /^\d{4}-\d\d-\d\d$/.test(r.valid_from))).toBe(true);
    }
    const fuel = JSON.parse(readFileSync(join(ss, 'landing', 'fuel_surcharges', 'fuel_surcharges_2026-11.json'), 'utf8'));
    expect(Object.keys(fuel[0])).toEqual(['week_starting', 'surcharge_pct']);
  });

  it('SQL insert scripts match the CSV tables', () => {
    for (const [company, tables] of Object.entries(SQL_TABLES)) {
      const root = join(DATASETS, company);
      expect(readdirSync(join(root, 'sql')).filter((n) => n.endsWith('.sql')).sort()).toEqual(tables.map((t) => `${t}.sql`).sort());
      for (const table of tables) {
        const rows = csv(root, `${table}.csv`);
        const header = Object.keys(rows[0]);
        const text = readFileSync(join(root, 'sql', `${table}.sql`), 'utf8');
        const lines = text.split('\n');
        expect(lines[0]).toBe(`-- Generated by generate_data.py from ${table}.csv. Do not edit by hand.`);
        expect(lines[1]).toBe('SET NOCOUNT ON;');
        const insert = `INSERT INTO dbo.${table} (${header.join(', ')}) VALUES`;
        const valueRows = lines.filter((l) => l.startsWith('('));
        expect(valueRows.length, table).toBe(rows.length);
        const inserts = lines.filter((l) => l.startsWith('INSERT'));
        expect(inserts.every((l) => l === insert), table).toBe(true);
        expect(inserts.length, table).toBe(Math.ceil(rows.length / 1000));
        // each statement: at most 1,000 rows, rows end with "," except the last, which ends with ";"
        let count = 0;
        for (const l of lines) {
          if (l.startsWith('INSERT')) count = 0;
          else if (l.startsWith('(')) {
            count++;
            expect(count, table).toBeLessThanOrEqual(1000);
          }
        }
        const endings = valueRows.map((l) => l.slice(-1));
        expect(endings.filter((c) => c === ';').length, table).toBe(inserts.length);
        // values: blank -> NULL, numbers bare, text as N'...'
        const first = valueRows[0];
        const expectedFirst = header.map((h) => (rows[0][h] === '' ? 'NULL' : /^-?\d+(\.\d+)?$/.test(rows[0][h]) && !/(_on|_ts|_date|name|city|region|category|tier|method|status|type)$/.test(h) ? rows[0][h] : `N'${rows[0][h]}'`));
        expect(first.slice(0, -1)).toBe(`(${expectedFirst.join(', ')})`);
      }
    }
    // blank customer_id becomes NULL; text with a quote would be doubled
    const orders = readFileSync(join(DATASETS, 'freshmart', 'sql', 'orders.sql'), 'utf8');
    expect(orders).toMatch(/, NULL, N'2026-/);
    const delivered = readFileSync(join(DATASETS, 'swiftship', 'sql', 'shipments.sql'), 'utf8');
    expect(delivered).toMatch(/, NULL, N'(booked|in_transit|failed)'/);
    const products = readFileSync(join(DATASETS, 'freshmart', 'sql', 'products.sql'), 'utf8');
    expect(products).toMatch(/^\(1, N'[^']+', N'Fruit', \d+\.\d\d, [01]\),$/m);
  });

  it('November week-1 increment: files, counts, ids, timestamps and keys', () => {
    const parse = (company: string, table: string) => {
      const text = readFileSync(join(DATASETS, company, 'sql', 'increments', `${table}_2026-11-w1.sql`), 'utf8');
      const lines = text.split('\n');
      expect(lines[1]).toBe('SET NOCOUNT ON;');
      const insert = lines.find((l) => l.startsWith('INSERT'))!;
      const cols = /\(([^)]*)\)/.exec(insert)![1].split(', ');
      expect(lines.filter((l) => l.startsWith('INSERT')).length).toBe(Math.ceil(lines.filter((l) => l.startsWith('(')).length / 1000));
      return lines.filter((l) => l.startsWith('(')).map((l) => {
        const cells = l.slice(1, -2).split(', ').map((c) => (c === 'NULL' ? '' : c.replace(/^N'|'$/g, '')));
        expect(cells.length).toBe(cols.length);
        return Object.fromEntries(cols.map((c, i) => [c, cells[i]]));
      });
    };
    const inc = JSON.parse(readFileSync(join(DATASETS, 'increments.json'), 'utf8'));
    const orders = parse('freshmart', 'orders');
    const lines = parse('freshmart', 'order_lines');
    const shipments = parse('swiftship', 'shipments');
    const parcels = parse('swiftship', 'parcels');
    expect(inc).toEqual({
      freshmart: { orders: orders.length, order_lines: lines.length },
      swiftship: { shipments: shipments.length, parcels: parcels.length },
    });
    expect(Object.keys(orders[0])).toEqual(['order_id', 'store_id', 'customer_id', 'order_ts', 'payment_method']);
    expect(Object.keys(lines[0])).toEqual(['order_id', 'line_no', 'product_id', 'quantity', 'unit_price']);
    expect(Object.keys(shipments[0])).toEqual(['shipment_id', 'customer_id', 'route_id', 'booked_ts', 'promised_date', 'delivered_ts', 'status']);
    expect(Object.keys(parcels[0])).toEqual(['parcel_id', 'shipment_id', 'weight_kg', 'length_cm', 'width_cm', 'height_cm']);
    expect(orders.length).toBeGreaterThanOrEqual(150);
    expect(shipments.length).toBeGreaterThanOrEqual(100);
    // contiguous ids
    expect(orders.map((o) => Number(o.order_id))).toEqual(orders.map((_, i) => 2001 + i));
    expect(shipments.map((s) => Number(s.shipment_id))).toEqual(shipments.map((_, i) => 1501 + i));
    expect(parcels.map((p) => Number(p.parcel_id))).toEqual(parcels.map((_, i) => parseInt(parcels[0].parcel_id) + i));
    // timestamps in week 1 and after every existing row
    const lastExisting = (rows: Record<string, string>[], k: string) => rows.map((r) => r[k]).sort().pop()!;
    const lastOrder = lastExisting(csv(join(DATASETS, 'freshmart'), 'orders.csv'), 'order_ts');
    const lastBooked = lastExisting(csv(join(DATASETS, 'swiftship'), 'shipments.csv'), 'booked_ts');
    const inWeek = (t: string) => t >= '2026-11-01T00:00:00' && t <= '2026-11-07T23:59:59';
    for (const o of orders) {
      expect(inWeek(o.order_ts), o.order_ts).toBe(true);
      expect(o.order_ts > lastOrder).toBe(true);
    }
    for (const s of shipments) {
      expect(inWeek(s.booked_ts), s.booked_ts).toBe(true);
      expect(s.booked_ts > lastBooked).toBe(true);
      expect((s.status === 'delivered') === (s.delivered_ts !== '')).toBe(true);
      if (s.delivered_ts) expect(inWeek(s.delivered_ts) && s.delivered_ts > s.booked_ts).toBe(true);
    }
    // keys
    const fm = join(DATASETS, 'freshmart');
    const ss = join(DATASETS, 'swiftship');
    const ids = (rows: Record<string, string>[], k: string) => new Set(rows.map((r) => r[k]));
    const storeIds = ids(csv(fm, 'stores.csv'), 'store_id');
    const prodIds = ids(csv(fm, 'products.csv'), 'product_id');
    const fmCust = ids(csv(fm, 'customers.csv'), 'customer_id');
    const ssCust = ids(csv(ss, 'customers.csv'), 'customer_id');
    const routeIds = ids(csv(ss, 'routes.csv'), 'route_id');
    expect(orders.every((o) => storeIds.has(o.store_id) && (o.customer_id === '' || fmCust.has(o.customer_id)))).toBe(true);
    const walkIn = orders.filter((o) => o.customer_id === '').length / orders.length;
    expect(walkIn).toBeGreaterThan(0.2);
    expect(walkIn).toBeLessThan(0.4);
    expect(shipments.every((s) => ssCust.has(s.customer_id) && routeIds.has(s.route_id))).toBe(true);
    const orderIds = ids(orders, 'order_id');
    expect(lines.every((l) => orderIds.has(l.order_id) && prodIds.has(l.product_id))).toBe(true);
    expect(orderIds.size).toBe([...ids(lines, 'order_id')].length);
    const shipIds = ids(shipments, 'shipment_id');
    expect(parcels.every((p) => shipIds.has(p.shipment_id))).toBe(true);
    expect(shipIds.size).toBe(ids(parcels, 'shipment_id').size);
  });

  it('SQL scripts are not made from landing files', () => {
    for (const company of Object.keys(SQL_TABLES)) {
      expect(readdirSync(join(DATASETS, company, 'sql')).some((n) => /price_list|rate_card|promotions|fuel/.test(n))).toBe(false);
    }
  });
});

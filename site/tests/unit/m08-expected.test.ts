import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// m08-expected.json is the single source of every number the M08 lessons quote.
// This test checks its shape, the numbers the plan already knows, and recomputes
// a sample of the rest in TypeScript, independently of m08_expected.py.

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const SCRIPT = join(DATASETS, 'm08_expected.py');
const JSON_PATH = join(DATASETS, 'm08-expected.json');
const FM = join(DATASETS, 'freshmart');
const SS = join(DATASETS, 'swiftship');

type Row = Record<string, string>;

const KEYS = {
  freshmart: {
    bronze: ['orders', 'order_lines', 'order_lines_without_november', 'products', 'stores', 'customers', 'supplier_price_lists', 'promotions'],
    profile: ['price_list_duplicate_rows', 'price_list_ddmm_dates', 'walk_in_orders_to_oct', 'walk_in_orders'],
    silver: ['supplier_prices', 'supplier_prices_null_dates', 'orders_to_oct', 'order_lines_to_oct',
      'merge_orders_inserted', 'merge_orders_updated', 'merge_order_lines_inserted',
      'orders', 'order_lines', 'sales_lines',
      'sales_lines_walk_in', 'sales_lines_walk_in_with_name', 'sales_lines_member', 'sales_lines_member_with_name',
      'promotions', 'promotions_with_product_name', 'promotion_days'],
    gold: ['daily_store_sales', 'daily_store_sales_partitions', 'store_7_2026_10_15_sales',
      'all_stores_2026_10_15_sales', 'product_promo_sales', 'product_promo_sales_on_promotion'],
  },
  swiftship: {
    bronze: ['shipments', 'parcels', 'parcels_without_november', 'routes', 'depots', 'customers', 'rate_cards', 'fuel_surcharges'],
    profile: ['rate_card_duplicate_rows', 'rate_card_ddmm_dates', 'not_delivered'],
    silver: ['rate_cards', 'rate_cards_null_dates', 'shipments_to_oct', 'parcels_to_oct',
      'merge_shipments_inserted', 'merge_shipments_updated', 'merge_parcels_inserted',
      'parcel_shipments', 'parcel_shipments_without_name', 'fuel_surcharges', 'fuel_surcharges_distinct_weeks', 'surcharge_days'],
    gold: ['daily_route_shipments', 'daily_route_shipments_partitions', 'route_4_2026_09_01_shipments',
      'all_routes_2026_09_01_shipments', 'parcel_surcharges', 'parcels_without_surcharge'],
  },
} as const;

const KNOWN = {
  freshmart: {
    bronze: { orders: 2200, order_lines: 5790, order_lines_without_november: 5269, supplier_price_lists: 126, promotions: 30 },
    profile: { price_list_duplicate_rows: 6 },
    silver: { supplier_prices: 120, orders_to_oct: 2000, order_lines_to_oct: 5269, merge_orders_inserted: 200,
      merge_orders_updated: 0, merge_order_lines_inserted: 521, orders: 2200, order_lines: 5790, sales_lines: 5790,
      sales_lines_walk_in: 1810, sales_lines_walk_in_with_name: 0, sales_lines_member: 3980, sales_lines_member_with_name: 3980,
      promotions: 30, promotions_with_product_name: 30 },
    gold: { daily_store_sales_partitions: 3 },
  },
  swiftship: {
    bronze: { shipments: 1650, parcels: 2746, parcels_without_november: 2491, rate_cards: 42, fuel_surcharges: 9 },
    profile: { rate_card_duplicate_rows: 6 },
    silver: { rate_cards: 36, shipments_to_oct: 1500, parcels_to_oct: 2491, merge_shipments_inserted: 150,
      merge_shipments_updated: 0, merge_parcels_inserted: 255, parcel_shipments: 2746, parcel_shipments_without_name: 0, fuel_surcharges: 9, fuel_surcharges_distinct_weeks: 9, surcharge_days: 63 },
    gold: { daily_route_shipments_partitions: 3, parcel_surcharges: 2746 },
  },
};

function runScript(out: string) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-I', SCRIPT, '--out', out], { encoding: 'utf8' });
    // the Windows Store "python" stub exits non-zero with no real output
    if (!r.error && (r.status === 0 || (r.stdout ?? '').trim() || (r.stderr ?? '').trim())) return r;
  }
  throw new Error('python not found');
}

function csv(path: string): Row[] {
  const lines = readFileSync(path, 'utf8').split('\n');
  lines.pop();
  const header = lines[0].split(',');
  return lines.slice(1).map((l) => {
    const cells = l.split(',');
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

function landingCsvs(dir: string): Row[] {
  return readdirSync(dir).sort().flatMap((n) => csv(join(dir, n)));
}

const dupRows = (rows: Row[]) => rows.length - new Set(rows.map((r) => Object.values(r).join('|'))).size;

// cents as integers, so the sum is exact; round half-up at the end
function centsOf(quantity: string, unitPrice: string): number {
  const [whole, frac = ''] = unitPrice.split('.');
  return Number(quantity) * (Number(whole) * 100 + Number((frac + '00').slice(0, 2)));
}
const money = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;

let expected: any;
let tmp: string;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'm08-expected-'));
  expected = existsSync(JSON_PATH) ? JSON.parse(readFileSync(JSON_PATH, 'utf8')) : undefined;
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('m08-expected.json', () => {
  it('exists and has exactly the planned keys, all numbers or money strings', () => {
    expect(existsSync(JSON_PATH)).toBe(true);
    expect(Object.keys(expected)).toEqual(['freshmart', 'swiftship']);
    for (const [company, layers] of Object.entries(KEYS)) {
      expect(Object.keys(expected[company])).toEqual(Object.keys(layers));
      for (const [layer, keys] of Object.entries(layers)) {
        expect(Object.keys(expected[company][layer]), `${company}.${layer}`).toEqual([...keys]);
        for (const k of keys) {
          const v = expected[company][layer][k];
          if (k.endsWith('_sales') && typeof v === 'string') expect(v, k).toMatch(/^\d+\.\d\d$/);
          else expect(Number.isInteger(v), `${company}.${layer}.${k}`).toBe(true);
        }
      }
    }
    expect(typeof expected.freshmart.gold.store_7_2026_10_15_sales).toBe('string');
    expect(typeof expected.freshmart.gold.all_stores_2026_10_15_sales).toBe('string');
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

  it('FreshMart sample numbers recomputed independently', () => {
    const prices = landingCsvs(join(FM, 'landing', 'supplier_price_lists'));
    expect(expected.freshmart.profile.price_list_duplicate_rows).toBe(dupRows(prices));

    const ordersToOct = csv(join(FM, 'orders.csv'));
    expect(expected.freshmart.profile.walk_in_orders_to_oct).toBe(ordersToOct.filter((o) => o.customer_id === '').length);

    const promos: { starts_on: string; ends_on: string }[] = JSON.parse(
      readFileSync(join(FM, 'landing', 'promotions', 'promotions_2026-11.json'), 'utf8'),
    );
    const day = 86_400_000;
    const promoDays = promos.reduce((s, p) => s + (Date.parse(p.ends_on) - Date.parse(p.starts_on)) / day + 1, 0);
    expect(expected.freshmart.silver.promotion_days).toBe(promoDays);

    const orders = [...ordersToOct, ...sqlRows(join(FM, 'sql', 'increments', 'orders_2026-11-w1.sql'))];
    const lines = [...csv(join(FM, 'order_lines.csv')), ...sqlRows(join(FM, 'sql', 'increments', 'order_lines_2026-11-w1.sql'))];
    expect(orders.length).toBe(2200);
    expect(expected.freshmart.gold.daily_store_sales).toBe(new Set(orders.map((o) => `${o.store_id}|${o.order_ts.slice(0, 10)}`)).size);

    const store7 = new Set(orders.filter((o) => o.store_id === '7' && o.order_ts.startsWith('2026-10-15')).map((o) => o.order_id));
    const cents = lines.filter((l) => store7.has(l.order_id)).reduce((s, l) => s + centsOf(l.quantity, l.unit_price), 0);
    expect(expected.freshmart.gold.store_7_2026_10_15_sales).toBe(money(cents));
  });

  it('SwiftShip sample numbers recomputed independently', () => {
    const cards = landingCsvs(join(SS, 'landing', 'rate_cards'));
    expect(expected.swiftship.profile.rate_card_duplicate_rows).toBe(dupRows(cards));

    const shipments = [...csv(join(SS, 'shipments.csv')), ...sqlRows(join(SS, 'sql', 'increments', 'shipments_2026-11-w1.sql'))];
    const parcels = [...csv(join(SS, 'parcels.csv')), ...sqlRows(join(SS, 'sql', 'increments', 'parcels_2026-11-w1.sql'))];
    expect(shipments.length).toBe(1650);
    expect(expected.swiftship.gold.route_4_2026_09_01_shipments).toBe(
      shipments.filter((s) => s.route_id === '4' && s.booked_ts.startsWith('2026-09-01')).length,
    );

    const fuel: { week_starting: string }[] = JSON.parse(
      readFileSync(join(SS, 'landing', 'fuel_surcharges', 'fuel_surcharges_2026-11.json'), 'utf8'),
    );
    const firstWeek = fuel.map((f) => f.week_starting).sort()[0];
    const booked = new Map(shipments.map((s) => [s.shipment_id, s.booked_ts.slice(0, 10)]));
    expect(expected.swiftship.gold.parcels_without_surcharge).toBe(
      parcels.filter((p) => booked.get(p.shipment_id)! < firstWeek).length,
    );
  });

  it('a second run of the script gives a byte-identical JSON', () => {
    const out = join(tmp, 'm08-expected.json');
    const r = runScript(out);
    expect(r.status, r.stderr).toBe(0);
    expect(readFileSync(out).equals(readFileSync(JSON_PATH))).toBe(true);
  });

  it('is ASCII with LF line endings and a final newline', () => {
    const text = readFileSync(JSON_PATH).toString('latin1');
    expect(/[^\x00-\x7f]/.test(text)).toBe(false);
    expect(text.includes('\r')).toBe(false);
    expect(text.endsWith('}\n')).toBe(true);
  });
});

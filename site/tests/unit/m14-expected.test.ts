import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// m14-expected.json is the single source of every number the M14 (CI/CD) lessons quote.
// The counts are the reference data that the M05 post-deployment scripts load, so they are the same
// in the dev, test and prod databases. This test recounts them in TypeScript.

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const SCRIPT = join(DATASETS, 'm14_expected.py');
const JSON_PATH = join(DATASETS, 'm14-expected.json');
const REFERENCE = join(__dirname, '..', '..', '..', 'evaluation', 'reference');

/** The rows of one MERGE in a post-deployment script, as objects keyed by the `AS s (...)` column list. */
function mergeRows(company: string, table: string): Record<string, string>[] {
  const text = readFileSync(join(REFERENCE, company, 'm05-source-db', 'Scripts', 'PostDeployment.sql'), 'utf8').replace(/\r\n/g, '\n');
  const m = new RegExp(`^MERGE dbo\\.${table} AS t\\nUSING \\(VALUES\\n([\\s\\S]*?)\\n\\) AS s \\(([^)]*)\\)`, 'm').exec(text);
  if (!m) throw new Error(`no MERGE for ${company} dbo.${table}`);
  const columns = m[2].split(', ');
  return m[1].split('\n').map((line) => {
    const cells = line.trim().replace(/,$/, '').slice(1, -1).split(', ');
    expect(cells.length, line).toBe(columns.length);
    return Object.fromEntries(columns.map((c, i) => [c, cells[i]]));
  });
}

function python(args: string[]) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-B', ...args], { encoding: 'utf8' });
    if (!r.error && r.status === 0) return;
  }
  throw new Error(`python failed: ${args.join(' ')}`);
}

let tmp: string;
let expected: any;
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'm14-'));
  expected = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('m14-expected.json', () => {
  it('is rebuilt byte for byte by m14_expected.py', () => {
    const out = join(tmp, 'again.json');
    python([SCRIPT, '--out', out]);
    expect(readFileSync(out).equals(readFileSync(JSON_PATH))).toBe(true);
  });

  it('has exactly the planned keys', () => {
    expect(Object.keys(expected)).toEqual(['freshmart', 'swiftship']);
    const fm = expected.freshmart;
    expect(Object.keys(fm)).toEqual(['reference', 'place_order', 'target']);
    expect(Object.keys(fm.reference)).toEqual(['stores', 'products', 'active_products']);
    expect(Object.keys(fm.place_order)).toEqual(['store_id', 'product_id', 'quantity']);
    expect(Object.keys(fm.target)).toEqual(['store_id', 'target_month', 'sales_target']);
    const ss = expected.swiftship;
    expect(Object.keys(ss)).toEqual(['reference', 'book_shipment', 'target']);
    expect(Object.keys(ss.reference)).toEqual(['depots', 'routes', 'network_areas', 'route_groups', 'route_group_members']);
    expect(Object.keys(ss.book_shipment)).toEqual(['customer_id', 'route_id', 'promised_date', 'weight_kg', 'length_cm', 'width_cm', 'height_cm']);
    expect(Object.keys(ss.target)).toEqual(['depot_id', 'target_month', 'parcels_target']);
  });

  it('FreshMart: counts equal the post-deployment rows', () => {
    const products = mergeRows('freshmart', 'products');
    expect(expected.freshmart.reference).toEqual({
      stores: mergeRows('freshmart', 'stores').length,
      products: products.length,
      active_products: products.filter((p) => p.is_active === '1').length,
    });
    expect(expected.freshmart.reference.active_products).toBeLessThan(expected.freshmart.reference.products);
  });

  it('FreshMart: the unit test inputs exist in the reference data', () => {
    const { place_order, target } = expected.freshmart;
    expect(place_order).toEqual({ store_id: 26, product_id: 10, quantity: 2 });
    expect(target).toEqual({ store_id: 1, target_month: '2027-01-01', sales_target: 50000 });
    const stores = new Set(mergeRows('freshmart', 'stores').map((s) => Number(s.store_id)));
    expect(stores.has(place_order.store_id)).toBe(true);
    expect(stores.has(target.store_id)).toBe(true);
    const product = mergeRows('freshmart', 'products').find((p) => Number(p.product_id) === place_order.product_id);
    expect(product?.is_active).toBe('1');
  });

  it('SwiftShip: counts equal the post-deployment rows', () => {
    const tables = ['depots', 'routes', 'network_areas', 'route_groups', 'route_group_members'];
    expect(expected.swiftship.reference).toEqual(Object.fromEntries(tables.map((t) => [t, mergeRows('swiftship', t).length])));
  });

  it('SwiftShip: the unit test inputs fit the reference data', () => {
    const { book_shipment, target } = expected.swiftship;
    expect(mergeRows('swiftship', 'routes').some((r) => Number(r.route_id) === book_shipment.route_id)).toBe(true);
    expect(mergeRows('swiftship', 'depots').some((d) => Number(d.depot_id) === target.depot_id)).toBe(true);
    // customers are not reference data: the id is the first row of the generated customer inserts
    expect(readFileSync(join(DATASETS, 'swiftship', 'customers.csv'), 'utf8').split('\n')[1].split(',')[0]).toBe(String(book_shipment.customer_id));
    for (const k of ['weight_kg', 'length_cm', 'width_cm', 'height_cm']) expect(book_shipment[k]).toBeGreaterThan(0);
    expect(target.target_month).toMatch(/^\d{4}-\d\d-01$/);
    expect(Number.isInteger(target.parcels_target)).toBe(true);
  });
});

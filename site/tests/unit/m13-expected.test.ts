import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// m13-expected.json is the single source of every number the M13 (security) lessons quote.
// This test checks its shape and recomputes the region and area counts, masks and examples in TypeScript.

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const SCRIPT = join(DATASETS, 'm13_expected.py');
const JSON_PATH = join(DATASETS, 'm13-expected.json');
const REFERENCE = join(__dirname, '..', '..', '..', 'evaluation', 'reference');

function csv(rel: string): Record<string, string>[] {
  const lines = readFileSync(join(DATASETS, rel), 'utf8').trim().split('\n');
  const header = lines[0].split(',');
  return lines.slice(1).map((l) => {
    const cells = l.split(',');
    return Object.fromEntries(header.map((h, i) => [h, cells[i]]));
  });
}

/** Value rows of a generated INSERT script (one tuple per line), as arrays of strings. */
function sqlRows(rel: string): string[][] {
  return readFileSync(join(DATASETS, rel), 'utf8').split('\n').filter((l) => l.startsWith('(')).map((l) =>
    l.slice(1, -2).split(', ').map((c) => (c === 'NULL' ? '' : c.replace(/^N'|'$/g, ''))));
}

function python(args: string[]) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-B', ...args], { encoding: 'utf8' });
    if (!r.error && r.status === 0) return;
  }
  throw new Error(`python failed: ${args.join(' ')}`);
}

const cents = (s: string) => Math.round(Number(s) * 100);
const money = (c: number) => (c / 100).toFixed(2);

let tmp: string;
let expected: any;
let m10: any;
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'm13-'));
  expected = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
  m10 = JSON.parse(readFileSync(join(DATASETS, 'm10-expected.json'), 'utf8'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('m13-expected.json', () => {
  it('is rebuilt byte for byte by m13_expected.py', () => {
    const out = join(tmp, 'again.json');
    python([SCRIPT, '--out', out]);
    expect(readFileSync(out).equals(readFileSync(JSON_PATH))).toBe(true);
  });

  it('has exactly the planned keys', () => {
    expect(Object.keys(expected)).toEqual(['freshmart', 'swiftship']);
    const fm = expected.freshmart;
    expect(Object.keys(fm)).toEqual(['test_region', 'stores_in_region', 'warehouse', 'mask_example', 'onelake', 'model', 'contacts', 'encryption']);
    expect(Object.keys(fm.warehouse)).toEqual(['fact_rows_all', 'fact_rows_region', 'sales_region', 'product_columns_visible']);
    expect(Object.keys(fm.mask_example)).toEqual(['customer_id', 'first_name', 'masked']);
    expect(Object.keys(fm.onelake)).toEqual(['table', 'rows_region', 'folder_shown', 'folder_hidden', 'files_shown']);
    expect(Object.keys(fm.model)).toEqual(['sales_region']);
    expect(Object.keys(fm.contacts)).toEqual(['rows', 'example']);
    expect(Object.keys(fm.contacts.example)).toEqual(['customer_id', 'email', 'masked_email', 'phone', 'masked_phone']);
    expect(Object.keys(fm.encryption)).toEqual(['member_numbers']);
    const ss = expected.swiftship;
    expect(Object.keys(ss)).toEqual(['test_area', 'depots_in_area', 'warehouse', 'mask_example', 'onelake', 'model', 'contacts', 'encryption']);
    expect(Object.keys(ss.warehouse)).toEqual(['fact_rows_all', 'fact_rows_area', 'parcels_area', 'customer_columns_visible']);
    expect(Object.keys(ss.mask_example)).toEqual(['customer_id', 'city', 'masked']);
    expect(Object.keys(ss.onelake)).toEqual(['table', 'rows_area', 'folder_shown', 'folder_hidden', 'files_shown']);
    expect(Object.keys(ss.model)).toEqual(['parcels_area']);
    expect(Object.keys(ss.contacts)).toEqual(['rows', 'example']);
    expect(Object.keys(ss.contacts.example)).toEqual(['customer_id', 'email', 'masked_email', 'phone', 'masked_phone']);
    expect(Object.keys(ss.encryption)).toEqual(['member_numbers']);
  });

  it('FreshMart: region counts equal M10 and a recount from the files', () => {
    const fm = expected.freshmart;
    expect(fm.test_region).toBe('North');
    const stores = csv('freshmart/stores.csv');
    const northStores = new Set(stores.filter((s) => s.region === 'North').map((s) => s.store_id));
    expect(fm.stores_in_region).toBe(northStores.size);
    const orders = [...csv('freshmart/orders.csv').map((o) => [o.order_id, o.store_id]), ...sqlRows('freshmart/sql/increments/orders_2026-11-w1.sql').map((r) => [r[0], r[1]])];
    const storeOf = new Map(orders.map(([o, s]) => [o, s]));
    const lines = [...csv('freshmart/order_lines.csv').map((l) => [l.order_id, l.quantity, l.unit_price]), ...sqlRows('freshmart/sql/increments/order_lines_2026-11-w1.sql').map((r) => [r[0], r[2 + 1], r[4]])];
    const mine = lines.filter(([o]) => northStores.has(storeOf.get(o)!));
    const sum = mine.reduce((t, [, q, p]) => t + Number(q) * cents(p), 0);
    expect(fm.warehouse.fact_rows_all).toBe(lines.length);
    expect(fm.warehouse.fact_rows_all).toBe(m10.freshmart.measures.order_lines);
    expect(fm.warehouse.fact_rows_region).toBe(mine.length);
    expect(fm.warehouse.sales_region).toBe(money(sum));
    expect(fm.warehouse.sales_region).toBe(m10.freshmart.measures.sales_by_region.North);
    expect(fm.model.sales_region).toBe(fm.warehouse.sales_region);
    expect(fm.onelake).toMatchObject({ table: 'silver.sales_lines', rows_region: mine.length, folder_shown: 'promotions', folder_hidden: 'supplier_price_lists' });
    expect(fm.onelake.files_shown).toBe(readdirSync(join(DATASETS, 'freshmart', 'landing', 'promotions')).length);
  });

  it('FreshMart: column count, mask and contact examples', () => {
    const fm = expected.freshmart;
    // dim.product: product_key, product_id, product_name, category, is_active, department (unit_cost is hidden)
    const tables = readFileSync(join(REFERENCE, 'freshmart', 'm09-warehouse', '02-tables.sql'), 'utf8');
    const product = /CREATE TABLE dim\.product\s*\(([\s\S]*?)\n\);/.exec(tables)![1].split('\n').filter((l) => /^\s+\w+\s+\w+/.test(l)).length;
    expect(fm.warehouse.product_columns_visible).toBe(product + 1 /* department */);
    const first = csv('freshmart/customers.csv').find((c) => c.first_name.length >= 2)!;
    expect(fm.mask_example).toEqual({ customer_id: Number(first.customer_id), first_name: first.first_name, masked: first.first_name[0] + 'xxxx' });
    const contacts = sqlRows('freshmart/sql/m13/customer_contacts.sql');
    expect(fm.contacts.rows).toBe(contacts.length);
    expect(fm.contacts.rows).toBe(csv('freshmart/customers.csv').length);
    expect(fm.encryption.member_numbers).toBe(contacts.length);
    const c = contacts[0];
    expect(fm.contacts.example).toEqual({
      customer_id: Number(c[0]),
      email: c[1],
      masked_email: c[1][0] + 'XXX@XXXX.com',
      phone: c[2],
      masked_phone: 'XXXXX XXX' + c[2].slice(-3),
    });
  });

  it('SwiftShip: area counts equal M10 and a recount from the files', () => {
    const ss = expected.swiftship;
    const areas = csv('swiftship/network_areas.csv');
    const byId = new Map(areas.map((a) => [a.area_id, a]));
    const byName = new Map(areas.map((a) => [a.area_name, a]));
    const areaOfCity = (city: string) => {
      let node = byName.get(city)!;
      while (byId.get(node.parent_area_id)!.parent_area_id !== '') node = byId.get(node.parent_area_id)!;
      return node.area_name;
    };
    const depots = csv('swiftship/depots.csv');
    const depotArea = new Map(depots.map((d) => [d.depot_id, areaOfCity(d.city)]));
    expect(ss.test_area).toBe(depotArea.get('1'));
    expect(ss.depots_in_area).toBe([...depotArea.values()].filter((a) => a === ss.test_area).length);
    const routeFrom = new Map(csv('swiftship/routes.csv').map((r) => [r.route_id, r.from_depot_id]));
    const shipments = [...csv('swiftship/shipments.csv').map((s) => [s.shipment_id, s.route_id]), ...sqlRows('swiftship/sql/increments/shipments_2026-11-w1.sql').map((r) => [r[0], r[2]])];
    const routeOf = new Map(shipments.map(([s, r]) => [s, r]));
    const parcels = [...csv('swiftship/parcels.csv').map((p) => p.shipment_id), ...sqlRows('swiftship/sql/increments/parcels_2026-11-w1.sql').map((r) => r[1])];
    const mine = parcels.filter((s) => depotArea.get(routeFrom.get(routeOf.get(s)!)!) === ss.test_area);
    expect(ss.warehouse.fact_rows_all).toBe(parcels.length);
    expect(ss.warehouse.fact_rows_all).toBe(m10.swiftship.measures.parcel_count);
    expect(ss.warehouse.fact_rows_area).toBe(mine.length);
    expect(ss.warehouse.parcels_area).toBe(mine.length);
    expect(ss.warehouse.parcels_area).toBe(m10.swiftship.analysis.parcels_by_area[ss.test_area]);
    expect(ss.model.parcels_area).toBe(ss.warehouse.parcels_area);
    expect(ss.onelake).toMatchObject({ table: 'silver.parcel_shipments', rows_area: mine.length, folder_shown: 'fuel_surcharges', folder_hidden: 'rate_cards' });
    expect(ss.onelake.files_shown).toBe(readdirSync(join(DATASETS, 'swiftship', 'landing', 'fuel_surcharges')).length);
  });

  it('SwiftShip: column count, mask and contact examples', () => {
    const ss = expected.swiftship;
    // dim.customer: customer_key, customer_id, first_name, city, account_type, valid_from, valid_to, is_current (first_name is hidden)
    const tables = readFileSync(join(REFERENCE, 'swiftship', 'm09-warehouse', '02-tables.sql'), 'utf8');
    const customer = /CREATE TABLE dim\.customer\s*\(([\s\S]*?)\n\);/.exec(tables)![1].split('\n').filter((l) => /^\s+\w+\s+\w+/.test(l)).length;
    expect(ss.warehouse.customer_columns_visible).toBe(customer - 1);
    const first = csv('swiftship/customers.csv')[0];
    expect(ss.mask_example).toEqual({ customer_id: Number(first.customer_id), city: first.city, masked: 'xxxx' });
    const contacts = sqlRows('swiftship/sql/m13/customer_contacts.sql');
    expect(ss.contacts.rows).toBe(contacts.length);
    expect(ss.contacts.rows).toBe(csv('swiftship/customers.csv').length);
    expect(ss.encryption.member_numbers).toBe(contacts.length);
    const c = contacts[0];
    expect(ss.contacts.example).toEqual({
      customer_id: Number(c[0]),
      email: c[1],
      masked_email: c[1][0] + 'XXX@XXXX.com',
      phone: c[2],
      masked_phone: 'XXXXX XXX' + c[2].slice(-3),
    });
  });
});

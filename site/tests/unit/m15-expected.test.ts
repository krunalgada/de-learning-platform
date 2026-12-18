import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// m15-expected.json is the single source of every number the M15 lessons quote.
const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const STREAMING = join(__dirname, '..', '..', 'public', 'streaming');
const SCRIPT = join(DATASETS, 'm15_expected.py');
const JSON_PATH = join(DATASETS, 'm15-expected.json');
const START = '2026-12-15T10:00:00Z';

function python(args: string[]) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-B', ...args], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    if (!r.error && r.status === 0) return r;
  }
  throw new Error(`python failed: ${args.join(' ')}`);
}

function csv(rel: string): Record<string, string>[] {
  const lines = readFileSync(join(DATASETS, rel), 'utf8').trim().split('\n');
  const header = lines[0].trim().split(',');
  return lines.slice(1).map((l) => Object.fromEntries(l.trim().split(',').map((c, i) => [header[i], c])));
}

/** Counts the two kinds of bad line in a bad-scenario dry run. */
function badLines(script: string, field: string, seed: number, max: number) {
  const out = python([join(STREAMING, script), '--dry-run', '--scenario', 'bad', '--seed', String(seed),
    '--max-events', String(max), '--run-id', 'M15', '--start', START]).stdout.trim().split('\n');
  let wrong_type = 0;
  let not_json = 0;
  for (const line of out) {
    try {
      if (typeof JSON.parse(line)[field] === 'string') wrong_type++;
    } catch {
      not_json++;
    }
  }
  return { lines: out.length, wrong_type, not_json };
}

let tmp: string;
let expected: any;
beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'm15-'));
  expected = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('m15-expected.json', () => {
  it('has exactly the planned keys', () => {
    expect(Object.keys(expected)).toEqual(['freshmart', 'swiftship']);
    expect(Object.keys(expected.freshmart)).toEqual(['bad_events', 'concurrency', 'top_customers', 'unit_test']);
    expect(Object.keys(expected.swiftship)).toEqual(['bad_events', 'concurrency', 'late_shipments', 'unit_test']);
    for (const c of ['freshmart', 'swiftship']) {
      expect(Object.keys(expected[c].bad_events)).toEqual(['seed', 'max_events', 'wrong_type', 'not_json']);
      expect(expected[c].bad_events.seed).toBe(1515);
    }
    expect(Object.keys(expected.freshmart.concurrency)).toEqual(['product_a', 'product_b']);
    expect(Object.keys(expected.swiftship.concurrency)).toEqual(['route_a', 'route_b']);
    expect(expected.freshmart.top_customers).toEqual({ region: 'North', top_n: 5 });
    expect(Object.keys(expected.freshmart.unit_test)).toEqual(['customer_id', 'store_id', 'lines']);
    expect(Object.keys(expected.swiftship.unit_test)).toEqual(['customer_id', 'depot_id', 'shipments']);
  });

  it.each([['freshmart', 'till_simulator.py', 'quantity'], ['swiftship', 'gps_simulator.py', 'lat']])(
    '%s bad counts equal what the simulator prints', (company, script, field) => {
      const b = expected[company].bad_events;
      expect(b.wrong_type + b.not_json).toBeGreaterThan(0);
      expect(b.wrong_type).toBeGreaterThan(0);
      expect(b.not_json).toBeGreaterThan(0);
      const seen = badLines(script, field, b.seed, b.max_events);
      expect(seen).toEqual({ lines: b.max_events, wrong_type: b.wrong_type, not_json: b.not_json });
    });

  it('FreshMart inputs exist: products, a North store, a customer id no seed customer uses', () => {
    const fm = expected.freshmart;
    const products = new Set(csv('freshmart/products.csv').map((p) => Number(p.product_id)));
    expect(products.has(fm.concurrency.product_a)).toBe(true);
    expect(products.has(fm.concurrency.product_b)).toBe(true);
    expect(fm.concurrency.product_a).not.toBe(fm.concurrency.product_b);
    const store = csv('freshmart/stores.csv').find((s) => Number(s.store_id) === fm.unit_test.store_id);
    expect(store?.region).toBe(fm.top_customers.region);
    expect(csv('freshmart/customers.csv').some((c) => Number(c.customer_id) === fm.unit_test.customer_id)).toBe(false);
    for (const l of fm.unit_test.lines) expect(products.has(l.product_id)).toBe(true);
  });

  it('SwiftShip inputs exist: routes, a depot, a customer id no seed customer uses', () => {
    const ss = expected.swiftship;
    const routes = new Map(csv('swiftship/routes.csv').map((r) => [Number(r.route_id), Number(r.from_depot_id)]));
    expect(routes.has(ss.concurrency.route_a)).toBe(true);
    expect(routes.has(ss.concurrency.route_b)).toBe(true);
    expect(csv('swiftship/depots.csv').some((d) => Number(d.depot_id) === ss.late_shipments.depot_id)).toBe(true);
    expect(csv('swiftship/customers.csv').some((c) => Number(c.customer_id) === ss.unit_test.customer_id)).toBe(false);
    for (const s of ss.unit_test.shipments) expect(routes.get(s.route_id)).toBe(ss.unit_test.depot_id);
  });

  it('running m15_expected.py again gives a byte-identical file', () => {
    const out = join(tmp, 'again.json');
    python([SCRIPT, '--out', out]);
    expect(readFileSync(out).equals(readFileSync(JSON_PATH))).toBe(true);
  });
});

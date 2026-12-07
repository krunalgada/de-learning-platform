import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

// m11-expected.json is the single source of every number the M11 lessons quote.
// This test checks its shape and known values, and recomputes both R4 rules in
// TypeScript from the simulators' dry-run output.

const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const STREAMING = join(__dirname, '..', '..', 'public', 'streaming');
const SCRIPT = join(DATASETS, 'm11_expected.py');
const JSON_PATH = join(DATASETS, 'm11-expected.json');
const START = '2026-12-07T10:00:00Z';
const RUNS: Record<string, [number, number]> = {
  'M11-L03': [3, 200], 'M11-L04': [4, 300], 'M11-L05': [5, 300], 'M11-L06': [6, 300], 'M11-L10': [10, 200],
};
const FM_KEYS: Record<string, string[]> = {
  'M11-L03': ['seed', 'max_events', 'events', 'late_events', 'stores', 'items_store_7', 'sales_amount'],
  'M11-L04': ['seed', 'max_events', 'events', 'late_events', 'stores', 'items_store_7', 'sales_amount'],
  'M11-L05': ['seed', 'max_events', 'events', 'late_events', 'items_total'],
  'M11-L06': ['seed', 'max_events', 'events', 'sales_amount', 'top_product_id'],
  'M11-L10': ['seed', 'max_events', 'events', 'sales_amount'],
};

type Event = Record<string, any>;

function python(args: string[]) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-B', ...args], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    if (!r.error && r.status === 0) return r;
  }
  throw new Error(`python failed: ${args.join(' ')}`);
}

function simulate(script: string, seed: number, max: number, runId: string, extra: string[] = []): Event[] {
  return python([join(STREAMING, script), '--dry-run', '--seed', String(seed), '--max-events', String(max),
    '--run-id', runId, '--start', START, ...extra]).stdout.trim().split('\n').map((l) => JSON.parse(l));
}

const cents = (e: Event) => e.quantity * Math.round(e.unit_price * 100);
const money = (all: Event[]) => (all.reduce((t, e) => t + cents(e), 0) / 100).toFixed(2);
const sum = (all: Event[], f: (e: Event) => number) => all.reduce((t, e) => t + f(e), 0);

let tmp: string;
let expected: any;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), 'm11-'));
  expected = JSON.parse(readFileSync(JSON_PATH, 'utf8'));
});
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe('m11-expected.json', () => {
  it('has exactly the planned keys and known values', () => {
    const { freshmart: fm, swiftship: ss } = expected;
    expect(Object.keys(expected)).toEqual(['freshmart', 'swiftship']);
    expect(Object.keys(fm)).toEqual(['runs', 'r4', 'ces']);
    expect(Object.keys(ss)).toEqual(['runs', 'r4', 'ces']);
    expect(Object.keys(fm.runs)).toEqual(['M11-L02', ...Object.keys(RUNS)]);
    expect(Object.keys(ss.runs)).toEqual(['M11-L02', ...Object.keys(RUNS)]);
    for (const [id, [seed, max]] of Object.entries(RUNS)) {
      expect(Object.keys(fm.runs[id])).toEqual(FM_KEYS[id]);
      expect(Object.keys(ss.runs[id])).toEqual(['seed', 'max_events', 'events', 'late_events', 'routes', 'pings_route_4', 'delivered']);
      for (const run of [fm.runs[id], ss.runs[id]]) {
        expect(run).toMatchObject({ seed, max_events: max, events: max });
      }
    }
    expect(Object.keys(fm.r4)).toEqual(['window', 'lookback', 'min_items', 'spike_store_id', 'spike_product_id', 'spike_run', 'flagged']);
    expect(fm.r4).toMatchObject({ window: '5m', lookback: '30m', min_items: 10, spike_store_id: 7,
      spike_run: { seed: 9, per_second: 5, minutes: 8, events: 2400 } });
    expect(fm.r4.flagged).toEqual([[7, fm.r4.spike_product_id]]);
    expect(Object.keys(ss.r4)).toEqual(['late_run', 'late_shipment_ids']);
    expect(ss.r4.late_run).toEqual({ seed: 9, per_second: 5, minutes: 8, events: 2400 });
    expect(ss.r4.late_shipment_ids.length).toBe(3);
    expect(fm.ces).toEqual({ test_order_id: 900001, events: 3, operations: ['INS', 'UPD', 'DEL'] });
    expect(ss.ces).toEqual({ test_shipment_id: 900001, events: 3, operations: ['INS', 'UPD', 'DEL'] });
  });

  it.each(Object.entries(RUNS))('%s numbers recomputed from the dry run', (id, [seed, max]) => {
    const fm = simulate('till_simulator.py', seed, max, id);
    const byProduct = new Map<number, number>();
    for (const e of fm) byProduct.set(e.product_id, (byProduct.get(e.product_id) ?? 0) + cents(e));
    const all: Record<string, unknown> = {
      seed, max_events: max,
      events: fm.length,
      late_events: fm.filter((e) => e.till_ts < e.sent_ts).length,
      stores: new Set(fm.map((e) => e.store_id)).size,
      items_store_7: sum(fm.filter((e) => e.store_id === 7), (e) => e.quantity),
      items_total: sum(fm, (e) => e.quantity),
      sales_amount: money(fm),
      top_product_id: [...byProduct].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0],
    };
    expect(expected.freshmart.runs[id]).toEqual(Object.fromEntries(FM_KEYS[id].map((k) => [k, all[k]])));

    const ss = simulate('gps_simulator.py', seed, max, id);
    expect(expected.swiftship.runs[id]).toEqual({
      seed, max_events: max,
      events: ss.length,
      late_events: ss.filter((e) => e.ping_ts < e.sent_ts).length,
      routes: new Set(ss.map((e) => e.route_id)).size,
      pings_route_4: ss.filter((e) => e.route_id === 4).length,
      delivered: ss.filter((e) => e.status === 'delivered').length,
    });
    // lessons quote these: a zero would make a poor check
    expect(expected.swiftship.runs[id].pings_route_4).toBeGreaterThan(0);
    expect(expected.swiftship.runs[id].delivered).toBeGreaterThan(0);
  });

  it('M11-L02 dry run: late count and the first late event', () => {
    for (const [company, script, ts] of [['freshmart', 'till_simulator.py', 'till_ts'], ['swiftship', 'gps_simulator.py', 'ping_ts']]) {
      const all = simulate(script, 4, 300, 'M11-L02');
      const late = all.filter((e) => e[ts] < e.sent_ts);
      // times and promised_date follow the start time, so they are left out
      const { [ts]: happened, sent_ts, promised_date, ...fields } = late[0];
      expect(expected[company].runs['M11-L02']).toEqual({
        seed: 4, max_events: 300, events: all.length, late_events: late.length,
        late_example: { ...fields, delay_seconds: (Date.parse(sent_ts) - Date.parse(happened)) / 1000 },
      });
    }
  });

  it('RT2: StockOutRisk(5m, 30m) at the spike run end flags only the spike pair', () => {
    const { r4 } = expected.freshmart;
    const all = simulate('till_simulator.py', 9, r4.spike_run.events, 'M11-L09', ['--scenario', 'spike']);
    const now = Math.max(...all.map((e) => Date.parse(e.till_ts)));
    const window = 5 * 60_000;
    const lookback = 30 * 60_000;
    const recent = new Map<string, number>();
    const history = new Map<string, number>();
    for (const e of all) {
      const t = Date.parse(e.till_ts);
      const key = `${e.store_id},${e.product_id}`;
      const into = t > now - window ? recent : t > now - lookback ? history : null;
      into?.set(key, (into.get(key) ?? 0) + e.quantity);
    }
    const flagged = [...recent]
      .filter(([key, items]) => items >= 10 && items >= 2 * ((history.get(key) ?? 0) / ((lookback - window) / window)))
      .map(([key]) => key.split(',').map(Number));
    expect(flagged).toEqual([[7, r4.spike_product_id]]);
    expect(r4.flagged).toEqual(flagged);
    // still true if the average only counts the history the run really has
    const key = `7,${r4.spike_product_id}`;
    const first = Math.min(...all.map((e) => Date.parse(e.sent_ts)));
    expect(recent.get(key)!).toBeGreaterThanOrEqual(2 * (history.get(key)! / ((now - window - first) / window)));
  });

  it('LateShipments() at the late run end gives only the three shipments', () => {
    const all = simulate('gps_simulator.py', 9, expected.swiftship.r4.late_run.events, 'M11-L09', ['--scenario', 'late']);
    const today = all.map((e) => e.ping_ts).sort().pop()!.slice(0, 10);
    const latest = new Map<number, Event>();
    for (const e of all) {
      const seen = latest.get(e.shipment_id);
      if (!seen || e.ping_ts > seen.ping_ts) latest.set(e.shipment_id, e);
    }
    const late = [...latest.values()]
      .filter((e) => e.status !== 'delivered' && e.promised_date < today)
      .map((e) => e.shipment_id)
      .sort((a, b) => a - b);
    expect(late.length).toBe(3);
    expect(expected.swiftship.r4.late_shipment_ids).toEqual(late);
  });

  it('running m11_expected.py again gives a byte-identical file', () => {
    const out = join(tmp, 'again.json');
    python([SCRIPT, '--out', out]);
    expect(readFileSync(out).equals(readFileSync(JSON_PATH))).toBe(true);
  });
});

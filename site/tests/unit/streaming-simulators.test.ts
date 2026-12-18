import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, readdirSync, writeFileSync, mkdirSync, chmodSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join, delimiter } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { createHmac } from 'node:crypto';

const STREAMING = join(__dirname, '..', '..', 'public', 'streaming');
const DATASETS = join(__dirname, '..', '..', 'public', 'datasets');
const TILL = join(STREAMING, 'till_simulator.py');
const GPS = join(STREAMING, 'gps_simulator.py');
const FAKE_TOKEN = 'fake-entra-token-0123456789';
const FAKE_KEY = 'ZmFrZS1rZXktbm90LXJlYWw=';
const START = '2026-12-07T10:00:00Z';

const PYTHON = (() => {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' });
    if (!r.error && r.status === 0) return r.stdout.trim();
  }
  throw new Error('python not found');
})();

type Row = Record<string, string>;
type Event = Record<string, any>;

function csv(rel: string): Row[] {
  const lines = readFileSync(join(DATASETS, rel), 'utf8').trim().split('\n');
  const header = lines[0].split(',');
  return lines.slice(1).map((l) => Object.fromEntries(l.split(',').map((c, i) => [header[i], c])));
}

function countBy(rows: Row[], key: string): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) m.set(r[key], (m.get(r[key]) ?? 0) + 1);
  return m;
}

let tmp: string;
let server: Server;
let base: string;
let status = 201;
let requests: { url: string; headers: IncomingHttpHeaders; body: string; at: number }[] = [];
let firstDelay = 0; // milliseconds before the fake server answers its next request

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'sim-'));
  const bin = join(tmp, 'bin');
  mkdirSync(bin);
  if (process.platform === 'win32') {
    writeFileSync(join(bin, 'az.cmd'), `@echo off\r\necho ${FAKE_TOKEN}\r\n`);
  } else {
    writeFileSync(join(bin, 'az'), `#!/bin/sh\necho ${FAKE_TOKEN}\n`);
    chmodSync(join(bin, 'az'), 0o755);
  }
  server = createServer((req, res) => {
    let body = '';
    const at = Date.now();
    req.on('data', (d) => (body += d));
    req.on('end', () => {
      requests.push({ url: req.url ?? '', headers: req.headers, body, at });
      res.statusCode = status;
      setTimeout(() => res.end(), firstDelay);
      firstDelay = 0;
    });
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});

afterAll(() => {
  server.close();
  rmSync(tmp, { recursive: true, force: true });
});

function dryRun(script: string, args: string[]) {
  return spawnSync(PYTHON, ['-B', script, '--dry-run', ...args], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
}

function events(stdout: string): Event[] {
  return stdout.trim().split('\n').map((l) => JSON.parse(l));
}

/** Not spawnSync: the fake server lives in this process and must be able to answer. */
function live(script: string, args: string[]): Promise<{ code: number | null; out: string }> {
  const env: NodeJS.ProcessEnv = { ...process.env, NO_PROXY: '127.0.0.1', no_proxy: '127.0.0.1' };
  const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
  env[pathKey] = join(tmp, 'bin') + delimiter + env[pathKey];
  return new Promise((ok) => {
    const child = spawn(PYTHON, ['-B', script, ...args], { env });
    let out = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (out += d));
    child.on('close', (code) => ok({ code, out }));
  });
}

function envFile(name: string, lines: string[]): string {
  const p = join(tmp, name);
  writeFileSync(p, lines.join('\n') + '\n');
  return p;
}

function tables(script: string, names: string[]): any {
  const code = 'import json,runpy,sys; g=runpy.run_path(sys.argv[1]); print(json.dumps({n: g[n] for n in sys.argv[2:]}))';
  const r = spawnSync(PYTHON, ['-B', '-c', code, script, ...names], { encoding: 'utf8' });
  expect(r.status, r.stderr).toBe(0);
  return JSON.parse(r.stdout);
}

function expectNoSecrets(out: string) {
  for (const secret of [FAKE_TOKEN, FAKE_KEY, 'SharedAccessKey', 'SharedAccessSignature']) {
    expect(out).not.toContain(secret);
  }
}

describe('embedded tables equal the seed data', () => {
  it('FreshMart stores, products, prices, weights and the spike pair', () => {
    const t = tables(TILL, ['STORE_IDS', 'PRODUCTS', 'SPIKE_STORE_ID', 'SPIKE_PRODUCT_ID']);
    expect(t.STORE_IDS).toEqual(csv('freshmart/stores.csv').map((s) => Number(s.store_id)));
    const lines = csv('freshmart/order_lines.csv');
    const weights = countBy(lines, 'product_id');
    expect(t.PRODUCTS).toEqual(Object.fromEntries(
      csv('freshmart/products.csv').map((p) => [p.product_id, [p.unit_price, weights.get(p.product_id)]])));
    const storeOf = new Map(csv('freshmart/orders.csv').map((o) => [o.order_id, o.store_id]));
    const inStore = [...countBy(lines.filter((l) => storeOf.get(l.order_id) === '7'), 'product_id')]
      .sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]));
    expect(t.SPIKE_STORE_ID).toBe(7);
    expect(t.SPIKE_PRODUCT_ID).toBe(Number(inStore[0][0]));
  });

  it('SwiftShip depots, routes and route weights', () => {
    const t = tables(GPS, ['DEPOTS', 'ROUTES']);
    expect(Object.entries(t.DEPOTS).map(([id, d]: [string, any]) => [id, d[0]]))
      .toEqual(csv('swiftship/depots.csv').map((d) => [d.depot_id, d.city]));
    const weights = countBy(csv('swiftship/shipments.csv'), 'route_id');
    expect(t.ROUTES).toEqual(Object.fromEntries(csv('swiftship/routes.csv').map((r) =>
      [r.route_id, [Number(r.from_depot_id), Number(r.to_depot_id), weights.get(r.route_id)]])));
  });
});

const SCRIPTS = [
  { name: 'till', script: TILL, ts: 'till_ts', wrongScenario: 'late',
    fields: ['event_id', 'run_id', 'basket_id', 'store_id', 'product_id', 'quantity', 'unit_price', 'till_ts', 'sent_ts'] },
  { name: 'gps', script: GPS, ts: 'ping_ts', wrongScenario: 'spike',
    fields: ['event_id', 'run_id', 'van_id', 'route_id', 'shipment_id', 'status', 'promised_date', 'lat', 'lon', 'ping_ts', 'sent_ts'] },
];

describe.each(SCRIPTS)('$name simulator', ({ script, ts, wrongScenario, fields }) => {
  const ARGS = ['--seed', '4', '--max-events', '300', '--start', START];

  it('dry run: exact fields, UTC Z timestamps, a small late share, exact sent timeline', () => {
    const r = dryRun(script, ARGS);
    expect(r.status, r.stderr).toBe(0);
    const all = events(r.stdout);
    expect(all.length).toBe(300);
    for (const e of all) {
      expect(Object.keys(e)).toEqual(fields);
      expect(e[ts]).toMatch(/Z$/);
      expect(e.sent_ts).toMatch(/Z$/);
    }
    expect(all[0].sent_ts).toBe('2026-12-07T10:00:00.000Z');
    expect(all[299].sent_ts).toBe('2026-12-07T10:00:59.800Z');
    const late = all.filter((e) => e[ts] < e.sent_ts);
    expect(late.length).toBeGreaterThanOrEqual(3);
    expect(late.length).toBeLessThanOrEqual(12);
    for (const e of late) {
      const seconds = (Date.parse(e.sent_ts) - Date.parse(e[ts])) / 1000;
      expect(seconds).toBeGreaterThanOrEqual(60);
      expect(seconds).toBeLessThanOrEqual(240);
    }
    expect(new Set(all.map((e) => e.event_id)).size).toBe(300);
  });

  it('the same command twice gives identical output', () => {
    expect(dryRun(script, ARGS).stdout).toBe(dryRun(script, ARGS).stdout);
  });

  it('defaults to 5000 events at 5 per second', () => {
    const all = events(dryRun(script, ['--seed', '1', '--start', START]).stdout);
    expect(all.length).toBe(5000);
    expect(all[5].sent_ts).toBe('2026-12-07T10:00:01.000Z');
  });

  it.each([
    [['--max-events', '20001']],
    [['--max-events', '0']],
    [['--per-second', '21']],
    [['--per-second', '0']],
    [['--scenario', wrongScenario]],
    [['--scenario', 'nonsense']],
  ])('exits 2 for %j', (args) => {
    expect(dryRun(script, args).status).toBe(2);
  });

  it('--start needs --dry-run', () => {
    expect(spawnSync(PYTHON, ['-B', script, '--start', START], { encoding: 'utf8' }).status).toBe(2);
  });

  it.each([
    ['entra', [] as string[], 'EVENTSTREAM_NAMESPACE'],
    ['entra', ['EVENTSTREAM_NAMESPACE=x.servicebus.windows.net'], 'EVENTSTREAM_HUB'],
    ['key', ['EVENTSTREAM_NAMESPACE=x.servicebus.windows.net', 'EVENTSTREAM_HUB=es_1'], 'EVENTSTREAM_CONNECTION_STRING'],
  ])('%s auth: a missing .env key exits 2 and names it', async (auth, lines, key) => {
    const r = await live(script, ['--auth', auth, '--env-file', envFile('missing.env', lines)]);
    expect(r.code).toBe(2);
    expect(r.out).toContain(key);
  });

  it('refuses to send to a host that is not an Event Hubs namespace', async () => {
    const env = envFile('bad.env', ['EVENTSTREAM_NAMESPACE=example.com', 'EVENTSTREAM_HUB=es_1']);
    const r = await live(script, ['--env-file', env, '--max-events', '1']);
    expect(r.code).toBe(2);
    expect(r.out).toContain('EVENTSTREAM_NAMESPACE');
  });

  const goodEnv = () => envFile('good.env', [`EVENTSTREAM_NAMESPACE=${base}`, 'EVENTSTREAM_HUB=es_1']);

  it('entra auth sends the token, the batch content type and Body items', async () => {
    requests = [];
    status = 201;
    const r = await live(script, ['--env-file', goodEnv(), '--max-events', '30', '--per-second', '20', '--seed', '4', '--run-id', 'T1']);
    expect(r.code, r.out).toBe(0);
    expect(requests.length).toBe(2);
    expect(requests[0].url).toBe('/es_1/messages');
    expect(requests[0].headers.authorization).toBe(`Bearer ${FAKE_TOKEN}`);
    expect(requests[0].headers['content-type']).toBe('application/vnd.microsoft.servicebus.json');
    const sent = requests.flatMap((q) => JSON.parse(q.body)).map((i) => JSON.parse(i.Body));
    expect(sent.length).toBe(30);
    expect(Object.keys(sent[0])).toEqual(fields);
    expect(r.out).toContain('Stop any time with Ctrl+C');
    expect(r.out).toContain('Sent 30 events in run T1');
    expectNoSecrets(r.out);
  });

  const keyEnv = () => envFile('key.env', [
    `EVENTSTREAM_NAMESPACE=${base}`,
    'EVENTSTREAM_HUB=es_1',
    `EVENTSTREAM_CONNECTION_STRING=Endpoint=sb://x.servicebus.windows.net/;SharedAccessKeyName=key_1;SharedAccessKey=${FAKE_KEY};EntityPath=es_1`,
  ]);

  it('key auth sends a signed SAS token', async () => {
    requests = [];
    status = 201;
    const r = await live(script, ['--auth', 'key', '--env-file', keyEnv(), '--max-events', '3']);
    expect(r.code, r.out).toBe(0);
    const header = requests[0].headers.authorization ?? '';
    const m = /^SharedAccessSignature sr=([^&]+)&sig=([^&]+)&se=(\d+)&skn=key_1$/.exec(header);
    expect(m, 'SAS header shape').not.toBeNull();
    const [, sr, sig, se] = m!;
    expect(decodeURIComponent(sr)).toBe(`${base}/es_1`);
    expect(decodeURIComponent(sig)).toBe(createHmac('sha256', FAKE_KEY).update(`${sr}\n${se}`).digest('base64'));
    expectNoSecrets(r.out);
    const lifetime = Number(se) - Date.now() / 1000;
    expect(lifetime).toBeGreaterThan(6 * 3600 - 120);
    expect(lifetime).toBeLessThanOrEqual(6 * 3600);
  });

  it('a .env file saved as UTF-16 exits 2 with a plain message', async () => {
    const p = join(tmp, 'utf16.env');
    writeFileSync(p, Buffer.from('\ufeffEVENTSTREAM_NAMESPACE=x.servicebus.windows.net\r\n', 'utf16le'));
    const r = await live(script, ['--env-file', p]);
    expect(r.code, r.out).toBe(2);
    expect(r.out).toContain(`${p} is not UTF-8 text: save it again as UTF-8`);
    expect(r.out).toContain('EVENTSTREAM_NAMESPACE');
    expect(r.out).toContain('EVENTSTREAM_HUB');
    expect(r.out).not.toContain('Traceback');
  });

  it.each([
    ['sign-in', 'subprocess.run', [] as string[]],
    ['--dry-run', 'json.dumps', ['--dry-run']],
    ['--to-files', 'json.dumps', ['--to-files', 'never']],
  ])('Ctrl+C during %s exits 0 without a traceback', (_name, target, args) => {
    const code = [
      'import json, runpy, subprocess, sys',
      'def interrupt(*a, **k): raise KeyboardInterrupt',
      `${target} = interrupt`,
      'sys.argv = sys.argv[1:]',
      "runpy.run_path(sys.argv[0], run_name='__main__')",
    ].join('\n');
    const env = { ...process.env };
    const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    env[pathKey] = join(tmp, 'bin') + delimiter + env[pathKey];
    const r = spawnSync(PYTHON, ['-B', '-c', code, script, '--env-file', goodEnv(), ...args], { encoding: 'utf8', env, cwd: tmp });
    expect(r.status, r.stderr).toBe(0);
    expect(r.stderr.trim()).toBe('Stopped.');
  });

  it('prints a progress line every 100 events', async () => {
    status = 201;
    const r = await live(script, ['--env-file', goodEnv(), '--max-events', '100', '--per-second', '20']);
    expect(r.code, r.out).toBe(0);
    expect(r.out).toContain('100 events sent...');
  });

  it('after a slow send the next batches are still about a second apart', async () => {
    requests = [];
    status = 201;
    firstDelay = 2500;
    const r = await live(script, ['--env-file', goodEnv(), '--max-events', '4', '--per-second', '1']);
    expect(r.code, r.out).toBe(0);
    expect(requests.length).toBe(4);
    expect(requests[2].at - requests[1].at).toBeGreaterThan(800);
    expect(requests[3].at - requests[2].at).toBeGreaterThan(800);
  });

  it.each([401, 403])('a %i exits 3 without printing secrets', async (code) => {
    for (const args of [['--env-file', goodEnv()], ['--auth', 'key', '--env-file', keyEnv()]]) {
      status = code;
      const r = await live(script, [...args, '--max-events', '3']);
      expect(r.code).toBe(3);
      expect(r.out).toContain('sign-in');
      expect(r.out).toContain(code === 401 ? 'may have expired: run the command again' : 'Member or Admin role');
      expectNoSecrets(r.out);
    }
  });

  it('any other error exits 4 after 3 retries', async () => {
    requests = [];
    status = 500;
    const r = await live(script, ['--env-file', goodEnv(), '--max-events', '3']);
    expect(r.code).toBe(4);
    expect(requests.length).toBe(4);
    expectNoSecrets(r.out);
  });

  it('--to-files writes the events in files of at most 100', async () => {
    const dir = join(tmp, `files-${ts}`);
    const r = await live(script, ['--to-files', dir, '--max-events', '250', '--seed', '4']);
    expect(r.code, r.out).toBe(0);
    const names = readdirSync(dir).sort();
    expect(names.length).toBe(3);
    expect(names.map((n) => events(readFileSync(join(dir, n), 'utf8')).length)).toEqual([100, 100, 50]);
  });
});

describe('scenarios', () => {
  it.each([[TILL, 'quantity'], [GPS, 'lat']])('bad (%#): a seed gives the same events, fixed bad ones, normal output unchanged', (script, field) => {
    const args = ['--seed', '1515', '--max-events', '300', '--start', START];
    const bad = dryRun(script, ['--scenario', 'bad', ...args]).stdout;
    expect(bad).toBe(dryRun(script, ['--scenario', 'bad', ...args]).stdout);
    const lines = bad.trim().split('\n');
    expect(lines.length).toBe(300);
    const texts = lines.filter((l) => !l.startsWith('{'));
    const wrong = lines.filter((l) => l.startsWith('{') && typeof JSON.parse(l)[field] === 'string');
    expect(texts.length).toBe(3);
    expect(wrong.length).toBe(6);
    for (const t of texts) expect(() => JSON.parse(t)).toThrow();
    // the good lines are the normal run's lines
    const normal = events(dryRun(script, args).stdout);
    const good = lines.filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)).filter((e) => typeof e[field] !== 'string');
    for (const e of good) expect(normal.find((n) => n.event_id === e.event_id)).toEqual(e);
  });

  it('spike: store 7 and the fixed product sell 5 times faster in the last 2 minutes', () => {
    const all = events(dryRun(TILL, ['--scenario', 'spike', '--seed', '9', '--max-events', '2400', '--start', START]).stdout);
    const pair = all.map((e, i) => ({ e, i })).filter(({ e }) => e.store_id === 7 && e.product_id === 62);
    const before = pair.filter(({ i }) => i < 1800).length; // 6 minutes
    const last = pair.filter(({ i }) => i >= 1800).length; // 2 minutes
    expect(last / 2).toBeGreaterThanOrEqual((before / 6) * 4);
  });

  it('every shipment is pinged by every long run, so a later run replaces older state', () => {
    const ids = (args: string[]) => new Set(events(dryRun(GPS, [...args, '--max-events', '2400', '--start', START]).stdout)
      .map((e) => e.shipment_id));
    const late = ids(['--scenario', 'late', '--seed', '9']);
    expect(late.size).toBe(40);
    expect(Math.min(...late)).toBe(500001);
    expect(Math.max(...late)).toBe(500040);
  });

  it('a delivered ping is the last ping of its shipment', () => {
    const all = events(dryRun(GPS, ['--seed', '4', '--max-events', '300', '--start', START]).stdout);
    const done = all.filter((e) => e.status === 'delivered');
    expect(done.length).toBeGreaterThan(0);
    for (const d of done) {
      expect(all.filter((e) => e.shipment_id === d.shipment_id && e.ping_ts > d.ping_ts)).toEqual([]);
    }
  });
});

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Plan 12 ruling RT6: the three change event streaming scripts. */
const DIR = join(__dirname, '..', '..', '..', 'evaluation', 'reference', 'freshmart', 'm11-real-time', 'sql');
const read = (f: string) => readFileSync(join(DIR, f), 'utf8');
const code = (f: string) => read(f).replace(/\r\n/g, '\n').replace(/--[^\n]*/g, '').trim();
const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;

describe('FreshMart change event streaming scripts', () => {
  it('01 guards the change feed, uses no key password, signs in as the managed identity, adds one table', () => {
    const s = code('01-enable-ces.sql');
    expect(s).toMatch(/is_change_feed_enabled = 1/);
    expect(s).toMatch(/THROW/);
    expect(s).toMatch(/CREATE MASTER KEY;/);
    expect(s).toContain("IDENTITY = 'Managed Identity'");
    expect(s).toContain("N'AzureEventHubs'");
    expect(s).toContain("N'<your-eventstream-namespace>:9093/<your-event-hub>'");
    expect(count(s, /sp_add_object_to_event_stream_group/g)).toBe(1);
    expect(s).toContain("N'dbo.orders'");
    expect(s).not.toMatch(/^GO$/m); // one batch, so THROW stops the whole script
  });
  it('02 starts with its delete and only touches order 900001', () => {
    const statements = code('02-test-order.sql').split(';').map((x) => x.trim()).filter(Boolean);
    expect(statements.map((x) => x.split(/\s+/)[0])).toEqual(['DELETE', 'INSERT', 'UPDATE', 'DELETE']);
    for (const s of statements) expect(s).toContain('900001');
    for (const s of statements.filter((x) => !x.startsWith('INSERT'))) expect(s).toMatch(/WHERE order_id = 900001$/);
    expect(statements[1]).toMatch(/VALUES \(900001, 7, SYSUTCDATETIME\(\), N'card'\)$/);
  });
  it('03 removes the table, drops the group and disables streaming', () => {
    const s = code('03-disable-ces.sql');
    for (const p of ['sp_remove_object_from_event_stream_group', 'sp_drop_event_stream_group', 'sp_disable_event_stream', 'DROP DATABASE SCOPED CREDENTIAL']) {
      expect(s).toContain(p);
    }
  });
  it('no script contains TRUNCATE, PASSWORD or SECRET', () => {
    for (const f of ['01-enable-ces.sql', '02-test-order.sql', '03-disable-ces.sql']) {
      expect(read(f), f).not.toMatch(/TRUNCATE|PASSWORD|SECRET/i);
    }
  });
});

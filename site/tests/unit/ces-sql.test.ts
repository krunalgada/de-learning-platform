import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Plan 12 ruling RT6: the three change event streaming scripts. */
const COMPANIES = [
  { company: 'freshmart', name: 'FreshMart', table: 'orders', group: 'sg_orders', test: '02-test-order.sql', key: 'order_id', values: /VALUES \(900001, 7, SYSUTCDATETIME\(\), N'card'\)$/ },
  { company: 'swiftship', name: 'SwiftShip', table: 'shipments', group: 'sg_shipments', test: '02-test-shipment.sql', key: 'shipment_id', values: /VALUES \(900001, 110, 4, SYSUTCDATETIME\(\), CAST\(DATEADD\(day, 3, SYSUTCDATETIME\(\)\) AS date\), N'booked'\)$/ },
];
const count = (text: string, re: RegExp) => (text.match(re) ?? []).length;

describe.each(COMPANIES)('$name change event streaming scripts', ({ company, table, group, test, key, values }) => {
  const DIR = join(__dirname, '..', '..', '..', 'evaluation', 'reference', company, 'm11-real-time', 'sql');
  const read = (f: string) => readFileSync(join(DIR, f), 'utf8');
  const code = (f: string) => read(f).replace(/\r\n/g, '\n').replace(/--[^\n]*/g, '').trim();

  it('01 guards the change feed, uses no key password, signs in as the managed identity, adds one table', () => {
    const s = code('01-enable-ces.sql');
    expect(s).toMatch(/is_change_feed_enabled = 1/);
    expect(s).toMatch(/THROW/);
    expect(s).toMatch(/CREATE MASTER KEY;/);
    expect(s).toContain("IDENTITY = 'Managed Identity'");
    expect(s).toContain("N'AzureEventHubs'");
    expect(count(s, /sp_add_object_to_event_stream_group/g)).toBe(1);
    expect(s).toContain(`N'dbo.${table}'`);
    expect(s).toContain(`N'${group}'`);
    expect(s).not.toMatch(/^GO$/m); // one batch, so THROW stops the whole script
  });
  it('01 stops before any change while the placeholders are still there, and holds them in one place', () => {
    const s = code('01-enable-ces.sql');
    expect(s).toContain("DECLARE @destination nvarchar(4000) = N'<your-eventstream-namespace>:9093/<your-event-hub>';");
    expect(count(s, /<your-/g)).toBe(2);
    const stop = s.indexOf("IF CHARINDEX(N'<', @destination) > 0");
    expect(stop).toBeGreaterThan(-1);
    expect(stop).toBeLessThan(s.indexOf('CREATE MASTER KEY'));
    expect(s).toContain('@destination_location = @destination,');
  });
  it('01 creates the group and adds the table in one block, clearing a half-finished run first', () => {
    const s = code('01-enable-ces.sql');
    const block = s.slice(s.indexOf('AND is_replicated = 0)'));
    expect(block).toMatch(/^AND is_replicated = 0\)\s*BEGIN\s+BEGIN TRY[\s\S]*sp_drop_event_stream_group[\s\S]*END CATCH;[\s\S]*sp_create_event_stream_group[\s\S]*sp_add_object_to_event_stream_group[\s\S]*\nEND;/);
  });
  it('03 disables streaming even when removing the table or dropping the group fails', () => {
    const s = code('03-disable-ces.sql');
    const tried = (call: string) => new RegExp(String.raw`BEGIN TRY\s+EXEC sys\.${call}[^;]*;\s+END TRY\s+BEGIN CATCH\s+PRINT ERROR_MESSAGE\(\);\s+END CATCH;`);
    expect(s).toMatch(tried('sp_remove_object_from_event_stream_group'));
    expect(s).toMatch(tried('sp_drop_event_stream_group'));
    expect(s).toMatch(/is_event_stream_enabled = 1\)\s+EXEC sys\.sp_disable_event_stream;/);
    expect(s.indexOf('sp_drop_event_stream_group')).toBeLessThan(s.indexOf('sp_disable_event_stream'));
    // the group drop is not behind an "is streaming on" test: it sits in its own TRY
    expect(s).toMatch(/\nBEGIN TRY\s+EXEC sys\.sp_drop_event_stream_group/);
  });
  it('01 stops before any change when its table is not there', () => {
    const s = code('01-enable-ces.sql');
    expect(s).toMatch(new RegExp(String.raw`IF OBJECT_ID\(N'dbo\.${table}'\) IS NULL\s+THROW 50002, N'dbo\.${table} not found\.', 1;`));
    expect(s.indexOf('THROW 50002')).toBeLessThan(s.indexOf('CREATE MASTER KEY'));
  });
  it('01 and 03 use no undocumented changefeed table', () => {
    for (const f of ['01-enable-ces.sql', '03-disable-ces.sql']) expect(code(f), f).not.toContain('changefeed.');
  });
  it('02 starts with its delete and only touches row 900001', () => {
    const statements = code(test).split(';').map((x) => x.trim()).filter(Boolean);
    expect(statements.map((x) => x.split(/\s+/)[0])).toEqual(['DELETE', 'INSERT', 'UPDATE', 'DELETE']);
    for (const s of statements) expect(s).toContain('900001');
    for (const s of statements.filter((x) => !x.startsWith('INSERT'))) expect(s).toMatch(new RegExp(`WHERE ${key} = 900001$`));
    expect(statements[1]).toMatch(values);
    expect(statements[2]).not.toMatch(/\bstatus\b/); // a status change would fire the M05 trigger and leave a log row
  });
  it('03 removes the table, drops the group and disables streaming', () => {
    const s = code('03-disable-ces.sql');
    for (const p of ['sp_remove_object_from_event_stream_group', 'sp_drop_event_stream_group', 'sp_disable_event_stream', 'DROP DATABASE SCOPED CREDENTIAL']) {
      expect(s).toContain(p);
    }
  });
  it('no script contains TRUNCATE, PASSWORD or SECRET', () => {
    for (const f of ['01-enable-ces.sql', test, '03-disable-ces.sql']) {
      expect(read(f), f).not.toMatch(/TRUNCATE|PASSWORD|SECRET/i);
    }
  });
});

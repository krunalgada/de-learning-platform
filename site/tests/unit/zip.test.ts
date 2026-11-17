import { describe, it, expect } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createZip } from '../../src/lib/zip';

const enc = (s: string) => new TextEncoder().encode(s);

const SCRIPT = [
  'import sys, zipfile, json',
  'z = zipfile.ZipFile(sys.argv[1])',
  'print(json.dumps({"test": z.testzip(), "names": z.namelist(),',
  ' "data": {n: z.read(n).decode("utf-8") for n in z.namelist()},',
  ' "dates": [list(i.date_time) for i in z.infolist()]}))',
].join('\n');

function readWithPython(path: string) {
  for (const exe of ['python', 'python3']) {
    const r = spawnSync(exe, ['-c', SCRIPT, path], { encoding: 'utf8' });
    if (!r.error) {
      if (r.status !== 0) throw new Error(r.stderr);
      return JSON.parse(r.stdout);
    }
  }
  throw new Error('python not found');
}

describe('createZip', () => {
  it('produces a valid zip that Python zipfile can read', () => {
    const zip = createZip([
      { path: 'a.txt', data: enc('FreshMart') },
      { path: 'dir/b.txt', data: enc('SwiftShip') },
    ]);
    const dir = mkdtempSync(join(tmpdir(), 'zip-'));
    try {
      const file = join(dir, 'x.zip');
      writeFileSync(file, zip);
      const out = readWithPython(file);
      expect(out.test).toBeNull();
      expect(out.names).toEqual(['a.txt', 'dir/b.txt']);
      expect(out.data['a.txt']).toBe('FreshMart');
      expect(out.data['dir/b.txt']).toBe('SwiftShip');
      expect(out.dates[0].slice(0, 3)).toEqual([2026, 1, 1]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('is deterministic', () => {
    const files = [{ path: 'a.txt', data: enc('x') }];
    expect(Buffer.from(createZip(files)).equals(Buffer.from(createZip(files)))).toBe(true);
  });
});

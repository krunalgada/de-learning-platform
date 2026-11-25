import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const MODULE_DIR = join(__dirname, '..', '..', 'src', 'content', 'docs', 'modules', 'm06-landing-zone');

/** The text of every Starlight aside (:::note or :::tip ... :::) in a lesson. */
function asides(text: string): string[] {
  const out: string[] = [];
  const re = /^:::(?:note|tip)(?:\[[^\]]*\])?\s*\n([\s\S]*?)^:::\s*$/gm;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(m[1]);
  return out;
}

const NEEDED = ['DP-600', '2.1.2', 'DP-700', '2.2.3', 'M07'];

describe('asides (fixture)', () => {
  it('finds a note aside and ignores plain text', () => {
    const doc = 'Hello\n\n:::note[Why]\nDP-600 here\n:::\n\nBye';
    expect(asides(doc)).toEqual(['DP-600 here\n']);
  });
});

describe('M06 exam asides', () => {
  for (const [file, label] of [
    ['l01-landing-zone-and-storage-account.mdx', 'M06-L01'],
    ['l04-protecting-the-raw-files.mdx', 'M06-L04'],
  ] as const) {
    it(`${label} has an aside that names the M07 shortcut skills`, () => {
      const text = readFileSync(join(MODULE_DIR, file), 'utf8');
      const hit = asides(text).some((a) => NEEDED.every((n) => a.includes(n)));
      expect(hit).toBe(true);
    });
  }
});

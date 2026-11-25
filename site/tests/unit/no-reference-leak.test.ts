import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const SITE = join(__dirname, '..', '..');
const ROOT = join(SITE, '..');
const REF_ER = join(ROOT, 'evaluation', 'reference', 'swiftship', 'm03-requirements', 'er-diagram.md');

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const TEXT = /\.(mdx?|astro|tsx?|jsx?|mjs|cjs|json|ya?ml|css|html|txt|svg)$/i;

describe('the SwiftShip reference answer never reaches the site', () => {
  it('no file under site/src, site/public or astro.config.mjs mentions reference/swiftship', () => {
    const files = [...walk(join(SITE, 'src')), ...walk(join(SITE, 'public')), join(SITE, 'astro.config.mjs')].filter((f) => existsSync(f) && TEXT.test(f));
    expect(files.length).toBeGreaterThan(10);
    const hits = files.filter((f) => /reference[\/]swiftship/i.test(readFileSync(f, 'utf8'))).map((f) => relative(ROOT, f));
    expect(hits).toEqual([]);
  });

  it('no lesson .mdx contains a relationship line from the reference ER diagram', () => {
    const rel = readFileSync(REF_ER, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /^[A-Z_]+\s+[|}o][|o]--[|o][|{o]\s+[A-Z_]+\s*:/.test(l));
    expect(rel.length).toBe(4);
    const mdx = walk(join(SITE, 'src', 'content')).filter((f) => f.endsWith('.mdx'));
    const hits: string[] = [];
    for (const f of mdx) {
      const text = readFileSync(f, 'utf8');
      for (const line of rel) if (text.includes(line)) hits.push(`${relative(ROOT, f)}: ${line}`);
    }
    expect(hits).toEqual([]);
  });

  it('no line of reference SQL code appears in site/src/content or site/public', () => {
    const ref = join(ROOT, 'evaluation', 'reference', 'swiftship', 'm05-source-db');
    const sqlFiles = walk(ref).filter((f) => f.endsWith('.sql') && !/[\/](bin|obj)[\/]/.test(f));
    const lines = new Set<string>();
    for (const f of sqlFiles) {
      for (const raw of readFileSync(f, 'utf8').split(/\r?\n/)) {
        const l = raw.trim();
        if (l.length >= 30 && !l.startsWith('--') && !l.startsWith('/*') && !l.startsWith('*')) lines.add(l);
      }
    }
    // A line that is also in the public FreshMart reference (the lesson code) is not a secret:
    // both companies have tables such as customers, so some column lines are the same.
    const fmRef = join(ROOT, 'evaluation', 'reference', 'freshmart');
    for (const f of walk(fmRef).filter((p) => p.endsWith('.sql') && !/[\/](bin|obj)[\/]/.test(p))) {
      for (const raw of readFileSync(f, 'utf8').split(/\r?\n/)) lines.delete(raw.trim());
    }
    // the guarded material must exist, so the guard cannot rot silently
    expect(lines.size).toBeGreaterThanOrEqual(20);
    const files = [...walk(join(SITE, 'src', 'content')), ...walk(join(SITE, 'public'))].filter((f) => TEXT.test(f) || /\.(sql|csv)$/i.test(f))
      // the published seed insert scripts share data rows and INSERT headers with the reference on purpose
      .filter((f) => !/datasets[/\\][^/\\]+[/\\]sql[/\\]/.test(f));
    const hits: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const l of lines) if (text.includes(l)) hits.push(`${relative(ROOT, f)}: ${l}`);
    }
    expect(hits).toEqual([]);
  });
});

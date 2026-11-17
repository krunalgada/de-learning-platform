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
});

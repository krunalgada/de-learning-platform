import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const PATH = fileURLToPath(new URL('../../../.github/workflows/verify.yml', import.meta.url));

describe('CI workflow verify.yml', () => {
  const raw = readFileSync(PATH, 'utf8');
  const wf = parse(raw) as any;
  const job = wf.jobs?.verify;
  const steps: any[] = job?.steps ?? [];
  const uses = (prefix: string) => steps.find((s) => String(s.uses ?? '').startsWith(prefix));

  it('is named verify and triggers on PRs to main, pushes to main and manual runs', () => {
    expect(wf.name).toBe('verify');
    expect(wf.on.pull_request.branches).toContain('main');
    expect(wf.on.push.branches).toContain('main');
    expect(wf.on).toHaveProperty('workflow_dispatch');
  });

  it('has one job verify on ubuntu running inside site/', () => {
    expect(job['runs-on']).toBe('ubuntu-latest');
    expect(job.defaults.run['working-directory']).toBe('site');
  });

  it('sets up checkout, node and python as specified', () => {
    expect(uses('actions/checkout@')?.with['fetch-depth']).toBe(0);
    const node = uses('actions/setup-node@')?.with;
    expect(node['node-version']).toBe('24');
    expect(node.cache).toBe('npm');
    expect(node['cache-dependency-path']).toBe('site/package-lock.json');
    expect(uses('actions/setup-python@')?.with['python-version']).toBe('3.11');
  });

  it('sets up .NET 10 for the SQL project builds, before npm ci', () => {
    const idx = steps.findIndex((s) => String(s.uses ?? '').startsWith('actions/setup-dotnet@'));
    expect(idx).toBeGreaterThan(-1);
    expect(steps[idx].uses).toBe('actions/setup-dotnet@v6');
    expect(steps[idx].with['dotnet-version']).toBe('10.0.x');
    expect(idx).toBeLessThan(steps.findIndex((s) => String(s.run ?? '').trim() === 'npm ci'));
  });

  it('runs install, browser install, then verify in order', () => {
    const runs = steps.filter((s) => s.run).map((s) => String(s.run).trim());
    expect(runs).toEqual([
      'npm ci',
      'npx playwright install --with-deps chromium',
      'npm run verify',
    ]);
  });

  it('uses least-privilege permissions and no secrets', () => {
    expect(wf.permissions).toEqual({ contents: 'read' });
    expect(raw).not.toContain('secrets.');
  });
});

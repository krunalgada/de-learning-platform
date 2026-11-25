import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, chmodSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

const ROOT = join(__dirname, '..', '..', '..');
const REF = join(ROOT, 'evaluation', 'reference');
const isWin = process.platform === 'win32';

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}

/**
 * Every PowerShell on this machine, by full path: on Windows both pwsh (PowerShell 7, if present) and
 * powershell.exe (Windows PowerShell 5.1, what learners run); elsewhere pwsh.
 */
function findPowerShells(): string[] {
  const found: string[] = [];
  for (const exe of isWin ? ['pwsh', 'powershell.exe'] : ['pwsh']) {
    const r = spawnSync(exe, ['-NoProfile', '-Command', '(Get-Process -Id $PID).Path'], { encoding: 'utf8' });
    if (!r.error && r.status === 0 && r.stdout.trim()) found.push(r.stdout.trim());
  }
  return found;
}
const SHELLS = findPowerShells();
if (SHELLS.length === 0) console.warn('powershell-scripts.test: no PowerShell found, PowerShell tests are skipped');
if (isWin && !SHELLS.some((s) => /powershell\.exe$/i.test(s))) throw new Error('powershell.exe (Windows PowerShell 5.1) not found');
const SHELL_ROWS = SHELLS.length ? SHELLS.map((s) => [s.split(/[\\/]/).pop()!, s]) : [['none', '']];
const describePs = SHELLS.length ? describe.each(SHELL_ROWS) : describe.skip.each(SHELL_ROWS);

const scripts = walk(REF).filter((f) => f.endsWith('.ps1'));

describe('reference PowerShell scripts', () => {
  it('there are the two M06 landing scripts', () => {
    expect(scripts.map((f) => f.split('\\').join('/').split('/evaluation/reference/')[1]).sort()).toEqual([
      'freshmart/m06-landing-zone/land-files.ps1',
      'swiftship/m06-landing-zone/land-files.ps1',
    ]);
  });

  it('scripts avoid PowerShell 7-only syntax and secrets', () => {
    for (const f of scripts) {
      const code = readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
      expect(code).not.toMatch(/\?\?|&&|\|\||\s\?\s.+\s:\s/);
      expect(code).not.toMatch(/--account-key|--sas-token|--connection-string/);
      expect(code).toContain('--auth-mode login');
      expect(code).toContain('--overwrite false');
      expect(code).not.toMatch(/--overwrite\s+true/i);
    }
  });
});

describePs('reference PowerShell scripts under %s', (_name, shell) => {
  // PowerShell starts slowly when the whole suite runs at once, so these tests get a long time limit.
  it('every script parses with zero errors', { timeout: 60_000 }, () => {
    for (const f of scripts) {
      const cmd = "$e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($env:PS_FILE, [ref]$t, [ref]$e); $e | ForEach-Object { $_.Message }; if ($e.Count -gt 0) { exit 1 }";
      const r = spawnSync(shell, ['-NoProfile', '-Command', cmd], { encoding: 'utf8', env: { ...process.env, PS_FILE: f } });
      expect({ f, out: r.stdout, status: r.status }).toEqual({ f, out: '', status: 0 });
    }
  });
});

// The real Azure CLI message when the path exists and --overwrite is false (upload_file in azure-cli).
const REAL_EXISTS = 'ERROR: You cannot upload to an existing non-empty file with overwrite=false. Please set --overwrite to overwrite the existing file.';

describePs('land-files.ps1 against a fake az, under %s', (_name, shell) => {
  /** A fake az that fails for any call whose arguments contain `failOn`, with the given message. */
  function fakeAz(dir: string, failOn: string, message: string) {
    const bin = join(dir, 'fakebin');
    mkdirSync(bin, { recursive: true });
    const log = join(dir, 'az-calls.txt');
    writeFileSync(log, '');
    if (isWin) {
      const lines = ['@echo off', `echo %* >> "${log}"`, `echo %* | findstr /C:"${failOn}" >nul`, `if not errorlevel 1 (echo ${message} 1>&2 & exit /b 1)`, 'exit /b 0'];
      writeFileSync(join(bin, 'az.cmd'), lines.join('\r\n') + '\r\n');
    } else {
      const lines = ['#!/bin/sh', `echo "$@" >> "${log}"`, `case "$*" in *${failOn}*) echo "${message}" 1>&2; exit 1;; esac`, 'exit 0'];
      const f = join(bin, 'az');
      writeFileSync(f, lines.join('\n') + '\n');
      chmodSync(f, 0o755);
    }
    return { bin, calls: () => readFileSync(log, 'utf8').trim().split(/\r?\n/).filter(Boolean) };
  }

  /** Runs the script with the fake az first on PATH (or, with noAz, with a PATH where no az can be found). */
  function land(failOn: string, message: string, company: 'freshmart' | 'swiftship' = 'freshmart', noAz = false) {
    const dir = mkdtempSync(join(tmpdir(), 'land-'));
    const fake = fakeAz(dir, failOn, message);
    const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    const empty = join(dir, 'emptybin');
    mkdirSync(empty);
    const env = { ...process.env, [pathKey]: noAz ? empty : fake.bin + delimiter + (process.env[pathKey] ?? '') };
    const script = join(REF, company, 'm06-landing-zone', 'land-files.ps1');
    const source = join(ROOT, 'site', 'public', 'datasets', company, 'landing');
    const r = spawnSync(shell, ['-NoProfile', '-File', script, '-StorageAccount', 'stexample', '-SourceFolder', source], { encoding: 'utf8', env });
    return { out: r.stdout, status: r.status, calls: fake.calls() };
  }

  it('first run: lands all four files, exits 0', { timeout: 60_000 }, () => {
    const r = land('nothing-matches-this', 'x');
    expect(r.out.trim().split(/\r?\n/)).toEqual([
      'LANDED promotions/2026/11/promotions_2026-11.json',
      'LANDED supplier_price_lists/2026/11/price_list_SUP-A_2026-11.csv',
      'LANDED supplier_price_lists/2026/11/price_list_SUP-B_2026-11.csv',
      'LANDED supplier_price_lists/2026/11/price_list_SUP-C_2026-11.csv',
      'Landed 4, skipped 0, failed 0',
    ]);
    expect(r.status).toBe(0);
  });

  it('skips a path that already exists (the real CLI message), lands the rest, exits 0', { timeout: 60_000 }, () => {
    const r = land('SUP-B', REAL_EXISTS);
    expect(r.out).toContain('SKIPPED supplier_price_lists/2026/11/price_list_SUP-B_2026-11.csv: already landed');
    expect(r.out).toContain('Landed 3, skipped 1, failed 0');
    expect(r.status).toBe(0);
    expect(r.calls).toHaveLength(4);
    for (const c of r.calls) {
      expect(c).toContain('storage fs file upload');
      expect(c).toContain('--file-system landing');
      expect(c).toContain('--account-name stexample');
      expect(c).toContain('--auth-mode login');
      expect(c).toContain('--overwrite false');
      expect(c).not.toMatch(/--overwrite\s+true/i);
    }
    expect(r.calls.some((c) => c.includes('--path promotions/2026/11/promotions_2026-11.json'))).toBe(true);
  });

  it('second run: every file exists, so four SKIPPED lines and exit 0', { timeout: 60_000 }, () => {
    const r = land('upload', REAL_EXISTS);
    expect(r.out.trim().split(/\r?\n/)).toEqual([
      'SKIPPED promotions/2026/11/promotions_2026-11.json: already landed',
      'SKIPPED supplier_price_lists/2026/11/price_list_SUP-A_2026-11.csv: already landed',
      'SKIPPED supplier_price_lists/2026/11/price_list_SUP-B_2026-11.csv: already landed',
      'SKIPPED supplier_price_lists/2026/11/price_list_SUP-C_2026-11.csv: already landed',
      'Landed 0, skipped 4, failed 0',
    ]);
    expect(r.status).toBe(0);
  });

  it('still matches the older "already exists" wording and PathAlreadyExists', { timeout: 60_000 }, () => {
    expect(land('SUP-B', 'ERROR: The specified path already exists.').out).toContain('Landed 3, skipped 1, failed 0');
    expect(land('SUP-B', 'ErrorCode:PathAlreadyExists').out).toContain('Landed 3, skipped 1, failed 0');
  });

  it('reports any other failure as FAILED with the first error line and exits 1', { timeout: 60_000 }, () => {
    const r = land('SUP-B', 'ERROR: Authorization failed');
    expect(r.out).toContain('FAILED supplier_price_lists/2026/11/price_list_SUP-B_2026-11.csv: ERROR: Authorization failed');
    expect(r.out).toContain('Landed 3, skipped 0, failed 1');
    expect(r.status).toBe(1);
  });

  it('with no az on PATH: never says LANDED, says the Azure CLI is missing, exits 1', { timeout: 60_000 }, () => {
    const r = land('x', 'x', 'freshmart', true);
    expect(r.out).not.toContain('LANDED');
    expect(r.out).toContain('Azure CLI');
    expect(r.status).toBe(1);
  });

  it('the SwiftShip script lands the SwiftShip files the same way', { timeout: 60_000 }, () => {
    const r = land('CAR-B', REAL_EXISTS, 'swiftship');
    expect(r.out).toContain('SKIPPED rate_cards/2026/11/rate_card_CAR-B_2026-11.csv: already landed');
    expect(r.out).toContain('Landed 3, skipped 1, failed 0');
    expect(r.status).toBe(0);
  });
});

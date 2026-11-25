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

/** pwsh (PowerShell 7) first, then Windows PowerShell 5.1 (what learners run). */
function findPowerShell(): string | undefined {
  for (const exe of ['pwsh', 'powershell.exe']) {
    const r = spawnSync(exe, ['-NoProfile', '-Command', 'exit 0'], { encoding: 'utf8' });
    if (!r.error && r.status === 0) return exe;
  }
  return undefined;
}
const PS = findPowerShell();
if (!PS) console.warn('powershell-scripts.test: neither pwsh nor powershell.exe found, PowerShell tests are skipped');
const itPs = PS ? it : it.skip;

const scripts = walk(REF).filter((f) => f.endsWith('.ps1'));

describe('reference PowerShell scripts', () => {
  it('there are the two M06 landing scripts', () => {
    expect(scripts.map((f) => f.split('\\').join('/').split('/evaluation/reference/')[1]).sort()).toEqual([
      'freshmart/m06-landing-zone/land-files.ps1',
      'swiftship/m06-landing-zone/land-files.ps1',
    ]);
  });

  itPs('every script parses with zero errors', () => {
    for (const f of scripts) {
      const cmd = "$e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($env:PS_FILE, [ref]$t, [ref]$e); $e | ForEach-Object { $_.Message }; if ($e.Count -gt 0) { exit 1 }";
      const r = spawnSync(PS!, ['-NoProfile', '-Command', cmd], { encoding: 'utf8', env: { ...process.env, PS_FILE: f } });
      expect({ f, out: r.stdout, status: r.status }).toEqual({ f, out: '', status: 0 });
    }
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

describe('land-files.ps1 against a fake az', () => {
  /** A fake az that fails for any call whose arguments contain `failOn`, with the given message. */
  function fakeAz(dir: string, failOn: string, message: string) {
    const bin = join(dir, 'fakebin');
    mkdirSync(bin, { recursive: true });
    const log = join(dir, 'az-calls.txt');
    if (isWin) {
      const lines = ['@echo off', `echo %* >> "${log}"`, `echo %* | findstr /C:"${failOn}" >nul`, `if not errorlevel 1 (echo ${message} 1>&2 & exit /b 1)`, 'exit /b 0'];
      writeFileSync(join(bin, 'az.cmd'), lines.join('\r\n') + '\r\n');
    } else {
      const lines = ['#!/bin/sh', `echo "$@" >> "${log}"`, `case "$*" in *${failOn}*) echo "${message}" 1>&2; exit 1;; esac`, 'exit 0'];
      const f = join(bin, 'az');
      writeFileSync(f, lines.join('\n') + '\n');
      chmodSync(f, 0o755);
    }
    return { bin, calls: () => readFileSync(log, 'utf8').trim().split(/\r?\n/) };
  }

  function land(failOn: string, message: string, company: 'freshmart' | 'swiftship' = 'freshmart') {
    const dir = mkdtempSync(join(tmpdir(), 'land-'));
    const fake = fakeAz(dir, failOn, message);
    const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    const env = { ...process.env, [pathKey]: fake.bin + delimiter + (process.env[pathKey] ?? '') };
    const script = join(REF, company, 'm06-landing-zone', 'land-files.ps1');
    const source = join(ROOT, 'site', 'public', 'datasets', company, 'landing');
    const r = spawnSync(PS!, ['-NoProfile', '-File', script, '-StorageAccount', 'stexample', '-SourceFolder', source], { encoding: 'utf8', env });
    return { out: r.stdout, status: r.status, calls: fake.calls() };
  }

  itPs('skips a path that already exists, lands the rest, exits 0', () => {
    const r = land('SUP-B', 'ERROR: The specified path already exists.');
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

  itPs('matches PathAlreadyExists too', () => {
    const r = land('SUP-B', 'ErrorCode:PathAlreadyExists');
    expect(r.out).toContain('Landed 3, skipped 1, failed 0');
  });

  itPs('reports any other failure as FAILED with the first error line and exits 1', () => {
    const r = land('SUP-B', 'ERROR: Authorization failed');
    expect(r.out).toContain('FAILED supplier_price_lists/2026/11/price_list_SUP-B_2026-11.csv: ERROR: Authorization failed');
    expect(r.out).toContain('Landed 3, skipped 0, failed 1');
    expect(r.status).toBe(1);
  });

  itPs('the SwiftShip script lands the SwiftShip files the same way', () => {
    const r = land('CAR-B', 'ERROR: The specified path already exists.', 'swiftship');
    expect(r.out).toContain('SKIPPED rate_cards/2026/11/rate_card_CAR-B_2026-11.csv: already landed');
    expect(r.out).toContain('Landed 3, skipped 1, failed 0');
    expect(r.status).toBe(0);
  });
});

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
  it('there are the two M06 landing scripts and the three M12 scripts', () => {
    expect(scripts.map((f) => f.split('\\').join('/').split('/evaluation/reference/')[1]).sort()).toEqual([
      'freshmart/m06-landing-zone/land-files.ps1',
      'freshmart/m12-gen-ai/scripts/07-create-openai.ps1',
      'freshmart/m12-gen-ai/scripts/08-grant-sql-identity.ps1',
      'freshmart/m12-gen-ai/scripts/21-remove-openai.ps1',
      'swiftship/m06-landing-zone/land-files.ps1',
      'swiftship/m12-gen-ai/scripts/07-create-openai.ps1',
      'swiftship/m12-gen-ai/scripts/08-grant-sql-identity.ps1',
      'swiftship/m12-gen-ai/scripts/21-remove-openai.ps1',
    ]);
  });

  it('M12 scripts never read a key', () => {
    for (const f of scripts.filter((s) => s.includes('m12-gen-ai'))) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/keys list|api-key|"?key1"?/i);
    }
  });

  it('scripts avoid PowerShell 7-only syntax and secrets', () => {
    for (const f of scripts) {
      const code = readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
      expect(code).not.toMatch(/\?\?|&&|\|\||\s\?\s.+\s:\s/);
      expect(code).not.toMatch(/--account-key|--sas-token|--connection-string/);
      if (!f.includes('m06-landing-zone')) continue;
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

describePs('M12 scripts against a fake az, under %s', (_name, shell) => {
  /**
   * A fake az that logs every call and fails calls containing `failOn`. It prints "embed" and "chat" for a
   * deployment list and "fake-id" for anything else; calls containing one of `empty` print nothing.
   */
  function run(script: string, args: string[], failOn = 'nothing-matches-this', empty: string[] = []) {
    const dir = mkdtempSync(join(tmpdir(), 'm12-'));
    const bin = join(dir, 'fakebin');
    mkdirSync(bin);
    const log = join(dir, 'az-calls.txt');
    writeFileSync(log, '');
    if (isWin) {
      const lines = ['@echo off', `echo %* >> "${log}"`, `echo %* | findstr /C:"${failOn}" >nul`, 'if not errorlevel 1 exit /b 1',
        ...empty.flatMap((e) => [`echo %* | findstr /C:"${e}" >nul`, 'if not errorlevel 1 exit /b 0']),
        'echo %* | findstr /C:"deployment list" >nul', 'if errorlevel 1 (echo fake-id) else (echo embed& echo chat)', 'exit /b 0'];
      writeFileSync(join(bin, 'az.cmd'), lines.join('\r\n') + '\r\n');
    } else {
      const lines = ['#!/bin/sh', `echo "$@" >> "${log}"`, `case "$*" in *"${failOn}"*) exit 1;; esac`,
        ...empty.map((e) => `case "$*" in *"${e}"*) exit 0;; esac`),
        'case "$*" in *"deployment list"*) echo embed; echo chat;; *) echo fake-id;; esac'];
      writeFileSync(join(bin, 'az'), lines.join('\n') + '\n');
      chmodSync(join(bin, 'az'), 0o755);
    }
    const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    const env = { ...process.env, [pathKey]: bin + delimiter + (process.env[pathKey] ?? '') };
    const file = join(REF, 'freshmart', 'm12-gen-ai', 'scripts', script);
    const r = spawnSync(shell, ['-NoProfile', '-File', file, ...args], { encoding: 'utf8', env });
    const calls = readFileSync(log, 'utf8').trim().split(/\r?\n/).filter(Boolean);
    /** The words before the first flag. */
    const commands = calls.map((c) => c.split(' --')[0].trim());
    return { status: r.status, out: r.stdout, calls, commands };
  }
  const RG = ['-ResourceGroup', 'rg-x', '-AccountName', 'oai-x'];

  it('07 creates the account, both deployments, then lists them', { timeout: 60_000 }, () => {
    const r = run('07-create-openai.ps1', [...RG, '-Location', 'uksouth']);
    expect(r.status).toBe(0);
    expect(r.commands).toEqual([
      'cognitiveservices account create',
      'cognitiveservices account deployment create',
      'cognitiveservices account deployment create',
      'cognitiveservices account deployment list',
    ]);
    expect(r.calls[0]).toContain('--kind OpenAI --sku S0 --custom-domain oai-x');
    for (const c of r.calls.slice(1, 3)) expect(c).toContain('--sku-name GlobalStandard --sku-capacity 10');
    expect(r.calls[1]).toContain('--deployment-name embed --model-name text-embedding-3-small');
    expect(r.calls[2]).toContain('--deployment-name chat --model-name gpt-5-mini');
  });
  it('08 reads two ids, gives the role at the resource scope, turns keys off', { timeout: 60_000 }, () => {
    const r = run('08-grant-sql-identity.ps1', [...RG, '-SqlServer', 'sql-x']);
    expect(r.status).toBe(0);
    expect(r.commands).toEqual(['sql server show', 'cognitiveservices account show', 'role assignment create', 'resource update']);
    expect(r.calls[2]).toContain('Cognitive Services OpenAI User');
    expect(r.calls[2]).toContain('--scope fake-id');
    expect(r.calls[3]).toContain('--set properties.disableLocalAuth=true');
  });
  it('08 stops before the role when the server has no identity', { timeout: 60_000 }, () => {
    const r = run('08-grant-sql-identity.ps1', [...RG, '-SqlServer', 'sql-x'], 'identity.principalId');
    expect(r.status).toBe(1);
    expect(r.commands).toEqual(['sql server show']);
  });
  const GONE = [...RG, '-Location', 'uksouth'];

  it('21 deletes the listed deployments and the account, and purges after that', { timeout: 60_000 }, () => {
    const r = run('21-remove-openai.ps1', GONE);
    expect(r.status).toBe(0);
    expect(r.commands).toEqual([
      'cognitiveservices account list',
      'cognitiveservices account deployment list',
      'cognitiveservices account deployment delete',
      'cognitiveservices account deployment delete',
      'cognitiveservices account delete',
      'cognitiveservices account list-deleted',
      'cognitiveservices account purge',
    ]);
    expect(r.calls[2]).toContain('--deployment-name embed');
    expect(r.calls[3]).toContain('--deployment-name chat');
  });
  it('21 run again when everything is gone: exit 0, no delete, no purge', { timeout: 60_000 }, () => {
    const r = run('21-remove-openai.ps1', GONE, 'nothing-matches-this', ['account list']);
    expect(r.status).toBe(0);
    expect(r.commands).toEqual(['cognitiveservices account list', 'cognitiveservices account list-deleted']);
  });
  it('21 after a delete without a purge: only purges', { timeout: 60_000 }, () => {
    const r = run('21-remove-openai.ps1', GONE, 'nothing-matches-this', ['account list --resource-group']);
    expect(r.status).toBe(0);
    expect(r.commands).toEqual(['cognitiveservices account list', 'cognitiveservices account list-deleted', 'cognitiveservices account purge']);
  });
  it('21 does not purge when the delete fails', { timeout: 60_000 }, () => {
    const r = run('21-remove-openai.ps1', GONE, 'account delete');
    expect(r.status).toBe(1);
    expect(r.commands).not.toContain('cognitiveservices account purge');
  });
});

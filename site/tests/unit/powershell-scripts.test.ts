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
  it('there are the two M06 landing scripts, the three M12 scripts and the six M13 scripts of each company', () => {
    expect(scripts.map((f) => f.split('\\').join('/').split('/evaluation/reference/')[1]).sort()).toEqual([
      'freshmart/m06-landing-zone/land-files.ps1',
      'freshmart/m12-gen-ai/scripts/07-create-openai.ps1',
      'freshmart/m12-gen-ai/scripts/08-grant-sql-identity.ps1',
      'freshmart/m12-gen-ai/scripts/21-remove-openai.ps1',
      'freshmart/m13-security/scripts/02-create-groups.ps1',
      'freshmart/m13-security/scripts/20-always-encrypted.ps1',
      'freshmart/m13-security/scripts/22-turn-off-auditing.ps1',
      'freshmart/m13-security/scripts/22-turn-on-auditing.ps1',
      'freshmart/m13-security/scripts/23-mcp-tools.ps1',
      'freshmart/m13-security/scripts/24-register-api.ps1',
      'swiftship/m06-landing-zone/land-files.ps1',
      'swiftship/m12-gen-ai/scripts/07-create-openai.ps1',
      'swiftship/m12-gen-ai/scripts/08-grant-sql-identity.ps1',
      'swiftship/m12-gen-ai/scripts/21-remove-openai.ps1',
      'swiftship/m13-security/scripts/02-create-groups.ps1',
      'swiftship/m13-security/scripts/20-always-encrypted.ps1',
      'swiftship/m13-security/scripts/22-turn-off-auditing.ps1',
      'swiftship/m13-security/scripts/22-turn-on-auditing.ps1',
      'swiftship/m13-security/scripts/23-mcp-tools.ps1',
      'swiftship/m13-security/scripts/24-register-api.ps1',
    ]);
  });

  it('M12 scripts never read a key', () => {
    for (const f of scripts.filter((s) => s.includes('m12-gen-ai'))) {
      expect(readFileSync(f, 'utf8')).not.toMatch(/keys list|api-key|"?key1"?/i);
    }
  });

  it('no script carries a password, a client secret or a storage key (Plan 14 Review Focus 4)', () => {
    for (const f of scripts) {
      const code = readFileSync(f, 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
      expect({ f, hit: code.match(/--password|client-secret|--create-password|credential reset|-AccountKey|--storage-key|client_secret/i)?.[0] }).toEqual({ f, hit: undefined });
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

/** A fake az in Node: logs every call (and the body file of az rest) and keeps a little state between runs. */
const FAKE_AZ = String.raw`
import fs from 'node:fs';
const dir = process.env.FAKE_AZ_DIR;
const args = process.argv.slice(2);
const line = args.join(' ');
fs.appendFileSync(dir + '/az-calls.txt', line + '\n');
const stateFile = dir + '/state.json';
const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { groups: {}, members: {}, app: null, roles: 0, audit: 'Disabled' };
const save = () => fs.writeFileSync(stateFile, JSON.stringify(state));
const arg = (name) => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1]; };
const out = (text) => process.stdout.write(text + '\n');
if (process.env.FAKE_AZ_FAIL && line.includes(process.env.FAKE_AZ_FAIL)) { process.stderr.write('ERROR: fake failure\n'); process.exit(1); }
const body = () => { const b = arg('--body'); if (!b) return {}; const text = fs.readFileSync(b.replace(/^@/, ''), 'utf8'); fs.appendFileSync(dir + '/bodies.txt', text + '\n'); return JSON.parse(text); };
if (line.startsWith('ad group show')) {
  const id = state.groups[arg('--group')];
  if (!id) { process.stderr.write('ERROR: Resource does not exist\n'); process.exit(3); }
  out(id);
} else if (line.startsWith('ad group create')) { state.groups[arg('--display-name')] = 'gid-' + arg('--display-name'); save(); out(state.groups[arg('--display-name')]);
} else if (line.startsWith('ad user show')) { out('uid-' + arg('--id'));
} else if (line.startsWith('ad group member check')) { out((state.members[arg('--group')] ?? []).includes(arg('--member-id')) ? 'true' : 'false');
} else if (line.startsWith('ad group member add')) { (state.members[arg('--group')] ??= []).push(arg('--member-id')); save();
} else if (line.startsWith('ad app list')) { if (state.app) out(state.app.appId);
} else if (line.startsWith('ad app create')) { state.app = { appId: 'app-1111', id: 'obj-2222', identifierUris: [], api: { requestedAccessTokenVersion: null, oauth2PermissionScopes: [], preAuthorizedApplications: [] } }; save(); out('app-1111');
} else if (line.startsWith('ad app show')) { out(JSON.stringify(state.app));
} else if (line.startsWith('ad sp list')) { if (state.sp) out('sp-6666');
} else if (line.startsWith('ad sp create')) { state.sp = true; save();
} else if (line.startsWith('rest --method PATCH')) { const b = body(); if (b.identifierUris) state.app.identifierUris = b.identifierUris; if (b.api) Object.assign(state.app.api, b.api); save();
} else if (line.startsWith('rest --method PUT')) { const b = body(); state.audit = b.properties.state; save();
} else if (line.startsWith('account show')) { out(line.includes('tenantId') ? 'tenant-3333' : 'sub-4444');
} else if (line.startsWith('sql server show')) { out('principal-5555');
} else if (line.startsWith('storage account show')) { out('/subscriptions/sub-4444/storage');
} else if (line.startsWith('role assignment list')) { if (state.roles) out('/role/1');
} else if (line.startsWith('role assignment create')) { state.roles += 1; save();
} else if (line.startsWith('role assignment delete')) { state.roles = 0; save();
} else if (line.startsWith('sql server audit-policy update')) { state.audit = arg('--state'); save();
} else if (line.startsWith('sql server audit-policy show')) { out(state.audit);
}
`;

describePs('M13 scripts against a fake az, under %s', (_name, shell) => {
  const M13 = join(REF, 'freshmart', 'm13-security', 'scripts');
  const newDir = () => {
    const dir = mkdtempSync(join(tmpdir(), 'm13-'));
    const bin = join(dir, 'fakebin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'fake-az.mjs'), FAKE_AZ);
    writeFileSync(join(dir, 'az-calls.txt'), '');
    if (isWin) writeFileSync(join(bin, 'az.cmd'), `@echo off\r\n"${process.execPath}" "%~dp0fake-az.mjs" %*\r\n`);
    else {
      writeFileSync(join(bin, 'az'), `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/fake-az.mjs" "$@"\n`);
      chmodSync(join(bin, 'az'), 0o755);
    }
    return dir;
  };
  /** One run of a script. The same `dir` keeps the fake's state, so a second run sees what the first one made. */
  function run(dir: string, script: string, args: string[], fail = '') {
    const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    const env = { ...process.env, [pathKey]: join(dir, 'fakebin') + delimiter + (process.env[pathKey] ?? ''), FAKE_AZ_DIR: dir, FAKE_AZ_FAIL: fail };
    const before = readFileSync(join(dir, 'az-calls.txt'), 'utf8').split(/\r?\n/).filter(Boolean).length;
    const r = spawnSync(shell, ['-NoProfile', '-File', join(M13, script), ...args], { encoding: 'utf8', env });
    const calls = readFileSync(join(dir, 'az-calls.txt'), 'utf8').split(/\r?\n/).filter(Boolean).slice(before);
    const bodiesFile = join(dir, 'bodies.txt');
    const bodies = existsSync(bodiesFile) ? readFileSync(bodiesFile, 'utf8').split(/\r?\n/).filter(Boolean) : [];
    /** The words before the first flag. */
    const commands = calls.map((c) => c.split(' --')[0].trim());
    return { status: r.status, out: r.stdout + r.stderr, calls, commands, bodies };
  }

  const GROUPS = ['-ManagersGroup', 'sg-managers-dev', '-DataOwnersGroup', 'sg-data-owners-dev', '-TestUser', 'manager.ab@example.com', '-WorkUser', 'work.ab@example.com'];

  it('02 makes both groups and adds one person to each, then a second run makes nothing', { timeout: 90_000 }, () => {
    const dir = newDir();
    const first = run(dir, '02-create-groups.ps1', GROUPS);
    expect(first.status, first.out).toBe(0);
    const one = ['ad group show', 'ad group create', 'ad user show', 'ad group member check', 'ad group member add'];
    expect(first.commands).toEqual([...one, ...one]);
    expect(first.calls[1]).toContain('--display-name sg-managers-dev');
    expect(first.calls[1]).toContain('--mail-nickname sg-managers-dev');
    expect(first.calls[6]).toContain('--display-name sg-data-owners-dev');
    expect(first.calls[2]).toContain('--id manager.ab@example.com');
    expect(first.calls[7]).toContain('--id work.ab@example.com');
    const second = run(dir, '02-create-groups.ps1', GROUPS);
    expect(second.status, second.out).toBe(0);
    const again = ['ad group show', 'ad user show', 'ad group member check'];
    expect(second.commands).toEqual([...again, ...again]);
    expect(second.out).toContain('DONE');
  });
  it('02 stops before any call when the user names are still placeholders', { timeout: 60_000 }, () => {
    const dir = newDir();
    const r = run(dir, '02-create-groups.ps1', ['-ManagersGroup', 'a', '-DataOwnersGroup', 'b']);
    expect(r.status).toBe(1);
    expect(r.commands).toEqual([]);
    expect(r.out).toContain('<your-test-user>');
  });
  it('02 exits 1 and says so when a group cannot be made', { timeout: 60_000 }, () => {
    const r = run(newDir(), '02-create-groups.ps1', GROUPS, 'ad group create');
    expect(r.status).toBe(1);
    expect(r.out).toContain('FAILED: the group sg-managers-dev was not made.');
  });

  it('24 makes the app, sets the scope and the Azure CLI client, no secret; a second run changes nothing', { timeout: 90_000 }, () => {
    const dir = newDir();
    const first = run(dir, '24-register-api.ps1', ['-ApiApp', 'api-fm-dev']);
    expect(first.status, first.out).toBe(0);
    expect(first.commands).toEqual(['ad app list', 'ad app create', 'ad app show', 'rest', 'rest', 'ad sp list', 'ad sp create', 'account show']);
    expect(first.calls[1]).toContain('--display-name api-fm-dev --sign-in-audience AzureADMyOrg');
    for (const c of first.calls.slice(3, 5)) {
      expect(c).toContain('--method PATCH');
      expect(c).toContain('https://graph.microsoft.com/v1.0/applications/obj-2222');
    }
    expect(first.bodies).toHaveLength(2);
    const [scopes, client] = first.bodies.map((b) => JSON.parse(b));
    expect(scopes.identifierUris).toEqual(['api://app-1111']);
    expect(scopes.api.requestedAccessTokenVersion).toBe(2);
    expect(scopes.api.oauth2PermissionScopes).toHaveLength(1);
    expect(scopes.api.oauth2PermissionScopes[0].value).toBe('access_as_user');
    expect(client.api.preAuthorizedApplications).toEqual([{ appId: '04b07795-8ddb-461a-bbee-02f9e1bf7b46', delegatedPermissionIds: [scopes.api.oauth2PermissionScopes[0].id] }]);
    expect(first.bodies.join('')).not.toMatch(/secret|password|passwordCredentials/i);
    // A v2 token's aud claim is the app id alone, so that is the audience Data API builder must expect.
    expect(first.out).toMatch(/audience: app-1111/);
    expect(first.out).toContain('issuer:   https://login.microsoftonline.com/tenant-3333/v2.0');
    const second = run(dir, '24-register-api.ps1', ['-ApiApp', 'api-fm-dev']);
    expect(second.status, second.out).toBe(0);
    expect(second.commands).toEqual(['ad app list', 'ad app show', 'ad sp list', 'account show']);
  });
  it('24 stops when the scope cannot be set', { timeout: 60_000 }, () => {
    const r = run(newDir(), '24-register-api.ps1', ['-ApiApp', 'api-fm-dev'], 'rest --method PATCH');
    expect(r.status).toBe(1);
    expect(r.out).toContain('FAILED: the scope was not set');
  });
  it('24 stops when the service principal cannot be made', { timeout: 60_000 }, () => {
    const r = run(newDir(), '24-register-api.ps1', ['-ApiApp', 'api-fm-dev'], 'ad sp create');
    expect(r.status).toBe(1);
    expect(r.out).toContain('FAILED: the service principal was not made');
  });

  const AUDIT = ['-ResourceGroup', 'rg-x', '-SqlServer', 'sql-x', '-StorageAccount', 'stx'];
  it('22 on gives the identity the blob role once, sets managed-identity auditing for 7 days, with no key', { timeout: 90_000 }, () => {
    const dir = newDir();
    const first = run(dir, '22-turn-on-auditing.ps1', AUDIT);
    expect(first.status, first.out).toBe(0);
    expect(first.commands).toEqual(['sql server show', 'storage account show', 'role assignment list', 'role assignment create', 'account show', 'rest', 'sql server audit-policy show']);
    expect(first.calls[3]).toContain('--assignee-principal-type ServicePrincipal --role Storage Blob Data Contributor');
    expect(first.calls[5]).toContain('--method PUT');
    expect(first.calls[5]).toContain('/subscriptions/sub-4444/resourceGroups/rg-x/providers/Microsoft.Sql/servers/sql-x/auditingSettings/default?api-version=2021-11-01');
    const settings = JSON.parse(first.bodies[0]).properties;
    expect(settings).toMatchObject({ state: 'Enabled', storageEndpoint: 'https://stx.blob.core.windows.net/', isManagedIdentityInUse: true, retentionDays: 7 });
    expect(JSON.stringify(settings)).not.toMatch(/key/i);
    expect(first.out).toContain('DONE: auditing is Enabled');
    const second = run(dir, '22-turn-on-auditing.ps1', AUDIT);
    expect(second.commands).not.toContain('role assignment create');
    expect(second.status, second.out).toBe(0);
  });
  it('22 on stops when the server has no identity', { timeout: 60_000 }, () => {
    const r = run(newDir(), '22-turn-on-auditing.ps1', AUDIT, 'identity.principalId');
    expect(r.status).toBe(1);
    expect(r.commands).toEqual(['sql server show']);
  });
  it('22 off disables auditing and removes the blob role, then a second run deletes nothing', { timeout: 90_000 }, () => {
    const dir = newDir();
    run(dir, '22-turn-on-auditing.ps1', AUDIT);
    const off = run(dir, '22-turn-off-auditing.ps1', AUDIT);
    expect(off.status, off.out).toBe(0);
    expect(off.commands).toEqual(['sql server audit-policy update', 'sql server audit-policy show', 'sql server show', 'storage account show', 'role assignment list', 'role assignment delete']);
    expect(off.calls[0]).toContain('--state Disabled');
    expect(off.calls[5]).toContain('--assignee principal-5555 --role Storage Blob Data Contributor --scope /subscriptions/sub-4444/storage');
    expect(off.out).toContain('REMOVED Storage Blob Data Contributor');
    expect(off.out).toContain('DONE: auditing is Disabled.');
    const again = run(dir, '22-turn-off-auditing.ps1', AUDIT);
    expect(again.status, again.out).toBe(0);
    expect(again.commands).not.toContain('role assignment delete');
    expect(again.out).toContain('DONE: auditing is Disabled.');
  });
  it('22 off exits 1 when the update fails', { timeout: 60_000 }, () => {
    const r = run(newDir(), '22-turn-off-auditing.ps1', AUDIT, 'audit-policy update');
    expect(r.status).toBe(1);
  });
  it('22 off exits 1 and does not say DONE when the role cannot be removed', { timeout: 90_000 }, () => {
    const dir = newDir();
    run(dir, '22-turn-on-auditing.ps1', AUDIT);
    const r = run(dir, '22-turn-off-auditing.ps1', AUDIT, 'role assignment delete');
    expect(r.status).toBe(1);
    expect(r.out).toContain('the role was not removed');
    expect(r.out).not.toContain('DONE');
  });
});

describe('20 and 23 are checked by reading them (no Azure CLI, no SQL module here)', () => {
  const code = (f: string) => readFileSync(join(REF, 'freshmart', 'm13-security', 'scripts', f), 'utf8').split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');

  it('20 puts the master key certificate in the current user store and encrypts date_of_birth Randomized', () => {
    const c = code('20-always-encrypted.ps1');
    expect(c).toContain('Cert:\\CurrentUser\\My');
    expect(c).toContain('Randomized');
    expect(c).toContain('date_of_birth');
    expect(c).toContain('CMK_contacts');
    expect(c).toContain('CEK_contacts');
    expect(c).toContain('Authentication=Active Directory Interactive');
    expect(c).not.toMatch(/\baz\s/i);
    expect(c).not.toMatch(/-Password|ConvertTo-SecureString|Export-PfxCertificate|\.pfx/i);
  });
  it('23 starts the MCP session, keeps the session id and lists the tools; no az call', () => {
    const c = code('23-mcp-tools.ps1');
    for (const word of ['initialize', 'Mcp-Session-Id', 'tools/list', 'X-MS-API-ROLE']) expect(c).toContain(word);
    expect(c).not.toMatch(/\baz\s/i);
    expect(c.indexOf('initialize')).toBeLessThan(c.indexOf('tools/list'));
  });
});

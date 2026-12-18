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

/** Plan 15 Review Focus: no client secret or password, and an access token is masked before it can be logged. */
function scriptSecretProblems(text: string): string[] {
  const code = text.split(/\r?\n/).filter((l) => !l.trim().startsWith('#')).join('\n');
  const problems: string[] = [];
  const hit = code.match(/create-for-rbac|--password|client-secret|-AccountKey/i);
  if (hit) problems.push(`makes or takes a secret: ${hit[0]}`);
  if (/get-access-token/i.test(code) && !/add-mask|issecret=true/i.test(code)) problems.push('fetches an access token without masking it');
  return problems;
}

/** Puts a command called `name` in `bin` that runs the Node script beside it. */
function fakeTool(bin: string, name: string, script: string) {
  if (isWin) writeFileSync(join(bin, `${name}.cmd`), `@echo off\r\n"${process.execPath}" "%~dp0${script}" %*\r\n`);
  else {
    writeFileSync(join(bin, name), `#!/bin/sh\nexec "${process.execPath}" "$(dirname "$0")/${script}" "$@"\n`);
    chmodSync(join(bin, name), 0o755);
  }
}

describe('reference PowerShell scripts', () => {
  it('there are the M06, M12, M13, M14 and M15 scripts of each company', () => {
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
      'freshmart/m14-cicd/scripts/02-create-databases.ps1',
      'freshmart/m14-cicd/scripts/05-create-deploy-identity.ps1',
      'freshmart/m14-cicd/scripts/11-create-release-identity.ps1',
      'freshmart/m14-cicd/scripts/drift-check.ps1',
      'freshmart/m14-cicd/scripts/print-sid.ps1',
      'freshmart/m14-cicd/scripts/run-sql-tests.ps1',
      'freshmart/m15-monitoring/scripts/11-send-logs.ps1',
      'freshmart/m15-monitoring/scripts/12-stop-logs.ps1',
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
      'swiftship/m14-cicd/scripts/02-create-databases.ps1',
      'swiftship/m14-cicd/scripts/05-create-deploy-identity.ps1',
      'swiftship/m14-cicd/scripts/11-create-release-identity.ps1',
      'swiftship/m14-cicd/scripts/drift-check.ps1',
      'swiftship/m14-cicd/scripts/print-sid.ps1',
      'swiftship/m14-cicd/scripts/run-sql-tests.ps1',
      'swiftship/m15-monitoring/scripts/11-send-logs.ps1',
      'swiftship/m15-monitoring/scripts/12-stop-logs.ps1',
    ]);
  });

  // Every M15 script takes its names as parameters too, so the fake az tests (FreshMart) cover both copies.
  it('the SwiftShip M15 scripts are the FreshMart ones, unchanged', () => {
    const m15 = (company: string) => join(REF, company, 'm15-monitoring', 'scripts');
    const names = readdirSync(m15('freshmart')).sort();
    expect(names).toEqual(['11-send-logs.ps1', '12-stop-logs.ps1']);
    expect(readdirSync(m15('swiftship')).sort()).toEqual(names);
    for (const n of names) expect(readFileSync(join(m15('swiftship'), n), 'utf8'), n).toBe(readFileSync(join(m15('freshmart'), n), 'utf8'));
  });

  // Every M14 script takes its names as parameters, so the behaviour tests below (FreshMart) cover both copies.
  it('the SwiftShip M14 scripts are the FreshMart ones, unchanged', () => {
    const m14 = (company: string) => join(REF, company, 'm14-cicd', 'scripts');
    const names = readdirSync(m14('freshmart')).sort();
    expect(readdirSync(m14('swiftship')).sort()).toEqual(names);
    for (const n of names) expect(readFileSync(join(m14('swiftship'), n), 'utf8'), n).toBe(readFileSync(join(m14('freshmart'), n), 'utf8'));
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

  it('no script makes a client secret, and a fetched access token is always masked (Plan 15 Review Focus)', () => {
    for (const f of scripts) expect(scriptSecretProblems(readFileSync(f, 'utf8')), f).toEqual([]);
  });

  it('that rule catches a client secret and an unmasked token (fixture)', () => {
    expect(scriptSecretProblems('az ad sp create-for-rbac --name x')).toEqual(['makes or takes a secret: create-for-rbac']);
    const fetch = '$token = az account get-access-token --query accessToken --output tsv';
    expect(scriptSecretProblems(fetch)).toEqual(['fetches an access token without masking it']);
    expect(scriptSecretProblems(fetch + '\nWrite-Host "::add-mask::$token"')).toEqual([]);
    expect(scriptSecretProblems('# create-for-rbac is not used')).toEqual([]);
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
    // One PowerShell for all the files: starting one per file no longer fits the time limit.
    const cmd = "$bad = 0; foreach ($f in $env:PS_FILES.Split('|')) { $e = $null; $t = $null; [void][System.Management.Automation.Language.Parser]::ParseFile($f, [ref]$t, [ref]$e); foreach ($x in $e) { \"${f}: $($x.Message)\"; $bad = 1 } }; \"parsed $($env:PS_FILES.Split('|').Count)\"; exit $bad";
    const r = spawnSync(shell, ['-NoProfile', '-Command', cmd], { encoding: 'utf8', env: { ...process.env, PS_FILES: scripts.join('|') } });
    expect({ out: r.stdout.trim(), status: r.status }).toEqual({ out: `parsed ${scripts.length}`, status: 0 });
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
} else if (line.startsWith('sql db show')) {
  if (!(state.dbs ??= []).includes(arg('--name'))) { process.stderr.write('ERROR: ResourceNotFound\n'); process.exit(3); }
  out(arg('--name'));
} else if (line.startsWith('sql db create')) { (state.dbs ??= []).push(arg('--name')); save();
} else if (line.startsWith('identity federated-credential show')) {
  if (!state.federated) { process.stderr.write('ERROR: ResourceNotFound\n'); process.exit(3); }
  out(state.federated);
} else if (line.startsWith('identity federated-credential create') || line.startsWith('identity federated-credential update')) { state.federated = arg('--subject'); save();
} else if (line.startsWith('group show')) { out('/subscriptions/sub-4444/resourceGroups/' + arg('--name'));
} else if (line.startsWith('identity show')) {
  if (!state.identity) { process.stderr.write('ERROR: ResourceNotFound\n'); process.exit(3); }
  out('client-7777');
} else if (line.startsWith('identity create')) { state.identity = true; save(); out('client-7777');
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

// A fake GitHub CLI: notes each call, then prints the subject prefix the test asks for.
const FAKE_GH = String.raw`
import { appendFileSync } from 'node:fs';
appendFileSync(process.env.FAKE_AZ_DIR + '/gh-calls.txt', process.argv.slice(2).join(' ') + '\n');
if (process.env.FAKE_GH_PREFIX === 'FAIL') process.exit(1);
console.log(process.env.FAKE_GH_PREFIX ?? '');
`;

describePs('M14 Azure scripts against a fake az, under %s', (_name, shell) => {
  const M14 = join(REF, 'freshmart', 'm14-cicd', 'scripts');
  const newDir = () => {
    const dir = mkdtempSync(join(tmpdir(), 'm14-'));
    const bin = join(dir, 'fakebin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'fake-az.mjs'), FAKE_AZ);
    writeFileSync(join(dir, 'az-calls.txt'), '');
    fakeTool(bin, 'az', 'fake-az.mjs');
    writeFileSync(join(bin, 'fake-gh.mjs'), FAKE_GH);
    writeFileSync(join(dir, 'gh-calls.txt'), '');
    fakeTool(bin, 'gh', 'fake-gh.mjs');
    return dir;
  };
  function run(dir: string, script: string, args: string[], fail = '', ghPrefix = 'repo:octo@111/fm-data-platform@222') {
    const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    const env = { ...process.env, [pathKey]: join(dir, 'fakebin') + delimiter + (process.env[pathKey] ?? ''), FAKE_AZ_DIR: dir, FAKE_AZ_FAIL: fail, FAKE_GH_PREFIX: ghPrefix };
    const lines = () => readFileSync(join(dir, 'az-calls.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
    const before = lines().length;
    const r = spawnSync(shell, ['-NoProfile', '-File', join(M14, script), ...args], { encoding: 'utf8', env });
    const calls = lines().slice(before);
    return { status: r.status, out: r.stdout + r.stderr, calls, commands: calls.map((c) => c.split(' --')[0].trim()) };
  }

  const DBS = ['-ResourceGroup', 'rg-x', '-SqlServer', 'sql-x', '-TestDatabase', 'db-test', '-ProdDatabase', 'db-prod'];

  it('02 makes both free databases, then a second run makes nothing', { timeout: 90_000 }, () => {
    const dir = newDir();
    const first = run(dir, '02-create-databases.ps1', DBS);
    expect(first.status, first.out).toBe(0);
    expect(first.commands).toEqual(['sql db show', 'sql db create', 'sql db show', 'sql db create']);
    for (const c of [first.calls[1], first.calls[3]]) {
      expect(c).toContain('--edition GeneralPurpose --family Gen5 --capacity 2 --compute-model Serverless');
      expect(c).toContain('--use-free-limit true --free-limit-exhaustion-behavior AutoPause');
    }
    expect(first.calls[1]).toContain('--name db-test');
    expect(first.calls[3]).toContain('--name db-prod');
    const second = run(dir, '02-create-databases.ps1', DBS);
    expect(second.status, second.out).toBe(0);
    expect(second.commands).toEqual(['sql db show', 'sql db show']);
  });
  it('02 stops at the first database it cannot make', { timeout: 60_000 }, () => {
    const r = run(newDir(), '02-create-databases.ps1', DBS, 'sql db create');
    expect(r.status).toBe(1);
    expect(r.commands).toEqual(['sql db show', 'sql db create']);
    expect(r.out).toContain('FAILED');
  });

  const DEPLOY = ['-ResourceGroup', 'rg-x', '-IdentityName', 'id-deploy', '-Repo', 'fm-data-platform'];
  const RELEASE = ['-ResourceGroup', 'rg-x', '-IdentityName', 'id-release', '-Issuer', 'https://issuer.example/v2.0', '-Subject', 'sc://org/project/sc-sql-prod'];
  const MAKE = ['identity show', 'identity create', 'identity federated-credential show', 'identity federated-credential create'];
  const LOOK = ['identity show', 'identity federated-credential show'];

  it('05 makes the identity and trusts only main of the repo; a second run makes nothing', { timeout: 90_000 }, () => {
    const dir = newDir();
    const first = run(dir, '05-create-deploy-identity.ps1', [...DEPLOY, '-GitHubUser', 'octo']);
    expect(first.status, first.out).toBe(0);
    expect(first.commands).toEqual([...MAKE, 'account show', 'account show']);
    expect(first.calls[3]).toContain('--issuer https://token.actions.githubusercontent.com');
    expect(first.calls[3]).toContain('--subject repo:octo@111/fm-data-platform@222:ref:refs/heads/main');
    expect(readFileSync(join(dir, 'gh-calls.txt'), 'utf8')).toContain('api repos/octo/fm-data-platform/actions/oidc/customization/sub --jq .sub_claim_prefix');
    expect(first.calls[3]).toContain('--audiences api://AzureADTokenExchange');
    expect(first.out).toContain('client-7777');
    expect(first.out).toContain('tenant-3333');
    expect(first.out).toContain('sub-4444');
    const second = run(dir, '05-create-deploy-identity.ps1', [...DEPLOY, '-GitHubUser', 'octo']);
    expect(second.status, second.out).toBe(0);
    expect(second.commands).toEqual([...LOOK, 'account show', 'account show']);
  });
  it('05 corrects the subject when the GitHub user was typed wrong the first time', { timeout: 90_000 }, () => {
    const dir = newDir();
    run(dir, '05-create-deploy-identity.ps1', [...DEPLOY, '-GitHubUser', 'typo'], '', 'repo:typo@9/fm-data-platform@222');
    const r = run(dir, '05-create-deploy-identity.ps1', [...DEPLOY, '-GitHubUser', 'octo']);
    expect(r.status, r.out).toBe(0);
    expect(r.commands).toEqual([...LOOK, 'identity federated-credential update', 'account show', 'account show']);
  });
  it('05 stops before any call while the GitHub user is still the placeholder', { timeout: 60_000 }, () => {
    const r = run(newDir(), '05-create-deploy-identity.ps1', DEPLOY);
    expect(r.status).toBe(1);
    expect(r.commands).toEqual([]);
    expect(r.out).toContain('<your-github-user>');
  });
  it('05 uses the plain name when GitHub gives no prefix (an older repository)', { timeout: 60_000 }, () => {
    const r = run(newDir(), '05-create-deploy-identity.ps1', [...DEPLOY, '-GitHubUser', 'octo'], '', '');
    expect(r.status, r.out).toBe(0);
    expect(r.calls[3]).toContain('--subject repo:octo/fm-data-platform:ref:refs/heads/main');
  });
  it('05 stops before any Azure call when GitHub does not answer', { timeout: 60_000 }, () => {
    const r = run(newDir(), '05-create-deploy-identity.ps1', [...DEPLOY, '-GitHubUser', 'octo'], '', 'FAIL');
    expect(r.status).toBe(1);
    expect(r.commands).toEqual([]);
    expect(r.out).toContain('gh auth login');
  });
  it('05 stops when the identity cannot be made', { timeout: 60_000 }, () => {
    const r = run(newDir(), '05-create-deploy-identity.ps1', [...DEPLOY, '-GitHubUser', 'octo'], 'identity create');
    expect(r.status).toBe(1);
    expect(r.commands).toEqual(['identity show', 'identity create']);
  });

  const ROLE = ['identity show', 'group show', 'role assignment list'];
  const IDS = ['account show', 'account show', 'account show'];

  it('11 makes the release identity from the issuer and subject; a second run makes nothing', { timeout: 90_000 }, () => {
    const dir = newDir();
    const first = run(dir, '11-create-release-identity.ps1', RELEASE);
    expect(first.status, first.out).toBe(0);
    expect(first.commands).toEqual(['identity show', 'identity create', ...ROLE, 'role assignment create', 'identity federated-credential show', 'identity federated-credential create', ...IDS]);
    const credential = first.calls.find((c) => c.startsWith('identity federated-credential create'))!;
    expect(credential).toContain('--issuer https://issuer.example/v2.0');
    expect(credential).toContain('--subject sc://org/project/sc-sql-prod');
    expect(credential).toContain('--audiences api://AzureADTokenExchange');
    const second = run(dir, '11-create-release-identity.ps1', RELEASE);
    expect(second.status, second.out).toBe(0);
    expect(second.commands).toEqual(['identity show', ...ROLE, 'identity federated-credential show', ...IDS]);
  });
  it('11 run without issuer and subject, then with them: the two-run path', { timeout: 90_000 }, () => {
    const dir = newDir();
    const first = run(dir, '11-create-release-identity.ps1', RELEASE.slice(0, 4));
    expect(first.status, first.out).toBe(0);
    expect(first.commands).toEqual(['identity show', 'identity create', ...ROLE, 'role assignment create', ...IDS]);
    const role = first.calls.find((c) => c.startsWith('role assignment create'))!;
    expect(role).toContain('--assignee-principal-type ServicePrincipal --role Reader --scope /subscriptions/sub-4444/resourceGroups/rg-x');
    expect(first.out).toContain('client-7777');
    expect(first.out).toContain('NEXT:');
    const second = run(dir, '11-create-release-identity.ps1', RELEASE);
    expect(second.status, second.out).toBe(0);
    expect(second.commands).toEqual(['identity show', ...ROLE, 'identity federated-credential show', 'identity federated-credential create', ...IDS]);
    expect(second.out).not.toContain('NEXT:');
  });
  it('11 refuses an issuer without a subject, before any call', { timeout: 60_000 }, () => {
    const r = run(newDir(), '11-create-release-identity.ps1', RELEASE.slice(0, 6));
    expect(r.status).toBe(1);
    expect(r.commands).toEqual([]);
  });
  it('11 stops when the Reader role cannot be given', { timeout: 60_000 }, () => {
    const r = run(newDir(), '11-create-release-identity.ps1', RELEASE, 'role assignment create');
    expect(r.status).toBe(1);
    expect(r.commands).not.toContain('identity federated-credential create');
  });
  it('11 stops when the federated credential cannot be made', { timeout: 60_000 }, () => {
    const r = run(newDir(), '11-create-release-identity.ps1', RELEASE, 'federated-credential create');
    expect(r.status).toBe(1);
    expect(r.out).toContain('FAILED');
  });

  it('print-sid turns a client id into the SID bytes SQL expects', { timeout: 60_000 }, () => {
    const r = run(newDir(), 'print-sid.ps1', ['-ClientId', '00112233-4455-6677-8899-aabbccddeeff']);
    expect(r.status, r.out).toBe(0);
    expect(r.out).toContain('0x33221100554477668899AABBCCDDEEFF');
    expect(r.commands).toEqual([]);
  });
  it('print-sid rejects text that is not a client id', { timeout: 60_000 }, () => {
    expect(run(newDir(), 'print-sid.ps1', ['-ClientId', '<client-id>']).status).toBe(1);
  });
});

/** Fake sqlpackage: logs its arguments and writes the fixture report named by FAKE_REPORT to /OutputPath. */
const FAKE_SQLPACKAGE = String.raw`
import fs from 'node:fs';
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_DIR + '/calls.txt', args.join(' ') + '\n');
if (process.env.FAKE_EXIT) process.exit(Number(process.env.FAKE_EXIT));
const out = args.find((a) => a.startsWith('/OutputPath:'));
if (out && !process.env.FAKE_NO_REPORT) fs.copyFileSync(process.env.FAKE_REPORT, out.slice('/OutputPath:'.length));
`;
/** Fake sqlcmd: logs its arguments; fails with FAKE_EXIT for the test file named by FAKE_FAIL_FILE. */
const FAKE_SQLCMD = String.raw`
import fs from 'node:fs';
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_DIR + '/calls.txt', args.join(' ') + '\n');
const file = args[args.indexOf('-i') + 1];
if (process.env.FAKE_FAIL_FILE && file.endsWith(process.env.FAKE_FAIL_FILE)) process.exit(Number(process.env.FAKE_EXIT));
`;

describePs('drift-check.ps1 and run-sql-tests.ps1 against fakes, under %s', (_name, shell) => {
  const M14 = join(REF, 'freshmart', 'm14-cicd', 'scripts');
  const FIXTURES = join(ROOT, 'site', 'tests', 'fixtures', 'cicd');
  function run(tool: 'sqlpackage' | 'sqlcmd', script: string, args: string[], extra: Record<string, string> = {}) {
    const dir = mkdtempSync(join(tmpdir(), 'm14-tool-'));
    const bin = join(dir, 'fakebin');
    mkdirSync(bin);
    writeFileSync(join(bin, `fake-${tool}.mjs`), tool === 'sqlpackage' ? FAKE_SQLPACKAGE : FAKE_SQLCMD);
    fakeTool(bin, tool, `fake-${tool}.mjs`);
    writeFileSync(join(dir, 'calls.txt'), '');
    const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    const env = { ...process.env, [pathKey]: bin + delimiter + (process.env[pathKey] ?? ''), FAKE_DIR: dir, ...extra };
    const r = spawnSync(shell, ['-NoProfile', '-File', join(M14, script), ...args], { encoding: 'utf8', env });
    return { status: r.status, out: r.stdout + r.stderr, calls: readFileSync(join(dir, 'calls.txt'), 'utf8').split(/\r?\n/).filter(Boolean), dir };
  }

  const dacpac = join(ROOT, 'site', 'tests', 'fixtures', 'cicd', 'fake.dacpac');
  const drift = (report: string, extraArgs: string[] = [], extra: Record<string, string> = {}) =>
    run('sqlpackage', 'drift-check.ps1', ['-Dacpac', dacpac, '-Server', 'sql-x', '-Database', 'db-test', ...extraArgs], { FAKE_REPORT: join(FIXTURES, report), ...extra });

  it('exits 0 on an empty report, and only ever asks for a report', { timeout: 60_000 }, () => {
    const r = drift('deploy-report-empty.xml');
    expect(r.status, r.out).toBe(0);
    expect(r.out).toContain('CLEAN');
    expect(r.calls).toHaveLength(1);
    expect(r.calls[0]).toContain('/Action:DeployReport');
    expect(r.calls[0]).toContain('/p:DropObjectsNotInSource=True');
    expect(r.calls[0]).toContain('/p:ExcludeObjectTypes=Users;Logins;RoleMembership;Permissions;DatabaseRoles');
    expect(r.calls[0]).toContain('Server=tcp:sql-x.database.windows.net,1433;Initial Catalog=db-test;Authentication=Active Directory Default;Encrypt=True;');
    expect(r.calls[0]).not.toContain('Publish');
  });
  it('exits 1 on a report with one Drop and prints the object name', { timeout: 60_000 }, () => {
    const r = drift('deploy-report-drop.xml');
    expect(r.status, r.out).toBe(1);
    expect(r.out).toMatch(/Drop\s+SqlIndex\s+\[dbo\]\.\[orders\]\.\[ix_orders_order_ts\]/);
    expect(r.out).toContain('DRIFT');
  });
  it('without -DropsOnly a waiting change is a difference too', { timeout: 60_000 }, () => {
    const r = drift('deploy-report-create.xml');
    expect(r.status, r.out).toBe(1);
    expect(r.out).toContain('[dbo].[store_targets]');
  });
  it('-DropsOnly lets waiting changes pass but still fails on something added by hand', { timeout: 90_000 }, () => {
    const waiting = drift('deploy-report-create.xml', ['-DropsOnly']);
    expect(waiting.status, waiting.out).toBe(0);
    expect(waiting.out).toContain('[dbo].[store_targets]');
    expect(drift('deploy-report-drop.xml', ['-DropsOnly']).status).toBe(1);
  });
  it.each([
    ['SqlPackage writes no report', 'deploy-report-empty.xml', { FAKE_NO_REPORT: '1' }],
    ['the file is not a deploy report', 'not-a-report.xml', {}],
  ])('fails closed when %s', { timeout: 60_000 }, (_n, report, extra: Record<string, string>) => {
    const r = drift(report, [], extra);
    expect(r.status, r.out).toBe(1);
    expect(r.out).toContain('FAILED');
    expect(r.out).not.toContain('CLEAN');
  });
  it('fails when SqlPackage fails, without saying CLEAN', { timeout: 60_000 }, () => {
    const r = drift('deploy-report-empty.xml', [], { FAKE_EXIT: '1' });
    expect(r.status).not.toBe(0);
    expect(r.out).toContain('FAILED');
    expect(r.out).not.toContain('CLEAN');
  });

  const folder = () => {
    const dir = mkdtempSync(join(tmpdir(), 'm14-sql-'));
    for (const f of ['02-second.sql', '01-first.sql', '03-third.sql']) writeFileSync(join(dir, f), 'SELECT 1;\n');
    return dir;
  };
  const tests = (path: string, extra: Record<string, string> = {}) =>
    run('sqlcmd', 'run-sql-tests.ps1', ['-Server', 'sql-x', '-Database', 'db-test', '-Folder', path], extra);

  it('runs every file in name order, signed in with Microsoft Entra', { timeout: 60_000 }, () => {
    const r = tests(folder());
    expect(r.status, r.out).toBe(0);
    expect(r.calls.map((c) => c.match(/0\d-\w+\.sql/)![0])).toEqual(['01-first.sql', '02-second.sql', '03-third.sql']);
    for (const c of r.calls) {
      expect(c).toContain('-S tcp:sql-x.database.windows.net,1433 -d db-test');
      expect(c).toContain('--authentication-method ActiveDirectoryDefault');
      expect(c).toMatch(/ -b -i /);
    }
    expect(r.out).toContain('DONE: 3 tests passed');
  });
  it('stops at the first failing file and returns its exit code', { timeout: 60_000 }, () => {
    const r = tests(folder(), { FAKE_FAIL_FILE: '02-second.sql', FAKE_EXIT: '7' });
    expect(r.status, r.out).toBe(7);
    expect(r.calls).toHaveLength(2);
    expect(r.out).toContain('FAILED  02-second.sql');
    expect(r.out).not.toContain('DONE');
  });
  it('fails when the folder has no tests', { timeout: 60_000 }, () => {
    const r = tests(mkdtempSync(join(tmpdir(), 'm14-none-')));
    expect(r.status).toBe(1);
    expect(r.calls).toEqual([]);
  });
});

// A fake az for M15: keeps the workspace and the diagnostic setting in a state file, so a second run can be seen to make nothing.
const FAKE_AZ_M15 = String.raw`
import fs from 'node:fs';
const dir = process.env.FAKE_AZ_DIR;
const args = process.argv.slice(2);
const line = args.join(' ');
fs.appendFileSync(dir + '/az-calls.txt', line + '\n');
const stateFile = dir + '/state.json';
const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { workspace: null, setting: null };
const save = () => fs.writeFileSync(stateFile, JSON.stringify(state));
const arg = (name) => { const i = args.indexOf(name); return i === -1 ? undefined : args[i + 1]; };
const out = (text) => process.stdout.write(text + '\n');
const missing = () => { process.stderr.write('ERROR: ResourceNotFound\n'); process.exit(3); };
if (process.env.FAKE_AZ_FAIL && line.includes(process.env.FAKE_AZ_FAIL)) { process.stderr.write('ERROR: fake failure\n'); process.exit(1); }
if (line.startsWith('monitor log-analytics workspace show')) { if (!state.workspace) missing(); out(line.includes('--query id') ? '/subscriptions/sub-1/resourceGroups/rg-x/workspaces/' + state.workspace : state.workspace);
} else if (line.startsWith('monitor log-analytics workspace create')) { state.workspace = arg('--workspace-name'); state.retention = arg('--retention-time'); save();
} else if (line.startsWith('monitor log-analytics workspace delete')) { state.workspace = null; save();
} else if (line.startsWith('sql db show')) { if (process.env.FAKE_NO_DB) missing(); out('/subscriptions/sub-1/resourceGroups/rg-x/servers/sql-x/databases/' + arg('--name'));
} else if (line.startsWith('monitor diagnostic-settings show')) { if (!state.setting) missing(); out(state.setting.name);
} else if (line.startsWith('monitor diagnostic-settings create')) {
  const file = (name) => fs.readFileSync(arg(name).replace(/^@/, ''), 'utf8');
  state.setting = { name: arg('--name'), resource: arg('--resource'), workspace: arg('--workspace'), logs: JSON.parse(file('--logs')), metrics: JSON.parse(file('--metrics')) }; save();
} else if (line.startsWith('monitor diagnostic-settings delete')) { state.setting = null; save();
}
`;

describePs('M15 Log Analytics scripts against a fake az, under %s', (_name, shell) => {
  const M15 = join(REF, 'freshmart', 'm15-monitoring', 'scripts');
  const newDir = () => {
    const dir = mkdtempSync(join(tmpdir(), 'm15-'));
    const bin = join(dir, 'fakebin');
    mkdirSync(bin);
    writeFileSync(join(bin, 'fake-az.mjs'), FAKE_AZ_M15);
    writeFileSync(join(dir, 'az-calls.txt'), '');
    fakeTool(bin, 'az', 'fake-az.mjs');
    return dir;
  };
  function run(dir: string, script: string, fail = '', noDb = false) {
    const pathKey = Object.keys(process.env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
    const env: NodeJS.ProcessEnv = { ...process.env, [pathKey]: join(dir, 'fakebin') + delimiter + (process.env[pathKey] ?? ''), FAKE_AZ_DIR: dir, FAKE_AZ_FAIL: fail };
    if (noDb) env.FAKE_NO_DB = '1';
    const lines = () => readFileSync(join(dir, 'az-calls.txt'), 'utf8').split(/\r?\n/).filter(Boolean);
    const before = lines().length;
    const r = spawnSync(shell, ['-NoProfile', '-File', join(M15, script), ...ARGS], { encoding: 'utf8', env });
    const calls = lines().slice(before);
    return { status: r.status, out: r.stdout + r.stderr, calls, commands: calls.map((c) => c.split(' --')[0].trim()) };
  }
  const state = (dir: string) => JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8'));
  const ARGS = ['-ResourceGroup', 'rg-x', '-SqlServer', 'sql-x', '-Database', 'sqldb-x', '-LogWorkspace', 'log-x'];

  it('11 makes the workspace, then the setting with the six logs and the Basic metric, by resource id', { timeout: 90_000 }, () => {
    const dir = newDir();
    const r = run(dir, '11-send-logs.ps1');
    expect(r.status, r.out).toBe(0);
    expect(r.commands).toEqual([
      'monitor log-analytics workspace show',
      'monitor log-analytics workspace create',
      'monitor log-analytics workspace show',
      'sql db show',
      'monitor diagnostic-settings show',
      'monitor diagnostic-settings create',
    ]);
    expect(r.calls[1]).toContain('--workspace-name log-x --retention-time 30');
    const s = state(dir);
    expect(s.setting.name).toBe('diag-to-log');
    expect(s.setting.resource).toBe('/subscriptions/sub-1/resourceGroups/rg-x/servers/sql-x/databases/sqldb-x');
    expect(s.setting.workspace).toBe('/subscriptions/sub-1/resourceGroups/rg-x/workspaces/log-x');
    expect(s.setting.logs).toEqual(['Errors', 'Deadlocks', 'Blocks', 'Timeouts', 'QueryStoreRuntimeStatistics', 'QueryStoreWaitStatistics'].map((category) => ({ category, enabled: true })));
    expect(s.setting.metrics).toEqual([{ category: 'Basic', enabled: true }]);
    expect(r.out).not.toMatch(/key/i);
  });
  it('11 run again makes nothing', { timeout: 90_000 }, () => {
    const dir = newDir();
    run(dir, '11-send-logs.ps1');
    const second = run(dir, '11-send-logs.ps1');
    expect(second.status, second.out).toBe(0);
    expect(second.commands).toEqual(['monitor log-analytics workspace show', 'sql db show', 'monitor diagnostic-settings show']);
    expect(second.out).toContain('EXISTS  workspace log-x');
  });
  it('11 stops when the workspace cannot be made, and when the database is missing', { timeout: 90_000 }, () => {
    const a = run(newDir(), '11-send-logs.ps1', 'workspace create');
    expect(a.status).toBe(1);
    expect(a.commands).toEqual(['monitor log-analytics workspace show', 'monitor log-analytics workspace create']);
    const b = run(newDir(), '11-send-logs.ps1', '', true);
    expect(b.status).toBe(1);
    expect(b.commands).not.toContain('monitor diagnostic-settings create');
  });
  it('12 deletes the setting, then the workspace; a second run deletes nothing', { timeout: 90_000 }, () => {
    const dir = newDir();
    run(dir, '11-send-logs.ps1');
    const first = run(dir, '12-stop-logs.ps1');
    expect(first.status, first.out).toBe(0);
    expect(first.commands).toEqual([
      'sql db show',
      'monitor diagnostic-settings show',
      'monitor diagnostic-settings delete',
      'monitor log-analytics workspace show',
      'monitor log-analytics workspace delete',
    ]);
    expect(first.calls[4]).toContain('--yes');
    expect(first.calls[4]).not.toMatch(/--force/);
    expect(state(dir)).toMatchObject({ workspace: null, setting: null });
    const second = run(dir, '12-stop-logs.ps1');
    expect(second.status, second.out).toBe(0);
    expect(second.commands).toEqual(['sql db show', 'monitor diagnostic-settings show', 'monitor log-analytics workspace show']);
  });
  it('12 is safe when the database is gone and when only the workspace is left', { timeout: 90_000 }, () => {
    const gone = run(newDir(), '12-stop-logs.ps1', '', true);
    expect(gone.status, gone.out).toBe(0);
    expect(gone.commands).toEqual(['sql db show', 'monitor log-analytics workspace show']);
  });
  it('12 does not say DONE when a delete fails', { timeout: 90_000 }, () => {
    const dir = newDir();
    run(dir, '11-send-logs.ps1');
    const r = run(dir, '12-stop-logs.ps1', 'workspace delete');
    expect(r.status).toBe(1);
    expect(r.out).not.toContain('DONE');
    const other = newDir();
    run(other, '11-send-logs.ps1');
    const s = run(other, '12-stop-logs.ps1', 'diagnostic-settings delete');
    expect(s.status).toBe(1);
    expect(s.commands).not.toContain('monitor log-analytics workspace delete');
  });
});

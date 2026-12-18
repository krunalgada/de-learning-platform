import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync, existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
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

/** Code lines (30+ characters, not a # comment) of the SwiftShip scripts that are not also in a FreshMart script. */
function secretScriptLines(swiftship: string[], freshmart: string[]): string[] {
  const code = (text: string) =>
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length >= 30 && !l.startsWith('#'));
  const public_ = new Set(freshmart.flatMap(code));
  return [...new Set(swiftship.flatMap(code))].filter((l) => !public_.has(l));
}

describe('secretScriptLines (fixture)', () => {
  it('keeps SwiftShip-only code lines, drops comments and lines FreshMart also has', () => {
    const shared = '$same = Get-ChildItem -Path $SourceFolder -Directory';
    const only = '$only = Get-Item -Path D:/swiftship/answer-only.txt';
    const fm = ['# FreshMart copy of the script', shared, ''].join('\n');
    const ss = ['# SwiftShip copy of the script', shared, only, '{', ''].join('\n');
    expect(secretScriptLines([ss], [fm])).toEqual([only]);
  });
});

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

  it('no code line of the SwiftShip reference scripts (.ps1) appears in site/src/content or site/public', () => {
    const read = (dir: string) => walk(dir).filter((f) => f.endsWith('.ps1') && !/[\\/](bin|obj)[\\/]/.test(f)).map((f) => readFileSync(f, 'utf8'));
    const ssScripts = read(join(ROOT, 'evaluation', 'reference', 'swiftship'));
    expect(ssScripts.length).toBeGreaterThanOrEqual(1); // the guarded material must exist
    const lines = secretScriptLines(ssScripts, read(join(ROOT, 'evaluation', 'reference', 'freshmart')));
    const files = [...walk(join(SITE, 'src', 'content')), ...walk(join(SITE, 'public'))].filter((f) => TEXT.test(f) || /\.(ps1|csv)$/i.test(f));
    const hits: string[] = [];
    for (const f of files) {
      const text = readFileSync(f, 'utf8');
      for (const l of lines) if (text.includes(l)) hits.push(`${relative(ROOT, f)}: ${l}`);
    }
    expect(hits).toEqual([]);
  });
});

/** Plan 12 Review Focus 1: a real key or SAS token never reaches a lesson or a reference file. */
const SECRET = /SharedAccessKey=|SharedAccessSignature sr=/;
const leaksKey = (files: string[]) => files.filter((f) => SECRET.test(readFileSync(f, 'utf8')));

describe('no eventstream key or SAS token in lessons or reference files', () => {
  it('the scan catches a key and a token (fixture)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'leak-'));
    const write = (name: string, text: string) => {
      const p = join(dir, name);
      writeFileSync(p, text);
      return p;
    };
    const key = write('key.mdx', 'Endpoint=sb://x/;SharedAccessKeyName=a;' + 'SharedAccessKey' + '=abc');
    const sas = write('sas.sql', "SECRET = '" + 'SharedAccessSignature' + " sr=https'");
    const ok = write('ok.mdx', 'SharedAccessKeyName and SharedAccessKey are parts of a connection string.');
    expect(leaksKey([key, sas, ok])).toEqual([key, sas]);
  });
  it('no lesson .mdx and no reference file contains one', () => {
    const files = [...walk(join(SITE, 'src', 'content')).filter((f) => f.endsWith('.mdx')), ...walk(join(ROOT, 'evaluation', 'reference'))];
    expect(files.length).toBeGreaterThan(100);
    expect(leaksKey(files).map((f) => relative(ROOT, f))).toEqual([]);
  });
});


/** Plan 13 ruling G6: models are called with managed identity, so no key form appears anywhere. */
const MODEL_KEY = /api-key|"key1"/i;
const usesModelKey = (files: string[]) => files.filter((f) => MODEL_KEY.test(readFileSync(f, 'utf8')));

describe('no Azure OpenAI key form in lessons or reference files', () => {
  it('the scan catches both forms (fixture)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'leak-aoai-'));
    const write = (name: string, text: string) => {
      const p = join(dir, name);
      writeFileSync(p, text);
      return p;
    };
    const header = write('header.sql', "SECRET = '{\"" + 'api' + "-key\":\"abc\"}'");
    const list = write('list.mdx', '{ "' + 'key1' + '": "abc" }');
    const ok = write('ok.mdx', 'Keys are turned off, so there is no key to copy.');
    expect(usesModelKey([header, list, ok])).toEqual([header, list]);
  });
  it('no lesson .mdx and no reference file contains one', () => {
    const files = [...walk(join(SITE, 'src', 'content')).filter((f) => f.endsWith('.mdx')), ...walk(join(ROOT, 'evaluation', 'reference'))];
    expect(usesModelKey(files).map((f) => relative(ROOT, f))).toEqual([]);
  });
});

/** Plan 14 Review Focus 4: a certificate, a key file or an app secret never reaches a lesson or a reference file. */
const CERT_SECRET = /BEGIN CERTIFICATE|BEGIN (?:RSA |EC )?PRIVATE KEY|\.pfx\b|client_secret/i;
const leaksCert = (files: string[]) => files.filter((f) => CERT_SECRET.test(readFileSync(f, 'utf8')));

describe('no certificate, key file or client secret in lessons or reference files', () => {
  it('the scan catches each form (fixture)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'leak-cert-'));
    const write = (name: string, text: string) => {
      const p = join(dir, name);
      writeFileSync(p, text);
      return p;
    };
    const pem = write('pem.mdx', '-----' + 'BEGIN CERTIFICATE' + '-----\nMIIC');
    const pfx = write('pfx.ps1', 'Export-PfxCertificate -FilePath c:/keys/cmk' + '.pfx');
    const secret = write('secret.json', '{ "' + 'client' + '_secret": "abc" }');
    const ok = write('ok.mdx', 'The certificate stays in Cert:\\CurrentUser\\My and is never exported. No client secret is made.');
    expect(leaksCert([pem, pfx, secret, ok])).toEqual([pem, pfx, secret]);
  });
  it('no lesson .mdx and no reference file contains one', () => {
    const files = [...walk(join(SITE, 'src', 'content')).filter((f) => f.endsWith('.mdx')), ...walk(join(ROOT, 'evaluation', 'reference'))];
    expect(leaksCert(files).map((f) => relative(ROOT, f))).toEqual([]);
  });
});


/** Plan 15 Review Focus 1: no GitHub token and no SQL password in a connection string, anywhere. */
const PIPELINE_SECRET = /ghp_|github_pat_|password=/i;
const leaksPipelineSecret = (files: string[]) => files.filter((f) => PIPELINE_SECRET.test(readFileSync(f, 'utf8')));

describe('no GitHub token or connection-string password in lessons or reference files', () => {
  it('the scan catches each form (fixture)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'leak-ci-'));
    const write = (name: string, text: string) => {
      const p = join(dir, name);
      writeFileSync(p, text);
      return p;
    };
    const classic = write('classic.mdx', 'token: ' + 'ghp' + '_abc123');
    const fine = write('fine.yml', 'token: ' + 'github' + '_pat_11AAAA');
    const upper = write('upper.ps1', '$c = "Server=x;' + 'PASSWORD' + '=abc"');
    const ok = write('ok.mdx', 'The fine-grained token is pasted into Fabric only. The connection string has no password.');
    expect(leaksPipelineSecret([classic, fine, upper, ok])).toEqual([classic, fine, upper]);
  });
  it('no lesson .mdx and no reference file contains one', () => {
    const files = [...walk(join(SITE, 'src', 'content')).filter((f) => f.endsWith('.mdx')), ...walk(join(ROOT, 'evaluation', 'reference'))];
    expect(leaksPipelineSecret(files).map((f) => relative(ROOT, f))).toEqual([]);
  });
});

/** Plan 16 Review Focus (N2): the diagnostic setting points at the workspace by resource id, so no workspace key appears anywhere. */
// A bare "SharedKey" is not a leak: M06 names a storage setting that way. Only the key forms count.
const LOG_KEY = /primarySharedKey|secondarySharedKey|workspaceKey|Authorization:\s*SharedKey|["']sharedKey["']\s*:|\bSharedKey\s*=\s*["']?[A-Za-z0-9+/]{20,}/i;
const leaksLogKey = (files: string[]) => files.filter((f) => LOG_KEY.test(readFileSync(f, 'utf8')));

describe('no Log Analytics workspace key in lessons or reference files', () => {
  it('the scan catches each form (fixture)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'leak-log-'));
    const write = (name: string, text: string) => {
      const p = join(dir, name);
      writeFileSync(p, text);
      return p;
    };
    const primary = write('primary.json', '{ "' + 'primary' + 'SharedKey": "abc" }');
    const shared = write('shared.ps1', 'Authorization: ' + 'Shared' + 'Key abc123:sig');
    const workspace = write('workspace.mdx', 'send the ' + 'workspace' + 'Key to the agent');
    const ok = write('ok.mdx', 'The setting points at the workspace by its resource id, so there is no key to copy. The column SharedKey:allowSharedKeyAccess is a storage setting.');
    expect(leaksLogKey([primary, shared, workspace, ok])).toEqual([primary, shared, workspace]);
  });
  it('no lesson .mdx and no reference file contains one', () => {
    const files = [...walk(join(SITE, 'src', 'content')).filter((f) => f.endsWith('.mdx')), ...walk(join(ROOT, 'evaluation', 'reference'))];
    expect(leaksLogKey(files).map((f) => relative(ROOT, f))).toEqual([]);
  });
});

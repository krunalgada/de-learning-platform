import { describe, it, expect } from 'vitest';
import { resolveNames, resolveSwiftShipNames, sanitizeSettings, validateName, substitute, findTokens } from '../../src/lib/names';

describe('names', () => {
  it('defaults resolve', () => {
    const n = resolveNames({ base: {}, overrides: {} });
    expect(n.RG).toBe('rg-fm-dev');
    expect(n.SQL_SERVER).toBe('sql-fm-ab-dev');
    expect(n.STORAGE).toBe('stfmabdev');
    expect(n.LAKEHOUSE).toBe('lh_fm');
    expect(n.WAREHOUSE).toBe('wh_fm');
    expect(n.REPO).toBe('fm-data-platform');
    expect(n.EVENTHOUSE).toBe('eh_fm');
    expect(validateName('EVENTHOUSE', 'eh-fm')).toEqual(expect.any(String));
    expect(validateName('EVENTHOUSE', 'eh_fm')).toBeNull();
  });
  it('AOAI is a web-address-safe derived name', () => {
    expect(resolveNames({ base: {}, overrides: {} }).AOAI).toBe('oai-fm-ab-dev');
    expect(resolveSwiftShipNames({ base: {}, overrides: {} }).AOAI).toBe('oai-ss-ab-dev');
    expect(validateName('AOAI', 'oai-fm-ab-dev')).toBeNull();
    expect(validateName('AOAI', 'oai_FM')).toEqual(expect.any(String));
    expect(validateName('AOAI', 'o')).toEqual(expect.any(String));
    expect(validateName('AOAI', 'a'.repeat(65))).toEqual(expect.any(String));
  });
  it('base change flows into derived', () => {
    const n = resolveNames({ base: { PROJECT: 'ss', LEARNER: 'kp', ENV: 'test' }, overrides: {} });
    expect(n.STORAGE).toBe('stsskptest');
    expect(n.RG).toBe('rg-ss-test');
  });
  it('override wins', () => {
    const n = resolveNames({ base: {}, overrides: { RG: 'rg-my-own' } });
    expect(n.RG).toBe('rg-my-own');
    expect(n.STORAGE).toBe('stfmabdev');
  });
  it('blank values fall back to defaults', () => {
    const n = resolveNames({ base: { PROJECT: '  ' }, overrides: { RG: '' } });
    expect(n.RG).toBe('rg-fm-dev');
  });
  it('validateName rejects', () => {
    expect(validateName('LEARNER', 'KP')).toEqual(expect.any(String));
    expect(validateName('STORAGE', 'st-fm-ab')).toEqual(expect.any(String));
    expect(validateName('STORAGE', 's'.repeat(25))).toEqual(expect.any(String));
    expect(validateName('RG', 'rg.')).toEqual(expect.any(String));
    expect(validateName('SQL_DB', '   ')).toEqual(expect.any(String));
    expect(validateName('RG', 'a{{b')).toEqual(expect.any(String));
    expect(validateName('WAREHOUSE', '1wh')).toEqual(expect.any(String));
    expect(validateName('WAREHOUSE', 'wh_fm')).toBeNull();
    expect(validateName('LEARNER', 'kp')).toBeNull();
    expect(validateName('SQL_SERVER', 'sql-fm-ab-dev')).toBeNull();
  });
  it('substitute replaces known, keeps unknown', () => {
    const n = resolveNames({ base: {}, overrides: {} });
    expect(substitute('{{RG}} {{RGG}}', n)).toBe('rg-fm-dev {{RGG}}');
  });
  it('findTokens', () => {
    expect(findTokens('a {{RG}} b {{X_Y}} {{RG}}')).toEqual(['RG', 'X_Y']);
  });
  it('non-string stored values resolve to defaults without throwing', () => {
    const bad = { base: { LEARNER: 5, PROJECT: null, ENV: { x: 1 }, REGION: ['a'] }, overrides: { RG: 42, STORAGE: true } };
    expect(() => resolveNames(bad as never)).not.toThrow();
    const n = resolveNames(sanitizeSettings(bad));
    expect(n.LEARNER).toBe('ab');
    expect(n.RG).toBe('rg-fm-dev');
    expect(n.STORAGE).toBe('stfmabdev');
  });
  it('sanitizeSettings keeps valid strings, drops invalid ones, tolerates junk', () => {
    expect(sanitizeSettings({ base: { LEARNER: 'kp', PROJECT: 'TOO LONG!!' }, overrides: { RG: 'rg-mine' } })).toEqual({
      base: { LEARNER: 'kp' },
      overrides: { RG: 'rg-mine' },
    });
    for (const junk of [null, undefined, 'x', 7, [], { base: 3, overrides: 'y' }]) {
      expect(sanitizeSettings(junk)).toEqual({ base: {}, overrides: {} });
    }
  });
  it('SS_PROJECT defaults to ss and is a known token', () => {
    const n = resolveNames({ base: {}, overrides: {} });
    expect(n.SS_PROJECT).toBe('ss');
    expect(validateName('SS_PROJECT', 'ABC')).toEqual(expect.any(String));
    expect(validateName('SS_PROJECT', 'xyz')).toBeNull();
  });
  it('resolveSwiftShipNames uses SS_PROJECT and the derived templates', () => {
    const n = resolveSwiftShipNames({ base: {}, overrides: {} });
    expect(n.PROJECT).toBe('ss');
    expect(n.RG).toBe('rg-ss-dev');
    expect(n.STORAGE).toBe('stssabdev');
    expect(n.REPO).toBe('ss-data-platform');
  });
  it('resolveSwiftShipNames keeps shared base values, ignores FreshMart overrides', () => {
    const n = resolveSwiftShipNames({
      base: { PROJECT: 'abc', SS_PROJECT: 'xyz', LEARNER: 'kp', ENV: 'test' },
      overrides: { RG: 'rg-my-own' },
    });
    expect(n.RG).toBe('rg-xyz-test');
    expect(n.SQL_SERVER).toBe('sql-xyz-kp-test');
    expect(n.PROJECT).toBe('xyz');
    expect(n.SS_PROJECT).toBe('xyz');
    expect(resolveNames({ base: { PROJECT: 'abc' }, overrides: { RG: 'rg-my-own' } }).RG).toBe('rg-my-own');
  });
  it('SG5 security tokens: defaults, SwiftShip scope and validation', () => {
    const n = resolveNames({ base: {}, overrides: {} });
    expect(n.TEST_USER).toBe('manager.ab');
    expect(n.MANAGERS_GROUP).toBe('sg-managers-dev');
    expect(n.DATA_OWNERS_GROUP).toBe('sg-data-owners-dev');
    expect(n.API_APP).toBe('api-fm-dev');
    const ss = resolveSwiftShipNames({ base: { LEARNER: 'kp', ENV: 'test' }, overrides: {} });
    // the user and the groups are shared by both companies (SG2); only the API app follows the project code
    expect(ss.TEST_USER).toBe('manager.kp');
    expect(ss.MANAGERS_GROUP).toBe('sg-managers-test');
    expect(ss.DATA_OWNERS_GROUP).toBe('sg-data-owners-test');
    expect(ss.API_APP).toBe('api-ss-test');
    expect(validateName('TEST_USER', 'manager.ab')).toBeNull();
    expect(validateName('TEST_USER', 'manager@x')).toEqual(expect.any(String));
    expect(validateName('MANAGERS_GROUP', 'sg-managers-dev')).toBeNull();
    expect(validateName('MANAGERS_GROUP', '-bad')).toEqual(expect.any(String));
    expect(validateName('DATA_OWNERS_GROUP', 'sg data')).toEqual(expect.any(String));
    expect(validateName('API_APP', 'api-fm-dev')).toBeNull();
    expect(validateName('API_APP', '')).toEqual(expect.any(String));
  });
  it('CD5 CI/CD tokens: defaults, SwiftShip scope and validation', () => {
    const n = resolveNames({ base: {}, overrides: {} });
    expect(n.SQL_DB_TEST).toBe('sqldb-fm-test');
    expect(n.SQL_DB_PROD).toBe('sqldb-fm-prod');
    expect(n.WORKSPACE_TEST).toBe('ws-fm-test');
    expect(n.WORKSPACE_PROD).toBe('ws-fm-prod');
    expect(n.DEPLOY_ID).toBe('id-fm-deploy-test');
    expect(n.RELEASE_ID).toBe('id-fm-release-prod');
    expect(n.DEVOPS_ORG).toBe('ab-learning');
    expect(n.DEVOPS_PROJECT).toBe('fm-release');
    // test and prod are fixed words, not {{ENV}}
    expect(resolveNames({ base: { ENV: 'uat' }, overrides: {} }).SQL_DB_TEST).toBe('sqldb-fm-test');
    const ss = resolveSwiftShipNames({ base: { LEARNER: 'kp' }, overrides: {} });
    expect(ss.SQL_DB_PROD).toBe('sqldb-ss-prod');
    expect(ss.DEVOPS_ORG).toBe('kp-learning'); // one organization, a project per company
    expect(ss.DEVOPS_PROJECT).toBe('ss-release');
    for (const t of ['SQL_DB_TEST', 'SQL_DB_PROD', 'WORKSPACE_TEST', 'WORKSPACE_PROD', 'DEPLOY_ID', 'RELEASE_ID', 'DEVOPS_ORG', 'DEVOPS_PROJECT'] as const) {
      expect(validateName(t, n[t])).toBeNull();
      expect(validateName(t, '   ')).toEqual(expect.any(String));
    }
    expect(validateName('DEPLOY_ID', 'id fm')).toEqual(expect.any(String));
    expect(validateName('DEVOPS_ORG', 'ab_learning')).toEqual(expect.any(String));
    expect(validateName('DEVOPS_ORG', 'a'.repeat(51))).toEqual(expect.any(String));
  });
  it('MO6 LOG_WORKSPACE token: default, SwiftShip scope and validation', () => {
    expect(resolveNames({ base: {}, overrides: {} }).LOG_WORKSPACE).toBe('log-fm-dev');
    expect(resolveSwiftShipNames({ base: { LEARNER: 'kp' }, overrides: {} }).LOG_WORKSPACE).toBe('log-ss-dev');
    expect(validateName('LOG_WORKSPACE', 'log-fm-dev')).toBeNull();
    expect(validateName('LOG_WORKSPACE', 'log_fm')).toEqual(expect.any(String));
    expect(validateName('LOG_WORKSPACE', '-log-fm')).toEqual(expect.any(String));
    expect(validateName('LOG_WORKSPACE', 'abc')).toEqual(expect.any(String));
  });
});

import { describe, it, expect } from 'vitest';
import { resolveNames, sanitizeSettings, validateName, substitute, findTokens } from '../../src/lib/names';

describe('names', () => {
  it('defaults resolve', () => {
    const n = resolveNames({ base: {}, overrides: {} });
    expect(n.RG).toBe('rg-fm-dev');
    expect(n.SQL_SERVER).toBe('sql-fm-ab-dev');
    expect(n.STORAGE).toBe('stfmabdev');
    expect(n.LAKEHOUSE).toBe('lh_fm');
    expect(n.REPO).toBe('fm-data-platform');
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
});

import { describe, it, expect } from 'vitest';
import { resolveNames, validateName, substitute, findTokens } from '../../src/lib/names';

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
});

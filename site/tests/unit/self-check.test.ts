import { describe, it, expect } from 'vitest';
import { toggle, countDone, moduleOf } from '../../src/lib/self-check';

describe('self-check helpers', () => {
  it('toggle adds then removes an item without touching other lessons', () => {
    const start = { 'M03-L01': ['a'] };
    const added = toggle(start, 'M99-L01', 'x');
    expect(added).toEqual({ 'M03-L01': ['a'], 'M99-L01': ['x'] });
    expect(start).toEqual({ 'M03-L01': ['a'] });
    expect(toggle(added, 'M99-L01', 'x')).toEqual({ 'M03-L01': ['a'], 'M99-L01': [] });
  });

  it('toggle tolerates junk state', () => {
    expect(toggle(null as never, 'M99-L01', 'x')).toEqual({ 'M99-L01': ['x'] });
    expect(toggle({ 'M99-L01': 'oops' } as never, 'M99-L01', 'x')).toEqual({ 'M99-L01': ['x'] });
  });

  it('countDone counts only ids in the rubric list and ignores unknown lessons', () => {
    expect(countDone({ L: ['a', 'b'] }, 'L', ['a', 'b'])).toBe(2);
    expect(countDone({ L: ['a', 'b', 'c'] }, 'L', ['a', 'b'])).toBe(2);
    expect(countDone({}, 'L', ['a', 'b'])).toBe(0);
  });

  it('countDone ignores a stale stored id that is no longer in the rubric', () => {
    expect(countDone({ L: ['gone', 'a'] }, 'L', ['a', 'b'])).toBe(1);
    expect(countDone({ L: ['gone'] }, 'L', ['a'])).toBe(0);
    expect(countDone({ L: ['a', 'a'] }, 'L', ['a', 'b'])).toBe(1);
  });

  it('moduleOf returns the module id of a lesson id', () => {
    expect(moduleOf('M03-L01')).toBe('M03');
  });
});

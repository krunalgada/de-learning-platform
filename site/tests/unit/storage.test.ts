import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../../src/lib/storage';

function fakeBackend(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => { m.delete(k); },
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
  };
}

describe('storage', () => {
  it('set then get round-trips objects', () => {
    const s = createStore(fakeBackend());
    s.set('names', { LEARNER: 'kp' });
    expect(s.get('names', {})).toEqual({ LEARNER: 'kp' });
  });

  it('prefixes keys with delp:', () => {
    const b = fakeBackend();
    createStore(b).set('x', 1);
    expect(b.getItem('delp:x')).toBe('1');
  });

  it('returns fallback for missing or corrupt JSON', () => {
    const b = fakeBackend();
    const s = createStore(b);
    expect(s.get('missing', 7)).toBe(7);
    b.setItem('delp:x', '{not json');
    expect(s.get('x', 5)).toBe(5);
  });

  it('falls back to memory when backend throws', () => {
    const bad = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
      removeItem: () => { throw new Error('denied'); },
    } as unknown as Storage;
    const s = createStore(bad);
    expect(() => s.set('a', 1)).not.toThrow();
    expect(s.get('a', 0)).toBe(1);
  });

  it('subscribe fires on set and unsubscribe stops it', () => {
    const s = createStore(fakeBackend());
    const cb = vi.fn();
    const off = s.subscribe('k', cb);
    s.set('k', 2);
    expect(cb).toHaveBeenCalledWith(2);
    off();
    s.set('k', 3);
    expect(cb).toHaveBeenCalledTimes(1);
  });
});

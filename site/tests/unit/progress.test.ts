import { describe, it, expect, beforeEach } from 'vitest';
import { store } from '../../src/lib/storage';
import {
  PROGRESS_KEY,
  LAST_VISITED_KEY,
  isDone,
  setDone,
  lessonProgress,
  setLastVisited,
  getLastVisited,
} from '../../src/lib/progress';

describe('progress', () => {
  beforeEach(() => {
    store.remove(PROGRESS_KEY);
    store.remove(LAST_VISITED_KEY);
  });

  it('setDone/isDone round trip', () => {
    expect(isDone('M00-L01', 'a')).toBe(false);
    setDone('M00-L01', 'a', true);
    expect(isDone('M00-L01', 'a')).toBe(true);
    expect(isDone('M00-L02', 'a')).toBe(false);
    setDone('M00-L01', 'a', false);
    expect(isDone('M00-L01', 'a')).toBe(false);
  });

  it('lessonProgress ignores removed step ids', () => {
    setDone('M00-L01', 'a', true);
    setDone('M00-L01', 'b', true);
    setDone('M00-L01', 'old', true);
    expect(lessonProgress('M00-L01', ['a', 'b', 'c'])).toEqual({ done: 2, total: 3 });
  });

  it('last visited round trip', () => {
    expect(getLastVisited()).toBeNull();
    setLastVisited('/about/lesson-components/');
    expect(getLastVisited()).toBe('/about/lesson-components/');
  });
});

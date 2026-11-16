/** Ticked self-check item ids per lesson id. Pure helpers: the page script owns the store. */
export type SelfCheckState = Record<string, string[]>;

export const SELF_CHECK_KEY = 'selfcheck';

function clean(state: unknown): SelfCheckState {
  return state && typeof state === 'object' && !Array.isArray(state) ? (state as SelfCheckState) : {};
}

function ids(state: SelfCheckState, lessonId: string): string[] {
  const v = state[lessonId];
  return Array.isArray(v) ? v : [];
}

export function toggle(state: SelfCheckState, lessonId: string, itemId: string): SelfCheckState {
  const s = clean(state);
  const current = ids(s, lessonId);
  const next = current.includes(itemId) ? current.filter((i) => i !== itemId) : [...current, itemId];
  return { ...s, [lessonId]: next };
}

export function countDone(state: SelfCheckState, lessonId: string, total: number): number {
  return Math.min(ids(clean(state), lessonId).length, total);
}

export function isTicked(state: SelfCheckState, lessonId: string, itemId: string): boolean {
  return ids(clean(state), lessonId).includes(itemId);
}

/** "M03-L01" -> "M03": what the learner passes to `python check.py`. */
export function moduleOf(lessonId: string): string {
  return lessonId.split('-')[0];
}

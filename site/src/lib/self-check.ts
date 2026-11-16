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

/** How many of the rubric's items (`validIds`) are ticked. Stale stored ids that left the rubric do not count. */
export function countDone(state: SelfCheckState, lessonId: string, validIds: string[]): number {
  const ticked = new Set(ids(clean(state), lessonId));
  return validIds.filter((id) => ticked.has(id)).length;
}

export function isTicked(state: SelfCheckState, lessonId: string, itemId: string): boolean {
  return ids(clean(state), lessonId).includes(itemId);
}

/** "M03-L01" -> "M03": what the learner passes to `python check.py`. */
export function moduleOf(lessonId: string): string {
  return lessonId.split('-')[0];
}

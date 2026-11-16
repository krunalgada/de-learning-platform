import { store } from './storage';

export const PROGRESS_KEY = 'progress';
export const FOCUS_KEY = 'focus';
export const LAST_VISITED_KEY = 'last-visited';

/** Done step ids per lesson id. */
type ProgressMap = Record<string, string[]>;

function read(): ProgressMap {
  const raw = store.get<unknown>(PROGRESS_KEY, {});
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as ProgressMap) : {};
}

function doneIds(lessonId: string): string[] {
  const ids = read()[lessonId];
  return Array.isArray(ids) ? ids : [];
}

export function isDone(lessonId: string, stepId: string): boolean {
  return doneIds(lessonId).includes(stepId);
}

export function setDone(lessonId: string, stepId: string, done: boolean): void {
  const rest = doneIds(lessonId).filter((id) => id !== stepId);
  store.set(PROGRESS_KEY, { ...read(), [lessonId]: done ? [...rest, stepId] : rest });
}

/** Counts only ids in `stepIds`, so steps removed from a lesson stop counting. */
export function lessonProgress(lessonId: string, stepIds: string[]): { done: number; total: number } {
  const done = doneIds(lessonId);
  return { done: stepIds.filter((id) => done.includes(id)).length, total: stepIds.length };
}

export function setLastVisited(path: string): void {
  store.set(LAST_VISITED_KEY, path);
}

export function getLastVisited(): string | null {
  const v = store.get<unknown>(LAST_VISITED_KEY, null);
  return typeof v === 'string' ? v : null;
}

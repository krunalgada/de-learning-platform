// Zod-free on purpose: the browser script imports this, so it must not pull the schema in.
import type { CompareData } from './compare';

/**
 * Sums the points of the chosen answers. `answers` maps question id -> answer index.
 * Unknown question ids are ignored; out-of-range or missing answers count as unanswered.
 * `winners` are all options tied on the top score, and stay empty until every question is answered.
 */
export function pickOption(
  compare: CompareData,
  answers: Record<string, number>,
): { winners: string[]; complete: boolean } {
  const questions = compare.picker?.questions ?? [];
  const totals = new Map(compare.options.map((o) => [o.id, 0]));
  let complete = questions.length > 0;
  for (const q of questions) {
    const idx = answers[q.id];
    const answer = Number.isInteger(idx) ? q.answers[idx] : undefined;
    if (!answer) {
      complete = false;
      continue;
    }
    for (const [id, pts] of Object.entries(answer.points)) {
      if (totals.has(id)) totals.set(id, totals.get(id)! + pts);
    }
  }
  if (!complete) return { winners: [], complete: false };
  const top = Math.max(...totals.values());
  return { winners: compare.options.filter((o) => totals.get(o.id) === top).map((o) => o.id), complete: true };
}

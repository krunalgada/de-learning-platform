import { z } from 'astro/zod';

const optionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  summary: z.string().min(1),
  goodFor: z.array(z.string().min(1)).min(1),
  watchOut: z.array(z.string().min(1)).min(1),
});

const answerSchema = z.object({
  text: z.string().min(1),
  points: z.record(z.string(), z.number()),
});

const questionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  answers: z.array(answerSchema).min(2, 'each question needs at least 2 answers').max(4, 'each question can have at most 4 answers'),
});

/** 2-4 options side by side, with an optional "which one should I use?" picker. */
export const compareSchema = z
  .object({
    title: z.string().min(1),
    options: z.array(optionSchema).min(2).max(4),
    picker: z.object({ questions: z.array(questionSchema).min(1).max(3) }).optional(),
  })
  .superRefine((compare, ctx) => {
    const optionIds = new Set<string>();
    compare.options.forEach((o, i) => {
      if (optionIds.has(o.id)) {
        ctx.addIssue({ code: 'custom', path: ['options', i, 'id'], message: `duplicate option id "${o.id}"` });
      }
      optionIds.add(o.id);
    });
    const questionIds = new Set<string>();
    compare.picker?.questions.forEach((q, qi) => {
      if (questionIds.has(q.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['picker', 'questions', qi, 'id'],
          message: `duplicate question id "${q.id}"`,
        });
      }
      questionIds.add(q.id);
      if (q.answers.length < 2 || q.answers.length > 4) {
        ctx.addIssue({
          code: 'custom',
          path: ['picker', 'questions', qi, 'answers'],
          message: `question "${q.id}" must have 2-4 answers`,
        });
      }
      q.answers.forEach((a, ai) => {
        for (const key of Object.keys(a.points)) {
          if (!optionIds.has(key)) {
            ctx.addIssue({
              code: 'custom',
              path: ['picker', 'questions', qi, 'answers', ai, 'points', key],
              message: `question "${q.id}" answer ${ai + 1} gives points to unknown option id "${key}"`,
            });
          }
        }
      });
    });
  });

export type CompareData = z.infer<typeof compareSchema>;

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

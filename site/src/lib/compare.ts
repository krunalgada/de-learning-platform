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
  answers: z.array(answerSchema),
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
        if (!Object.values(a.points).some((n) => n > 0)) {
          ctx.addIssue({
            code: 'custom',
            path: ['picker', 'questions', qi, 'answers', ai, 'points'],
            message: `question "${q.id}" answer ${ai + 1} must give at least one option a positive point`,
          });
        }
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

export { pickOption } from './compare-pick';

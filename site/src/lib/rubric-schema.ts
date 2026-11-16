// Erasable TypeScript only: imported by plain Node scripts (scripts/build-rubrics.mjs).
import { z } from 'astro/zod';

const kebab = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be kebab-case (lowercase words joined by hyphens)');
const base = { id: kebab, label: z.string().min(1), hint: z.string().min(1) };
const path = z.string().min(1);

export const checkSchema = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('file_exists'), path }),
  z.object({
    ...base,
    type: z.literal('mermaid_entities'),
    path,
    diagram: z.enum(['erDiagram', 'flowchart']),
    entities: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    ...base,
    type: z.literal('mermaid_relationships'),
    path,
    pairs: z.array(z.tuple([z.string().min(1), z.string().min(1)])).min(1),
  }),
  z.object({ ...base, type: z.literal('mermaid_keys'), path, entities: z.array(z.string().min(1)).min(1) }),
  z.object({
    ...base,
    type: z.literal('sql_defines'),
    path,
    objects: z.array(z.object({ kind: z.enum(['table', 'view', 'procedure']), name: z.string().min(1) })).min(1),
  }),
  z.object({ ...base, type: z.literal('git_min_commits'), count: z.number().int().min(1) }),
  z.object({ ...base, type: z.literal('git_branch_merged'), pattern: z.string().min(1) }),
  z.object({ ...base, type: z.literal('git_min_merges'), count: z.number().int().min(1) }),
  z.object({ ...base, type: z.literal('git_conflict_resolved') }),
]);

export const selfCheckSchema = z.object({
  id: kebab,
  question: z.string().min(1),
  goodExample: z.string().min(1),
});

/** One rubric file, evaluation/rubrics/<lessonId>.yml. Compiled to JSON for learner-template/check.py. */
export const rubricSchema = z
  .object({
    lessonId: z.string().regex(/^M\d{2}-L\d{2}$/, 'must look like M03-L01'),
    title: z.string().min(1),
    checks: z.array(checkSchema),
    selfCheck: z.array(selfCheckSchema),
  })
  .superRefine((r, ctx) => {
    const seen = new Set<string>();
    r.checks.forEach((c, i) => {
      if (seen.has(c.id)) {
        ctx.addIssue({ code: 'custom', path: ['checks', i, 'id'], message: `duplicate check id "${c.id}"` });
      }
      seen.add(c.id);
    });
  });

export type Check = z.infer<typeof checkSchema>;
export type Rubric = z.infer<typeof rubricSchema>;

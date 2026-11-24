// Erasable TypeScript only: imported by plain Node scripts (scripts/build-rubrics.mjs).
import { z } from 'astro/zod';

const kebab = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be kebab-case (lowercase words joined by hyphens)');
// check.py prints plain ASCII (Windows consoles), so title/label/hint/section must be ASCII.
const ascii = z.string().min(1).regex(/^[\x00-\x7f]*$/, 'must be plain ASCII (no curly quotes, en dashes or accents): check.py prints ASCII only');
// selfCheck text renders inside <SwiftShip>, where {{TOKENS}} would turn a FreshMart example into SwiftShip names.
const noTokens = z.string().min(1).refine((s) => !s.includes('{{'), 'must not contain {{TOKENS}}: FreshMart examples keep FreshMart names');
const base = { id: kebab, label: ascii, hint: ascii, section: ascii.optional() };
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
    objects: z.array(z.object({ kind: z.enum(['table', 'view', 'procedure', 'function', 'trigger', 'sequence', 'index']), name: z.string().min(1) })).min(1),
  }),
  z.object({ ...base, type: z.literal('git_min_commits'), count: z.number().int().min(1) }),
  z.object({ ...base, type: z.literal('git_branch_merged'), pattern: z.string().min(1) }),
  z.object({ ...base, type: z.literal('git_min_merges'), count: z.number().int().min(1) }),
  z.object({ ...base, type: z.literal('git_conflict_resolved') }),
  z.object({
    ...base,
    type: z.literal('command_works'),
    command: z.array(z.string().regex(/^[ -~]+$/, 'must be printable ASCII: check.py prints the tool name')).min(1),
    minVersion: z.string().regex(/^\d+(\.\d+)*$/).optional(),
    timeoutSeconds: z.number().int().min(5).max(600).optional(),
  }),
]);

export const selfCheckSchema = z.object({
  id: kebab,
  question: noTokens,
  goodExample: noTokens,
});

/** One rubric file, evaluation/rubrics/<lessonId>.yml. Compiled to JSON for learner-template/check.py. */
export const rubricSchema = z
  .object({
    lessonId: z.string().regex(/^M\d{2}-L\d{2}$/, 'must look like M03-L01'),
    title: ascii,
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

import { z } from 'astro/zod';

/**
 * One exam file, src/data/exams/dp-<n>.yml. `summary` is our own short wording of the skill
 * (never copied from Microsoft). Skill ids look like 1.1.1, group ids 1.1, domain ids 1.
 * scripts/check-coverage.mjs re-checks the shape in plain Node, so keep the two in step.
 */
export const examSchema = z.object({
  exam: z.enum(['DP-600', 'DP-700', 'DP-800']),
  title: z.string().min(1),
  skillsAsOf: z.coerce.date(),
  studyGuideUrl: z.string().url(),
  practiceAssessmentUrl: z.string().url().optional(),
  fetchedOn: z.coerce.date(),
  domains: z.array(
    z.object({
      id: z.string().regex(/^\d+$/),
      name: z.string().min(1),
      weight: z.string().min(1),
      groups: z.array(
        z.object({
          id: z.string().regex(/^\d+\.\d+$/),
          name: z.string().min(1),
          skills: z.array(
            z.object({
              id: z.string().regex(/^\d+\.\d+\.\d+$/),
              summary: z.string().min(1),
              learnModules: z.array(z.string().min(1)),
            }),
          ),
        }),
      ),
    }),
  ),
  learnModules: z.array(
    z.object({
      id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Learn module ids are lowercase slugs'),
      title: z.string().min(1),
      url: z.string().url(),
      hasLab: z.boolean(),
      labUrl: z.string().url().optional(),
    }),
  ),
  fetchErrors: z.array(z.string()).optional(),
});

export type Exam = z.infer<typeof examSchema>;

/** One coverage.yml entry; see scripts/check-coverage.mjs for the rules per status. */
export const coverageEntrySchema = z.object({
  status: z.enum(['covered', 'planned', 'excluded']),
  lessons: z.array(z.string()).optional(),
  module: z.string().optional(),
  reason: z.string().optional(),
  /** How the lesson part is delivered; hands-on when absent. read-only = a walkthrough the learner reads or watches. */
  delivery: z.enum(['hands-on', 'read-only']).optional(),
  /** Plain-English instruction for the Plan 4 lesson author. */
  note: z.string().min(1).optional(),
});

export const coverageSchema = z.object({
  skills: z.record(z.string(), coverageEntrySchema),
  learnModules: z.record(z.string(), coverageEntrySchema),
});

export type CoverageEntry = z.infer<typeof coverageEntrySchema>;
export type Coverage = z.infer<typeof coverageSchema>;

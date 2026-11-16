import { z } from 'astro/zod';

const lifecycleStep = z.string().nullable();

/** Extra frontmatter fields for lesson pages. All optional here; scripts/check-content.mjs enforces completeness. */
export const lessonFields = z.object({
  lessonId: z.string().regex(/^M\d{2}-L\d{2}$/).optional(),
  module: z.string().regex(/^M\d{2}$/).optional(),
  useCase: z.enum(['freshmart', 'swiftship', 'both']).optional(),
  estMinutes: z.number().int().min(5).max(40).optional(),
  costNote: z.string().optional(),
  lastVerified: z.coerce.date().optional(),
  lifecycle: z
    .object({
      project: lifecycleStep,
      sdlc: lifecycleStep,
      dataEngineering: lifecycleStep,
      reporting: lifecycleStep,
    })
    .optional(),
  exams: z
    .array(
      z.object({
        exam: z.enum(['DP-600', 'DP-700', 'DP-800']),
        skill: z.string().regex(/^\d+\.\d+\.\d+$/),
      }),
    )
    .optional(),
  prerequisites: z.array(z.string()).optional(),
  whereAmI: z.string().optional(),
});

import { z } from 'astro/zod';

const nodeSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  x: z.number(),
  y: z.number(),
});

const edgeSchema = z.object({
  from: z.string(),
  to: z.string(),
  label: z.string().optional(),
});

const stepSchema = z.object({
  narration: z.string().min(1).max(240, 'narration must be 240 characters or fewer'),
  highlight: z.array(z.string()),
  token: z.object({ from: z.string(), to: z.string() }).optional(),
});

/** A step-through diagram. Every edge, highlight and token id must be a node id; node ids must be unique. */
export const flowSchema = z
  .object({
    title: z.string().min(1),
    nodes: z.array(nodeSchema).min(2).max(12),
    edges: z.array(edgeSchema),
    steps: z.array(stepSchema).min(1).max(8),
  })
  .superRefine((flow, ctx) => {
    const seen = new Set<string>();
    flow.nodes.forEach((n, i) => {
      if (seen.has(n.id)) {
        ctx.addIssue({ code: 'custom', path: ['nodes', i, 'id'], message: `duplicate node id "${n.id}"` });
      }
      seen.add(n.id);
    });
    const check = (id: string, path: (string | number)[], where: string) => {
      if (!seen.has(id)) {
        ctx.addIssue({ code: 'custom', path, message: `${where} refers to unknown node id "${id}"` });
      }
    };
    flow.edges.forEach((e, i) => {
      check(e.from, ['edges', i, 'from'], `edge ${i + 1} "from"`);
      check(e.to, ['edges', i, 'to'], `edge ${i + 1} "to"`);
    });
    flow.steps.forEach((s, i) => {
      s.highlight.forEach((id, j) => check(id, ['steps', i, 'highlight', j], `step ${i + 1} highlight`));
      if (s.token) {
        check(s.token.from, ['steps', i, 'token', 'from'], `step ${i + 1} token "from"`);
        check(s.token.to, ['steps', i, 'token', 'to'], `step ${i + 1} token "to"`);
      }
    });
  });

export type Flow = z.infer<typeof flowSchema>;

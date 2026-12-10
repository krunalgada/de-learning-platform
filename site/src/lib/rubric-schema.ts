// Erasable TypeScript only: imported by plain Node scripts (scripts/build-rubrics.mjs).
import { z } from 'astro/zod';

const kebab = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'must be kebab-case (lowercase words joined by hyphens)');
// check.py prints plain ASCII (Windows consoles), so title/label/hint/section must be ASCII.
const ascii = z.string().min(1).regex(/^[\x00-\x7f]*$/, 'must be plain ASCII (no curly quotes, en dashes or accents): check.py prints ASCII only');
// selfCheck text renders inside <SwiftShip>, where {{TOKENS}} would turn a FreshMart example into SwiftShip names.
const noTokens = z.string().min(1).refine((s) => !s.includes('{{'), 'must not contain {{TOKENS}}: FreshMart examples keep FreshMart names');
const base = { id: kebab, label: ascii, hint: ascii, section: ascii.optional() };
const path = z.string().min(1);
// Read-only Azure CLI rules for `azure_cli` checks. Keep in step with learner-template/check.py.
// The only commands an online check may run (the words before the first flag, exactly).
export const AZURE_ALLOWED_COMMANDS = [
  'storage account show',
  'storage account blob-service-properties show',
  'storage fs exists',
  'storage fs file list',
  'sql db show',
  'sql server ad-only-auth get',
  'sql server firewall-rule list',
  'consumption budget list',
];
const AZURE_FORBIDDEN_FLAGS = ['--account-key', '--sas-token', '--connection-string', '--query', '--output', '-o', '--debug', '--verbose'];
// Words that mean the command hands back a secret (whole arguments, case-insensitive).
const AZURE_SECRET_WORDS = ['keys', 'secret', 'secrets', 'credential', 'credentials', 'connection-string', 'show-connection-string', 'token', 'get-access-token', 'generate-sas', 'sas'];
// check.py passes args and query to az through cmd.exe on Windows, each wrapped in double quotes.
const azText = z
  .string()
  .regex(/^[ -~]+$/, 'must be printable ASCII')
  .regex(/^[^&|^%<>"]*$/, 'must not contain & | ^ % < > or a double quote: cmd.exe would act on them');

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
    objects: z
      .array(
        z.object({
          kind: z.enum(['table', 'view', 'procedure', 'function', 'trigger', 'sequence', 'index', 'schema', 'external_model', 'vector_index', 'fulltext_index', 'security_policy', 'role', 'certificate', 'symmetric_key', 'column_master_key', 'column_encryption_key', 'mask']),
          name: z.string().min(1),
        }),
      )
      .min(1),
  }),
  // Reads a PBIP semantic model folder. rubricSchema rejects a check with nothing to look for.
  z.object({
    ...base,
    type: z.literal('tmdl_defines'),
    path,
    tables: z.array(z.string().min(1)).optional(),
    measures: z.array(z.string().min(1)).optional(),
    relationships: z.array(z.tuple([z.string().min(1), z.string().min(1)])).optional(), // [many-side table, one-side table]
    both_directions: z.array(z.tuple([z.string().min(1), z.string().min(1)])).optional(),
    modes: z.record(z.string().min(1), z.enum(['directLake', 'directQuery', 'import', 'dual'])).optional(),
    refresh_policy: z.array(z.string().min(1)).optional(),
    described: z.array(z.string().min(1)).optional(), // tables or measures with a /// description
    roles: z.array(z.string().min(1)).optional(), // role names (M13)
    role_filters: z.record(z.string().min(1), z.array(z.string().min(1))).optional(), // { role: [tables with a filterExpression] }
    ols: z.record(z.string().min(1), z.array(z.string().min(1))).optional(), // { role: ["Table[column]" or "Table" with permission none] }
  }),
  // Reads every *.kql under a folder. rubricSchema rejects a check with nothing to look for.
  z.object({
    ...base,
    type: z.literal('kql_defines'),
    path,
    tables: z.array(z.string().min(1)).optional(),
    functions: z.array(z.string().min(1)).optional(),
    materialized_views: z.array(z.string().min(1)).optional(),
    update_policies: z.array(z.string().min(1)).optional(),
  }),
  // Reads one JSON file. rubricSchema rejects a check with no keys.
  z.object({
    ...base,
    type: z.literal('json_has'),
    path,
    keys: z.array(
      z.object({
        pointer: ascii.regex(/^(\/[^/]*)+$/, 'must be a JSON Pointer such as /runtime/rest/path'),
        equals: z.union([z.string().regex(/^[\x00-\x7f]*$/, 'must be plain ASCII'), z.number(), z.boolean()]).optional(),
      }),
    ),
  }),
  // Regular expressions that must each match somewhere in one text file (YAML, CODEOWNERS: check.py has no
  // YAML parser). check.py ignores case and matches ^ and $ per line (re.I | re.M).
  z.object({
    ...base,
    type: z.literal('text_has'),
    path,
    patterns: z
      .array(
        ascii.refine((p) => {
          try {
            new RegExp(p.replace(/\{\{[A-Z][A-Z0-9_]*\}\}/g, 'x'), 'im');
            return true;
          } catch {
            return false;
          }
        }, 'must be a valid regular expression'),
      )
      .min(1),
  }),
  z.object({ ...base, type: z.literal('git_ignored'), path }),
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
  // Optional `--online` check: one read-only Azure CLI call. check.py enforces the same rules again.
  z.object({
    ...base,
    type: z.literal('azure_cli'),
    args: z
      .array(azText)
      .min(1)
      .superRefine((args, ctx) => {
        const base = (a: string) => (a.startsWith('-') ? a.split('=')[0] : a).toLowerCase();
        const bad = args.map(base).find((b) => AZURE_FORBIDDEN_FLAGS.includes(b));
        if (bad) ctx.addIssue({ code: 'custom', message: `${bad} is not allowed in an online check` });
        const secret = args.map(base).find((b) => AZURE_SECRET_WORDS.includes(b.replace(/^-+/, '')));
        if (secret) ctx.addIssue({ code: 'custom', message: `"${secret}" could read a secret: online checks never do that` });
        const keyMode = args.some((a, i) => (a.toLowerCase() === '--auth-mode' && args[i + 1]?.toLowerCase() === 'key') || a.toLowerCase() === '--auth-mode=key');
        if (keyMode) ctx.addIssue({ code: 'custom', message: '--auth-mode key is not allowed: use the signed-in login' });
        const firstFlag = args.findIndex((a) => a.startsWith('-'));
        const command = (firstFlag === -1 ? args : args.slice(0, firstFlag)).join(' ');
        if (!AZURE_ALLOWED_COMMANDS.includes(command)) {
          ctx.addIssue({ code: 'custom', message: `"${command}" is not an allowed read-only command (allowed: ${AZURE_ALLOWED_COMMANDS.join('; ')})` });
        }
      }),
    query: azText,
    expect: z.union([z.string(), z.number(), z.boolean()]),
    timeoutSeconds: z.number().int().min(5).max(300).optional(),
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
      if (c.type === 'tmdl_defines') {
        const wanted = [c.tables, c.measures, c.relationships, c.both_directions, c.modes, c.refresh_policy, c.described, c.roles, c.role_filters, c.ols];
        if (!wanted.some((w) => w && Object.keys(w).length > 0)) {
          ctx.addIssue({ code: 'custom', path: ['checks', i], message: 'tmdl_defines needs at least one thing to check' });
        }
      }
      if (c.type === 'json_has' && c.keys.length === 0) {
        ctx.addIssue({ code: 'custom', path: ['checks', i], message: 'json_has needs at least one key to check' });
      }
      if (c.type === 'kql_defines') {
        const wanted = [c.tables, c.functions, c.materialized_views, c.update_policies];
        if (!wanted.some((w) => w && w.length > 0)) {
          ctx.addIssue({ code: 'custom', path: ['checks', i], message: 'kql_defines needs at least one thing to check' });
        }
      }
    });
  });

export type Check = z.infer<typeof checkSchema>;
export type Rubric = z.infer<typeof rubricSchema>;

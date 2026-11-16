/** Step ids in order, read from `<Step id="...">` in the lesson source. Pure: also used by scripts/check-content.mjs. */
export function parseStepIds(body: string): string[] {
  return [...body.matchAll(/<Step\b[^>]*?\bid=["']([^"']+)["']/g)].map((m) => m[1]);
}

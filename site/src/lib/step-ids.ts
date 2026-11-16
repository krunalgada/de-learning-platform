/** Step ids in order, read from `<Step id="...">` in the lesson source. Pure: also used by scripts/check-content.mjs. */
export function parseStepIds(body: string): string[] {
  return [...body.matchAll(/<Step\b[^>]*?\bid=["']([^"']+)["']/g)].map((m) => m[1]);
}

/** Each `<Step id="...">` with its body text, read from the lesson source. */
export function parseSteps(body: string): { id: string; body: string }[] {
  return [...body.matchAll(/<Step\b([^>]*)>([\s\S]*?)<\/Step>/g)].map((m) => ({
    id: m[1].match(/\bid=["']([^"']+)["']/)?.[1] ?? '(no id)',
    body: m[2],
  }));
}

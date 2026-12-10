// The Stop hook .claude/hooks/next-session-card.mjs sends a session back when it
// prints a NEXT SESSION block for a Sonnet or Haiku session but never created
// the one-click card (4 sessions in a row did that on 2026-12-09).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const hook = path.join(root, '.claude/hooks/next-session-card.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'card-hook-'));
afterAll(() => fs.rmSync(tmp, { recursive: true, force: true }));

const block = (model: string, batch = 7) =>
  `Done.\n\nNEXT SESSION — Plan 14 batch ${batch}\nModel: ${model}   Effort: medium\nFirst message to paste:\n"Continue."`;
const fenced = `Done.\n\n\`\`\`\n${block('Sonnet 5.5').slice(7)}\n\`\`\``;

const say = (text: string) => ({ type: 'assistant', message: { content: [{ type: 'text', text }] } });
const call = (name: string) => ({ type: 'assistant', message: { content: [{ type: 'tool_use', name, input: {} }] } });
const card = call('mcp__ccd_session__start_session');

let n = 0;
function run(entries: object[], extra: object = {}) {
  const file = path.join(tmp, `t${n++}.jsonl`);
  fs.writeFileSync(file, entries.map((e) => JSON.stringify(e)).join('\n'));
  const res = spawnSync('node', [hook], {
    input: JSON.stringify({ transcript_path: file, ...extra }),
    encoding: 'utf8',
  });
  expect(res.status).toBe(0);
  return res.stdout.trim() ? JSON.parse(res.stdout) : null;
}

describe('next-session card hook', () => {
  it('blocks a Sonnet block with no card, and says what to call', () => {
    const out = run([say(block('Sonnet 5.5'))]);
    expect(out.decision).toBe('block');
    expect(out.reason).toContain('mcp__ccd_session__start_session');
  });

  it('blocks a fenced block and a Haiku block', () => {
    expect(run([say(fenced)])?.decision).toBe('block');
    expect(run([say(block('Haiku 5.5'))])?.decision).toBe('block');
  });

  it('allows the block when the card was created', () => {
    expect(run([card, say(block('Sonnet 5.5'))])).toBeNull();
  });

  it('allows an Opus block: a Sonnet session cannot start Opus', () => {
    expect(run([say(block('Opus 5.5'))])).toBeNull();
  });

  it('allows a reply with no block, including one that only mentions it', () => {
    expect(run([say('The NEXT SESSION block comes later. Model: Sonnet 5.5')])).toBeNull();
  });

  it('does not count a card made for an earlier handoff', () => {
    const out = run([card, say(block('Sonnet 5.5', 6)), say(block('Sonnet 5.5', 7))]);
    expect(out?.decision).toBe('block');
  });

  it('uses last_assistant_message when the transcript is not flushed yet', () => {
    const extra = { last_assistant_message: block('Sonnet 5.5', 7) };
    expect(run([card], extra)).toBeNull();
    expect(run([card, say(block('Sonnet 5.5', 6))], extra)?.decision).toBe('block');
  });

  it('never blocks twice in a row', () => {
    expect(run([say(block('Sonnet 5.5'))], { stop_hook_active: true })).toBeNull();
  });

  it('never breaks a reply on bad input', () => {
    const res = spawnSync('node', [hook], { input: 'not json', encoding: 'utf8' });
    expect(res.status).toBe(0);
    expect(res.stdout).toBe('');
  });

  it('is registered as a Stop hook', () => {
    const settings = fs.readFileSync(path.join(root, '.claude/settings.json'), 'utf8');
    expect(settings).toContain('.claude/hooks/next-session-card.mjs');
  });
});

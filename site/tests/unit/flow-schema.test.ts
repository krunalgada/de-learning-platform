import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import { flowSchema } from '../../src/lib/flow-schema';
import { compareSchema } from '../../src/lib/compare';

const demo = () =>
  parse(readFileSync(new URL('../../src/content/flows/m00-freshmart-journey.yaml', import.meta.url), 'utf8'));

const messages = (r: ReturnType<typeof flowSchema.safeParse>) =>
  r.success ? '' : r.error.issues.map((i) => i.message).join('\n');

describe('flowSchema', () => {
  it('valid demo parses', () => {
    const r = flowSchema.safeParse(demo());
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.steps).toHaveLength(6);
  });
  it('9 steps fails', () => {
    const f = demo();
    f.steps = Array.from({ length: 9 }, () => ({ narration: 'x', highlight: ['bronze'] }));
    expect(flowSchema.safeParse(f).success).toBe(false);
  });
  it('highlight of unknown node fails, naming the id', () => {
    const f = demo();
    f.steps[0].highlight = ['nope-node'];
    const r = flowSchema.safeParse(f);
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('"nope-node"');
  });
  it('edge and token ids must exist', () => {
    const f = demo();
    f.edges[0].to = 'ghost-edge';
    f.steps[1].token = { from: 'azure-sql', to: 'ghost-token' };
    const msg = messages(flowSchema.safeParse(f));
    expect(msg).toContain('"ghost-edge"');
    expect(msg).toContain('"ghost-token"');
  });
  it('duplicate node id fails, naming the id', () => {
    const f = demo();
    f.nodes[1].id = 'azure-sql';
    const r = flowSchema.safeParse(f);
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('duplicate node id "azure-sql"');
  });
  it('narration over 240 chars fails', () => {
    const f = demo();
    f.steps[0].narration = 'a'.repeat(241);
    expect(flowSchema.safeParse(f).success).toBe(false);
  });
  it('node ids must be kebab-case, naming the id', () => {
    const f = demo();
    f.nodes[0].id = 'Azure_SQL';
    f.edges[0].from = 'Azure_SQL';
    f.steps[0].highlight = ['Azure_SQL'];
    expect(messages(flowSchema.safeParse(f))).toContain('"Azure_SQL"');
  });
  it('an edge from a node to itself fails, naming the id', () => {
    const f = demo();
    f.edges.push({ from: 'bronze', to: 'bronze' });
    expect(messages(flowSchema.safeParse(f))).toContain('"bronze"');
  });
  it('a step token must follow a drawn edge', () => {
    const f = demo();
    f.steps[1].token = { from: 'azure-sql', to: 'gold' };
    const msg = messages(flowSchema.safeParse(f));
    expect(msg).toContain('azure-sql');
    expect(msg).toContain('gold');
    expect(msg).toContain('edge');
  });
  it('a node label longer than 16 characters fails, naming the node', () => {
    const f = demo();
    f.nodes[0].label = 'A very long label here';
    expect(messages(flowSchema.safeParse(f))).toContain('"azure-sql"');
  });
});

// Every real Flow and Compare file must pass its schema here, so a too-long label
// fails in seconds instead of at the end of the site build.
describe('every content flow and compare file matches its schema', () => {
  const dir = (d: string) => new URL(`../../src/content/${d}/`, import.meta.url);
  const files = (d: string) => readdirSync(dir(d)).filter((f) => /\.ya?ml$/.test(f));
  it.each(files('flows'))('flows/%s', (f) => {
    const r = flowSchema.safeParse(parse(readFileSync(new URL(f, dir('flows')), 'utf8')));
    expect(messages(r)).toBe('');
  });
  it.each(files('compares'))('compares/%s', (f) => {
    const r = compareSchema.safeParse(parse(readFileSync(new URL(f, dir('compares')), 'utf8')));
    expect(r.success ? '' : r.error.issues.map((i) => i.message).join('\n')).toBe('');
  });
});

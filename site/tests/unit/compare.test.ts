import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { compareSchema, pickOption, type CompareData } from '../../src/lib/compare';

const raw = () =>
  parse(readFileSync(new URL('../../src/content/compares/m03-data-models.yaml', import.meta.url), 'utf8'));
const demo = (): CompareData => compareSchema.parse(raw());
const messages = (r: ReturnType<typeof compareSchema.safeParse>) =>
  r.success ? '' : r.error.issues.map((i) => i.message).join('\n');

describe('pickOption', () => {
  it('single winner', () => {
    expect(pickOption(demo(), { audience: 2, build: 2, review: 0 })).toEqual({
      winners: ['physical'],
      complete: true,
    });
  });
  it('tie returns all tied options', () => {
    // conceptual 2, logical 2, physical 2
    expect(pickOption(demo(), { audience: 0, build: 2, review: 1 })).toEqual({
      winners: ['conceptual', 'logical', 'physical'],
      complete: true,
    });
  });
  it('incomplete answers -> complete false and no highlight', () => {
    expect(pickOption(demo(), { audience: 2 })).toEqual({ winners: [], complete: false });
    expect(pickOption(demo(), {})).toEqual({ winners: [], complete: false });
  });
  it('out-of-range answer counts as unanswered; unknown question ids are ignored', () => {
    expect(pickOption(demo(), { audience: 9, build: 2, review: 0 }).complete).toBe(false);
    expect(pickOption(demo(), { audience: 2, build: 2, review: 0, ghost: 1 })).toEqual({
      winners: ['physical'],
      complete: true,
    });
  });
});

describe('compareSchema', () => {
  it('valid demo parses', () => {
    expect(compareSchema.safeParse(raw()).success).toBe(true);
  });
  it('points key not an option fails, naming the id', () => {
    const c = raw();
    c.picker.questions[0].answers[0].points = { nonsense: 1 };
    const r = compareSchema.safeParse(c);
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('"nonsense"');
  });
  it('duplicate option id and duplicate question id fail, naming the id', () => {
    const c = raw();
    c.options[1].id = 'conceptual';
    c.picker.questions[1].id = 'audience';
    const msg = messages(compareSchema.safeParse(c));
    expect(msg).toContain('duplicate option id "conceptual"');
    expect(msg).toContain('duplicate question id "audience"');
  });
  it('1 option or 5 options fails', () => {
    const c = raw();
    c.options = c.options.slice(0, 1);
    expect(compareSchema.safeParse(c).success).toBe(false);
    const d = raw();
    d.options = Array.from({ length: 5 }, (_, i) => ({ ...d.options[0], id: `o${i}` }));
    expect(compareSchema.safeParse(d).success).toBe(false);
  });
  it('a question with 1 or 5 answers fails', () => {
    const c = raw();
    c.picker.questions[0].answers = c.picker.questions[0].answers.slice(0, 1);
    expect(compareSchema.safeParse(c).success).toBe(false);
    const d = raw();
    d.picker.questions[0].answers = Array.from({ length: 5 }, () => ({ text: 'x', points: {} }));
    expect(compareSchema.safeParse(d).success).toBe(false);
  });
  it('picker is optional', () => {
    const c = raw();
    delete c.picker;
    expect(compareSchema.safeParse(c).success).toBe(true);
  });
  it('the answers-count error names the question id, once', () => {
    const c = raw();
    const id = c.picker.questions[0].id;
    c.picker.questions[0].answers = c.picker.questions[0].answers.slice(0, 1);
    const r = compareSchema.safeParse(c);
    const hits = r.success ? [] : r.error.issues.filter((x) => x.message.includes('answers'));
    expect(hits).toHaveLength(1);
    expect(hits[0].message).toContain(id);
  });
  it('every answer must award at least one positive point', () => {
    const c = raw();
    const id = c.picker.questions[1].id;
    c.picker.questions[1].answers[0].points = {};
    c.picker.questions[1].answers[1].points = { logical: 0 };
    const msg = messages(compareSchema.safeParse(c));
    expect(msg).toContain(id);
    expect(msg).toContain('answer 1');
    expect(msg).toContain('answer 2');
    expect(msg).toContain('positive');
  });
});

import { describe, it, expect } from 'vitest';
import { showProposalNote, isReadOnly } from '../../src/lib/exam-matrix';

describe('exam matrix helpers', () => {
  it('shows the proposal note until the mapping is approved', () => {
    expect(showProposalNote(false)).toBe(true);
    expect(showProposalNote(undefined)).toBe(true);
    expect(showProposalNote(true)).toBe(false);
  });
  it('treats only delivery: read-only as read-only (hands-on is the default)', () => {
    expect(isReadOnly({ status: 'planned', delivery: 'read-only' })).toBe(true);
    expect(isReadOnly({ status: 'planned', delivery: 'hands-on' })).toBe(false);
    expect(isReadOnly({ status: 'planned' })).toBe(false);
    expect(isReadOnly(undefined)).toBe(false);
  });
});

import type { CoverageEntry } from './exam-schema';

/** The "Proposal awaiting review" note shows until the owner approves the mapping. */
export const showProposalNote = (mappingApproved: boolean | undefined): boolean => !mappingApproved;

/** A read-only entry is a walkthrough the learner reads or watches; hands-on is the default. */
export const isReadOnly = (entry: Pick<CoverageEntry, 'delivery'> | undefined): boolean => entry?.delivery === 'read-only';

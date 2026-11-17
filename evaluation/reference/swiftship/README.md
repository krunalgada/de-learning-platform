# SwiftShip reference answers

**Never copy anything from this folder into `site/`.** The SwiftShip diagrams and answers are the learner's own work in module M03. Publishing them would give away the exercise.

## What is here

- `diagrams.md`: the six SwiftShip diagrams (context, conceptual, logical, ER, architecture, data flow). They are the twins of the FreshMart diagrams shown on the site.
- `m03-requirements/`: a model learner answer, in the exact layout of a learner repo (`requirements.md`, `context-diagram.md`, `er-diagram.md`). It is plain ASCII Markdown.

## Who reads it

- Reviewers, to judge whether the M03 lesson and rubric are fair.
- Tests, which copy `m03-requirements/` into a "good" sample learner repo and expect `python learner-template/check.py M03` to pass.
- The evaluator, as a model answer when giving feedback. It is never shown to learners.

## Keeping it right

If the SwiftShip dataset columns change, update `diagrams.md` (ER section) and `m03-requirements/er-diagram.md` in the same change.

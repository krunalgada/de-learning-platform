# Handoff — start of Plan 4 (content M00–M03)

Written 2026-11-17 at the end of a long session, so the next session (or the
same one after `/compact`) can continue without the chat history. Read
`CLAUDE.md` first, then this file.

## Where things stand

`main` holds everything, merged locally. **Nothing is pushed; there is no
GitHub repo yet** (Plan 5, owner-gated).

| Plan | Status | Merge commit |
|---|---|---|
| 1 Platform (site, components, checks, Exam Map page) | merged | a05e9ef |
| 2 Exam data + coverage (179 skills, 48 Learn modules) | merged | 75868ff |
| 3 Evaluation toolkit (`check.py`, rubrics, samples, SelfCheck) | merged | 1d75197 |
| Owner-approved exam mapping (Plan 2 Task 7) | merged | 9d7e69d |
| 4 Content M00–M03 | **not written yet — next** | — |
| 5 GitHub | waits for owner's go-ahead | — |

Last full check: `cd site && E2E_PORT=4329 npm run verify` → exit 0
(220 unit tests, 62 browser tests).

Each plan file in `docs/superpowers/plans/` ends with an **Execution record**
listing every ruling made and the deferred minors. Read the Plan 2 and Plan 3
records before writing Plan 4.

## What Plan 4 must deliver (spec §7 items 2–3, §5.1, §5.2, §5.10)

1. **Mermaid diagrams render on the site** — first task (ruling R16 from Plan 1).
2. **FreshMart and SwiftShip requirement packs** (spec §5.1): business brief,
   stakeholders, requirements, context/conceptual/logical/ER/architecture/data-flow
   diagrams (Mermaid), data dictionary, synthetic seed data + generation script.
   FreshMart pack fully visible on the site. SwiftShip: learner sees brief,
   stakeholders, requirements, data dictionary, seed data only; the SwiftShip
   diagrams/answers go in `evaluation/reference/swiftship/` (never published).
3. **Glossary** — every term, linked from first use.
4. **Lessons M00, M01, M02, M03**, each with all four stages, plus the planned
   flows/compares (spec §5.10). M01 Stage 3 is a health check script + creating
   the empty SwiftShip project folder (spec §7).
5. **Replace the "coming in a later update" placeholders** on Start here, Setup,
   Modules, Use cases, Glossary pages (owner noticed these).
6. Every lesson gets a `lesson-reviewer` PASS; `coverage.yml` entries for skills
   the lesson really teaches move `planned → covered` in the same change.

## Decisions already made that Plan 4 must follow

- **Two learner repos from one template** (Plan 3 ruling R5): `fm-data-platform`
  for the FreshMart follow-along (not checked) and `ss-data-platform` for the
  SwiftShip your-turn work (checked by `python check.py Mxx`). Module folders sit
  at the repo root (e.g. `m03-requirements/`). The `{{REPO}}` token already
  resolves this way (fm… in page text, ss… inside `<SwiftShip>`).
- **Rubrics exist for `M02-L01` and `M03-L01`** (`evaluation/rubrics/`). If
  Plan 4 splits the lessons differently, rename the rubric files/ids and run
  `cd site && npm run build:rubrics`. Fill in the optional `section` field
  (e.g. "M03 Stage 1, step 6") so `check.py` prints "Re-read: …".
- **M02 must teach keeping Git's default merge first line** ("Merge branch
  'feature/…'") and writing the "why" on the next lines — the
  `feature-branch-merged` check reads it. Branches are named `feature/*`.
- **M03 SwiftShip brief must state, in business words,** the five entities
  (shipments, parcels, depots, routes, customers), the four relationships
  (customer–shipment, shipment–parcel, depot–route, route–shipment) and Depot as
  an outside actor — the M03 rubric checks exactly these.
- **Build the good sample repo from `evaluation/reference/swiftship/`**
  (deferred M7) and test that the reference answer passes `check.py`.
- **Hints never list answers**; rubric text is ASCII only (schema enforces).
- **Stage 3 content goes inside `<SwiftShip>`** (content check enforces), so
  names use the SwiftShip project code (`SS_PROJECT`, default `ss`).
- **Lesson must-haves the content check enforces:** TL;DR, "You should now see"
  in every `<Step>`, stage headings `## Stage N — …`, `whereAmI`, known module id,
  `lessonId` starting with its module, tokens only in inline code/code blocks.
- Every lesson ends Stage 4 with **"How the exam asks about this"** (2–3 original
  FreshMart/SwiftShip questions) and an **Exam links** line.
- The approved exam mapping (`docs/exam-map/proposed-mapping.md`,
  `site/src/data/exams/coverage.yml`) says which skills each module teaches; the
  `note:` fields are instructions to the lesson author. For M00–M03 that is only:
  M03 → DP-600:1.1.1; M02 → DP-800:2.3.4 and DP-800:2.3.5 (M00 and M01 have no
  exam skills).

## How we work (process the owner approved)

- **superpowers skills:** writing-plans → subagent-driven-development (one
  implementer per task, a task review after each, one Opus whole-branch review
  at the end, one fix wave, then merge). The owner said: keep building, they
  review everything once at the end — don't stop between plans to ask.
- **Models:** Opus (main session) for plans, rulings and final reviews; Sonnet
  subagents for implementing, lesson writing (`lesson-author`) and task reviews
  (`lesson-reviewer` for lessons); Haiku for research, test runs and small
  re-reviews. Always pass `model` explicitly.
- **Git:** one branch per plan (`git switch -c feat/…`), small commits ending
  with the `Co-Authored-By` line, merge with `git merge --no-ff`, then
  `git branch -d`. Explain every Git command to the owner in plain words and log
  new ones in `docs/git-journal.md`. Never push.
- **Gotchas seen in this project:**
  - The dev server (`npm run dev`) usually runs on 4321 — run tests with
    `E2E_PORT=4329 npm run verify`.
  - Write files with the Edit/Write tools (UTF-8). PowerShell redirection wrote
    Windows-1252 bytes twice; one regex got raw control bytes.
  - The `exam-mapper` agent has no shell — the controller runs its checks and commits.
  - After a big content-config change the dev server can go stale: restart it.
  - Subagents' scratch work lives in `.superpowers/sdd/<plan>/` (git-ignored);
    delete it after the plan merges.

## Open items for the owner (not blocking Plan 4)

- Read `docs/exam-map/unlinked-skills.md` (57 skills with no linked Learn
  module) and the Fabric IQ / semantic-layer module links.
- Later: M06 (ADLS Gen2) has 0 skills by owner choice; revisit after learning more.
- Plan 5 (GitHub) only on the owner's word.

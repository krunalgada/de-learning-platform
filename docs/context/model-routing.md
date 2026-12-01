# Model Routing — which agent, model and effort does what

Principle: **use the cheapest model that does the task well, and pay for the
expensive one only where judgement is hard and mistakes are costly.**
Second principle (from the 2026-12-01 usage analysis): **keep the main
session short.** Re-reading a long conversation costs more than any model choice.

API list prices per million tokens (input / output), Nov 2026, for relative cost:

| Model | In / Out | Relative cost | Use it for |
|---|---|---|---|
| Haiku 5.5 | $0.10 / $0.50 | 1× | Mechanical work: fetching and extracting pages, running commands and reporting results, file searches, checklist lint |
| Sonnet 5.5 | $2 / $10 | ~20× | Everyday building: writing lessons, implementing site code, mapping exams, per-task review, **running a plan** |
| Opus 5.5 | $4 / $20 | ~40× | Design, planning, hard debugging, final whole-branch review, decisions with the owner |
| Fable 5.2 | $8 / $40 | ~80× | Not used by default. Optional one-off: a whole-curriculum coherence review before a public launch |

(Inside a Claude Code subscription the cost shows up as usage limits rather
than a bill, but the ratios still apply. Cached input is read at about a tenth
of the input price, but it is re-read on **every** call.)

## Measured usage, Plans 1–8 (2026-12-01)

Counted from the session transcripts (5 main sessions, 221 subagent runs),
weighted with the prices above:

| Who | Share |
|---|---|
| Main session (Opus, high effort) | 67% |
| `lesson-author` (Sonnet) | 13% |
| `general-purpose` on Sonnet (implementers, task reviews) | 11% |
| `general-purpose` on Opus (whole-branch reviews; also the Plan 7 fix wave and its re-review, which inherited Opus by accident) | 8% |
| Everything else | 1% |

Inside the main session, **79% was re-reading the conversation** (cache
reads), 13% cache writes, and only 8.5% Opus output and thinking. One session
ran Plans 6–8 from 2026-11-24 to 2026-11-30: median context 447k tokens per
call, peak 903k, 689 calls. Short orchestration turns ("dispatch the next
writer", "commit", "update the progress page") each re-read ~450k tokens at
Opus price. That, not effort, is what hit the 5-hour limit.

## Session rules

1. **One session per phase of a plan.**
   - *Plan session* (Opus 5.5, high): brainstorm, write the plan, record rulings. Ends when the plan file is committed.
   - *Run session* (Sonnet 5.5, medium): a **new** session that executes the plan with subagent-driven-development. Starts from the plan file, `CLAUDE.md` and the progress page; nothing else is needed.
2. **Cap a session at ~200k tokens of context.** At a natural break (a batch
   pushed, a task committed), update the progress page, then start a fresh
   session; the progress page is the resume list. If the session must continue,
   run `/compact` at the break instead of letting auto-compact fire mid-task.
3. **Never run two plans in one session.**
4. **Judgement calls during a run session:** Sonnet records them as
   *provisional rulings* in the plan's execution record. The Opus whole-branch
   review confirms or changes them; anything irreversible waits for the owner.
5. **Hard debugging** (a failure that resists one fix): dispatch a
   `general-purpose` subagent with `model: opus`, or switch the session to Opus
   for that fix only, then switch back.
6. **Short reports.** Every agent replies in under 200–300 words and puts
   details in files. Reports stay in the main context and are re-read on every
   later call.
7. **Every dispatch names an agent with `model:` and `effort:` in its file.**
   `general-purpose` without a `model` override inherits the main session's
   model and effort; use it only for one-off jobs, and always pass `model`.

## Task → agent → model → effort

| # | Task | Who does it | Model | Effort | Why |
|---|---|---|---|---|---|
| 1 | Brainstorming, design doc, decisions with owner | Plan session | Opus 5.5 | high | Judgement-heavy, done once |
| 2 | Implementation plan | Plan session (writing-plans skill) | Opus 5.5 | high | A bad plan wastes every later step |
| 3 | Builder check of the design | `general-purpose`, `model: sonnet` | Sonnet 5.5 | (session) | Reading and questioning, not deciding |
| 4 | Fetch Microsoft Learn exam pages, modules, labs → YAML | `exam-researcher` | Haiku 5.5 | low | Bulk reading and extraction |
| 5 | Map lessons ↔ exam skills, find gaps | `exam-mapper` | Sonnet 5.5 | medium | Needs understanding of both sides |
| 6 | Write requirement packs and diagrams | `lesson-author` | Sonnet 5.5 | medium | Good writing at volume |
| 7 | Write lessons (4 stages), then run the fast checks itself; no site builds | `lesson-author` | Sonnet 5.5 | medium | Fixing its own check failures saves orchestrator turns |
| 8 | Check lessons against the authoring rules | `lesson-reviewer` | Sonnet 5.5 | medium | Judges "is this ADHD-friendly / project-only" against a checklist |
| 9 | Mechanical lint (frontmatter, tokens, step format) | `site-tester` via build | Haiku 5.5 | low | Rules are checkable by script |
| 10 | **Run a plan**: dispatch agents, read reports, commit, update the progress page | Run session | Sonnet 5.5 | medium | Follows a written plan; no design work |
| 11 | Scaffold site, build components, write tests, rubrics, `check.py` | `implementer` | Sonnet 5.5 | medium | Well-specified coding tasks |
| 12 | Per-task spec and code review | `task-reviewer` | Sonnet 5.5 | medium | Focused review of one task |
| 13 | Fix wave after the whole-branch review, and its re-check | `implementer`, then `task-reviewer` | Sonnet 5.5 | medium | The review already decided what to fix |
| 14 | Run build, tests, link check; summarise failures | `site-tester` | Haiku 5.5 | low | Run-and-report |
| 15 | Debug a failure that resists one fix | `general-purpose`, `model: opus` (systematic-debugging) | Opus 5.5 | high | Hard reasoning |
| 16 | Final review of a finished branch; confirm provisional rulings | `general-purpose`, `model: opus` | Opus 5.5 | high | Last gate before merge |
| 17 | Search the repo | `Explore` | Haiku 5.5 | (default) | Fast, cheap lookups |
| 18 | Explain Git steps to owner, write `git-journal.md`, edit the progress page | Current session | current model | — | Short explanations |
| 19 | (v2) AI evaluation of a learner repo | `learner-evaluator` (parked) | Sonnet 5.5 | medium | Reads SQL/notebooks and explains kindly |
| 20 | Refresh exam data when Microsoft updates a guide | `exam-researcher` then `exam-mapper` | Haiku → Sonnet | low → medium | Same as 4–5 |
| 21 | Coverage check (`npm run check:coverage`) | Script, no AI | — | — | Deterministic; runs on every build |
| 22 | Per-module "skills this module must cover" list and coverage update | `exam-mapper` | Sonnet 5.5 | medium | Judgement across exam and lesson |
| 23 | Write `Flow` / `Compare` data files for a lesson | `lesson-author` | Sonnet 5.5 | medium | Explaining well is the hard part |
| 24 | Build `Flow`, `Compare`, `WhereAmI` components | `implementer` | Sonnet 5.5 | medium | Front-end coding from a clear spec |
| 25 | Screenshot flows in the browser for owner review | `site-tester` | Haiku 5.5 | low | Run-and-report |

## Where GitHub Copilot fits

- **For building this site:** optional inline autocomplete for the owner while
  editing lessons or components in VS Code. Claude Code does the planned work.
- **For learners (module M16):** taught side by side with Claude Code:
  Copilot chat and instruction files, Claude Code with `CLAUDE.md`, and how to
  review and test what either one produces before it goes anywhere near production.

## Switching models in practice

- Main session: the model and effort pickers in the Claude app (or `/model`
  and `/effort` in the CLI). Pick them when the session starts: Opus + high for
  a plan session, Sonnet + medium for a run session.
- Subagents: the `model:` and `effort:` lines in each `.claude/agents/*.md` file.
- If a Haiku agent's output is wrong twice on the same task, rerun it on Sonnet
  and note it here. If a medium-effort agent fails review twice on the same
  issue, rerun that one task at high effort and note it here.
- Re-measure after Plan 9: same transcript count, compare the main-session
  share and median context with the numbers above.

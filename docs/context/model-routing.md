# Model Routing — which agent and model does what

Principle: **use the cheapest model that does the task well, and pay for the
expensive one only where judgement is hard and mistakes are costly.**

API list prices per million tokens (input / output), Nov 2026, for relative cost:

| Model | In / Out | Relative cost | Use it for |
|---|---|---|---|
| Haiku 5.5 | $0.10 / $0.50 | 1× | Mechanical work: fetching and extracting pages, running commands and reporting results, file searches, checklist lint |
| Sonnet 5.5 | $2 / $10 | ~20× | Everyday building: writing lessons, implementing site code, mapping exams, evaluating learner work, code review per task |
| Opus 5.5 | $4 / $20 | ~40× | Design, planning, hard debugging, final whole-branch review, decisions with the owner |
| Fable 5.2 | $8 / $40 | ~80× | Not used by default. Optional one-off: a whole-curriculum coherence review before a public launch |

(Inside a Claude Code subscription the cost shows up as usage limits rather
than a bill, but the ratios still apply.)

## Task → agent → model

| # | Task | Who does it | Model | Why this model |
|---|---|---|---|---|
| 1 | Brainstorming, design doc, decisions with owner | Main session | Opus 5.5 | Judgement-heavy, done once |
| 2 | Implementation plan | Main session (writing-plans skill) | Opus 5.5 | A bad plan wastes every later step |
| 3 | Builder check of the design | `general-purpose` subagent | Sonnet 5.5 | Reading and questioning, not deciding |
| 4 | Fetch Microsoft Learn exam pages, modules, labs → YAML | `exam-researcher` | Haiku 5.5 | Bulk reading and extraction, many pages |
| 5 | Map lessons ↔ exam skills, find gaps | `exam-mapper` | Sonnet 5.5 | Needs understanding of both sides |
| 6 | Write requirement packs and diagrams for FreshMart/SwiftShip | `lesson-author` | Sonnet 5.5 | Good writing at volume |
| 7 | Write lessons (4 stages), then run the fast checks (content, unit tests, rubrics) itself; no site builds | `lesson-author` (has a shell since 2026-11-25) | Sonnet 5.5 | Good writing at volume; fixing its own check failures saves Opus turns |
| 8 | Check lessons against the authoring rules | `lesson-reviewer` | Sonnet 5.5 | Has to judge "is this ADHD-friendly / project-only" |
| 9 | Mechanical lint (frontmatter, tokens, step format) | `site-tester` via build | Haiku 5.5 | Rules are checkable by script |
| 10 | Scaffold site, build components, write tests | Implementer subagents (subagent-driven-development) | Sonnet 5.5 | Well-specified coding tasks from the plan |
| 11 | Per-task spec and code review | Reviewer subagents | Sonnet 5.5 | Focused review of one task |
| 12 | Run build, tests, link check; summarise failures | `site-tester` | Haiku 5.5 | Run-and-report |
| 13 | Debug a failure that resists one fix | Main session (systematic-debugging) | Opus 5.5 | Hard reasoning |
| 14 | Final review of a finished branch | Main session / code-review | Opus 5.5 | Last gate before merge |
| 15 | Search the repo | `Explore` | Haiku 5.5 | Fast, cheap lookups |
| 16 | Explain Git steps to owner, write `git-journal.md` | Main session | current model, low effort | Short explanations |
| 17 | Write rubrics and the free `check.py` script; keep sample repos passing | Implementer subagent | Sonnet 5.5 | Well-specified coding task |
| 18 | (v2) AI evaluation of a learner repo, run on the host | `learner-evaluator` (parked) | Sonnet 5.5 | Needs to read SQL/notebooks and explain kindly |
| 19 | Refresh exam data when Microsoft updates a guide | `exam-researcher` then `exam-mapper` | Haiku → Sonnet | Same as 4–5 |
| 20 | Coverage check (`npm run check:coverage`) | Script, no AI | — | Deterministic; runs on every build |
| 21 | Per-module "skills this module must cover" list and coverage update | `exam-mapper` | Sonnet 5.5 | Judgement across exam and lesson |
| 22 | Write `Flow` / `Compare` data files for a lesson | `lesson-author` | Sonnet 5.5 | Explaining well is the hard part |
| 23 | Build `Flow`, `Compare`, `WhereAmI` components | Implementer subagent | Sonnet 5.5 | Front-end coding from a clear spec |
| 24 | Screenshot flows in the browser for owner review | `site-tester` | Haiku 5.5 | Run-and-report |

## Where GitHub Copilot fits

- **For building this site:** optional inline autocomplete for the owner while
  editing lessons or components in VS Code. Claude Code does the planned work.
- **For learners (module M16):** taught side by side with Claude Code:
  Copilot chat and instruction files, Claude Code with `CLAUDE.md`, and how to
  review and test what either one produces before it goes anywhere near production.

## Switching models in practice

- Main session: the model picker in the Claude app (or `/model` in the CLI).
- Subagents: the `model:` line in each `.claude/agents/*.md` file sets it.
- If a Haiku agent's output is wrong twice on the same task, rerun it on Sonnet
  and note it here.

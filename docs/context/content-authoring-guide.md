# Content Authoring Guide

Rules for anyone (human or agent) writing lessons. The `lesson-reviewer` agent
checks every lesson against this file.

## 1. Lesson frontmatter

```yaml
---
title: Create the FreshMart source database
lessonId: M05-L02                # module-lesson, stable forever
module: M05
useCase: freshmart               # freshmart | swiftship | both
estMinutes: 20
costNote: "Azure SQL free offer — no charge while you stay within the free monthly limit"
lastVerified: 2026-11-16          # date steps were last checked against the real product
lifecycle:
  project: build
  sdlc: implement
  dataEngineering: source
  reporting: null
whereAmI: lakehouse-bronze        # node id on the platform map (site/src/data/platform-map.yaml)
exams:
  - { exam: DP-800, skill: "1.1.1" }   # IDs from site/src/data/exams/*.yml
prerequisites: [M04-L03]
---
```

Required fields (the content check fails without them): `module`, `useCase`,
`estMinutes`, `costNote`, `lastVerified`, `lifecycle`, `whereAmI`, `exams`.

## 1a. Lesson components

The live demo with every component is at `/about/lesson-components/` (source:
`site/src/content/docs/about/lesson-components.mdx`). Import them at the top of
the lesson, e.g. `import Step from '../../../components/Step.astro';` (the
number of `../` depends on how deep the lesson folder is).

- **Mermaid** — a ```` ```mermaid ```` code block renders as a diagram with a "Show the Mermaid code" toggle.
- **`Step`** — `<Step id="create-rg" title="Create the resource group">`.
  `id` is kebab-case and unique within the lesson (the content check rejects
  duplicates); `title` is plain text. Gives the Done tick and Focus mode.
- **`QA`** — `<QA q="What does `{{RG}}` hold?">answer</QA>`. `q` is plain text
  plus `inline code` (backticks become code; no other Markdown). Put the answer
  in the slot; it stays collapsed until clicked.
- **`Flow`** / **`Compare`** — `<Flow id="m00-freshmart-journey" />`. `id` is the
  YAML file name without the extension. Flows live in
  `site/src/content/flows/`, comparisons in `site/src/content/compares/`.
  Import from a lesson with `import Flow from '../../../components/Flow.astro';`
  (same for `Compare`).
- **`SwiftShip`** — `<SwiftShip> … </SwiftShip>` wraps all of Stage 3 (put it right
  after the `## Stage 3 — …` heading). Names inside use the SwiftShip project code
  (`{{SS_PROJECT}}`, default `ss`) instead of FreshMart's `{{PROJECT}}`. Rule: any
  `{{TOKEN}}` in Stage 3 outside `<SwiftShip>` fails the content check. Leave a blank
  line after the opening tag and before the closing tag.
- **`SelfCheck`** — `<SelfCheck />` (no props). Put it at the end of Stage 3, inside
  `<SwiftShip>`, after "How to submit". It reads the page's `lessonId` and shows the
  "Check your own work" tick list from that lesson's rubric
  (`evaluation/rubrics/<lessonId>.yml`): one checkbox per `selfCheck` question, the
  FreshMart "What good looks like" example collapsed under each, and an "N of M" count.
  Ticks are saved in the browser. The build fails, naming the lesson, if no rubric exists.
  If the rubric has `checks`, it also shows `python check.py Mxx` (the lesson's module).
- **Asides** — `CostNote`, `Cleanup`, `Troubleshoot` (no props), and
  `ConceptBridge` (`lang` is one of `python | spark | kql | dax | tsql`, plus a
  `title`).
- **Checked by the content check:** every lesson has a `TL;DR`, and every `<Step>`
  body contains "You should now see".
- **Stage headings** use exactly this form, in order: `## Stage 1 — Follow along
  (FreshMart)`, `## Stage 2 — …`, `## Stage 3 — …`, `## Stage 4 — …` (`## Stage N — `
  followed by the title).
- **No tokens in titles, headings or frontmatter.** `{{TOKEN}}` is replaced only
  in page text and code; the content check rejects it anywhere else.

## 2. Page skeleton (in this order)

1. **TL;DR** — 2–3 bullets: what you'll build, how long, what it costs.
2. **Why this matters** — one sentence in the FreshMart story.
3. **Stage 1 — Follow along (FreshMart)**
4. **Stage 2 — Check yourself** (5–8 questions, answers collapsed)
5. **Stage 3 — Your turn (SwiftShip)**: *Cleanup first* (if anything needs
   removing or resetting) → the brief → hints (collapsed) → how to submit for evaluation
6. **Stage 4 — Deep dive**: walk back through every Stage 1 step and explain
   what, why, alternatives, and what the exam asks about it
7. **Exam links** — the skills covered, with links to the Exam Map

## 3. ADHD-friendly writing rules

- One action per numbered step. If a step says "and", split it.
- Every step ends with **"You should now see:"** and what changes on screen.
- Paragraphs of 3 lines max. Prefer bullets and tables.
- Bold only the one thing that matters in a step.
- Put a **Something went wrong?** box after any step that commonly fails.
- No theory in Stage 1. If a term needs explaining, give a one-line plain
  meaning and link the glossary; the full story waits for Stage 4.
- Lessons stay within 10–25 minutes for **Stage 1 + Stage 2** (follow along and
  check yourself). Split bigger topics. The SwiftShip turn (Stage 3) is extra
  time and is shown on its own: the TL;DR says "Your SwiftShip turn: about N
  more minutes." and Stage 3 opens with the same line (owner ruling,
  2026-11-25). Stage 4 is reading and is not counted.
- Say what costs money **before** the step that creates it, and how to stop it.

## 4. Project-only examples

- Every table, file, query, notebook and chart uses FreshMart or SwiftShip data.
- Stage 1 uses FreshMart; Stage 3 uses SwiftShip; Stage 4 may compare both.
- Concept bridges (Python/Spark/KQL/DAX) use the current lesson's data, e.g.
  "In Python, a list is like one column of FreshMart's `products` table."

## 5. Cleanup steps

Assume the learner has never deleted or reset anything. For every cleanup:
- Say what will be removed and why it is safe.
- Say what it costs if you skip it.
- One action per step, with "You should now see:".
- Say how to check it worked.

## 6. Name tokens

Never write a literal resource name. Use tokens; the site fills in the
learner's values from **My Names**.

| Token | Meaning | Default |
|---|---|---|
| `{{LEARNER}}` | learner initials, 2–4 lowercase letters | `ab` |
| `{{PROJECT}}` | FreshMart project code, 2–6 lowercase letters | `fm` |
| `{{SS_PROJECT}}` | SwiftShip project code (inside `<SwiftShip>`, `{{PROJECT}}` means this) | `ss` |
| `{{ENV}}` | `dev`, `test` or `prod` | `dev` |
| `{{REGION}}` | Azure region | `uksouth` |
| `{{RG}}` | resource group | `rg-{{PROJECT}}-{{ENV}}` |
| `{{SQL_SERVER}}` | Azure SQL logical server | `sql-{{PROJECT}}-{{LEARNER}}-{{ENV}}` |
| `{{SQL_DB}}` | Azure SQL database | `sqldb-{{PROJECT}}-{{ENV}}` |
| `{{STORAGE}}` | ADLS Gen2 storage account (no hyphens, ≤24 chars) | `st{{PROJECT}}{{LEARNER}}{{ENV}}` |
| `{{WORKSPACE}}` | Fabric workspace | `ws-{{PROJECT}}-{{ENV}}` |
| `{{LAKEHOUSE}}` | Fabric lakehouse prefix | `lh_{{PROJECT}}` |
| `{{EVENTHOUSE}}` | Fabric eventhouse (and its KQL database) | `eh_{{PROJECT}}` |
| `{{AOAI}}` | Azure OpenAI resource (its web address, so lowercase, digits, hyphens) | `oai-{{PROJECT}}-{{LEARNER}}-{{ENV}}` |
| `{{REPO}}` | learner's GitHub repo | `{{PROJECT}}-data-platform` |
| `{{TEST_USER}}` | test user (a store manager), the part before the @; shared by both companies (Plan 14 SG2) | `manager.{{LEARNER}}` |
| `{{MANAGERS_GROUP}}` | security group for managers; every M13 grant goes to it, never to the user | `sg-managers-{{ENV}}` |
| `{{DATA_OWNERS_GROUP}}` | security group for data owners (the certifiers) | `sg-data-owners-{{ENV}}` |
| `{{API_APP}}` | Microsoft Entra app registration for the data API (M13-L24) | `api-{{PROJECT}}-{{ENV}}` |
| `{{SQL_DB_TEST}}` | test SQL database, deployed only by GitHub Actions (M14-L02) | `sqldb-{{PROJECT}}-test` |
| `{{SQL_DB_PROD}}` | production SQL database, deployed only by Azure Pipelines (M14-L02) | `sqldb-{{PROJECT}}-prod` |
| `{{WORKSPACE_TEST}}` | test Fabric workspace (M14-L19) | `ws-{{PROJECT}}-test` |
| `{{WORKSPACE_PROD}}` | production Fabric workspace (M14-L19) | `ws-{{PROJECT}}-prod` |
| `{{DEPLOY_ID}}` | managed identity GitHub uses to deploy to test (M14-L06) | `id-{{PROJECT}}-deploy-test` |
| `{{RELEASE_ID}}` | managed identity Azure DevOps uses to release to production (M14-L14) | `id-{{PROJECT}}-release-prod` |
| `{{DEVOPS_ORG}}` | Azure DevOps organization, shared by both companies (M14-L13) | `{{LEARNER}}-learning` |
| `{{DEVOPS_PROJECT}}` | Azure DevOps project (M14-L13) | `{{PROJECT}}-release` |
| `{{LOG_WORKSPACE}}` | Log Analytics workspace, made in M15-L14 and deleted in M15-L15 | `log-{{PROJECT}}-{{ENV}}` |

**How to write a token:** in code blocks, write it as is (`az group create --name {{RG}}`).
In prose, always put it in inline code: `` `{{RG}}` ``. Lessons are MDX,
where a bare `{{RG}}` in prose is read as code and breaks the build. Never
escape the braces (`\{\{RG\}\}`); the content check rejects that.

Add new tokens to `site/src/data/names.ts` **and** this table in the same change.
After the first use of a token in a lesson, add: *"Used a different name? Use
yours here — the My Names page can fill it in for you."*

## 7. Visual explainers

- Use a **`Flow`** (animated step-through diagram) when a topic has 3+ moving
  parts or happens in a time order. Use a **`Compare`** when the learner must
  choose between 2+ options. Every lesson starts with **`WhereAmI`**.
- Flows and comparisons are YAML data files in `site/src/content/flows/` and
  `site/src/content/compares/`, named `<lessonid>-<topic>.yaml`
  (e.g. `m02-l03-branching.yaml`). Max 6–8 steps,
  1–2 lines of narration per step, FreshMart/SwiftShip data only.
- Never rely on animation alone: the narration must make sense as plain text.
- Put flows in Stage 4 (Deep dive) or a concept bridge, not in the middle of
  Stage 1 copy steps. The one exception is a single "here's what you're about
  to build" flow at the top of Stage 1.

## 8. Exam lens

- Tag every skill the lesson really teaches in frontmatter `exams`, and update
  `site/src/data/exams/coverage.yml` from `planned` to `covered` in the same change.
- End the Deep dive with **"How the exam asks about this"**: 2–3 original
  practice questions set in FreshMart/SwiftShip, answers collapsed, each linked
  to its skill ID. Never copy real exam or practice-assessment questions.
- If a step needs a feature the Fabric trial lacks (Copilot in Fabric, AI
  functions), label it **"Watch and understand (needs paid capacity)"** and
  give the free alternative if one exists.

## 9. Keeping content current

- Update `lastVerified` whenever you re-check steps against the real product.
- Screens change: describe *what to look for* ("the blue **Create** button at
  the top"), not pixel positions.
- If a product feature is in preview, label it **Preview** and give the GA alternative.

## 9a. Step size and Stage 3 (rulings from Plan 4)

- One action per step. One short navigation sentence still counts as one
  action (open an app, a menu path, picking in a dialog).
- A code block of up to 3 lines that does one named job is one step.
- One form screen is one step: list the fields as a bullet list, then the
  screen's button. Separate screens are separate steps.
- A pair whose second step would be invisible (for example Focus mode on, then
  off) is one step with two numbered actions.
- "You should now see:" quotes real on-screen text (button labels, messages,
  headings). Never "you now understand".
- Stage 3 has no back-references such as "repeat steps 13 to 16". Write the
  actions inline.
- From M02 on, Stage 3 = cleanup steps, then the brief, then collapsed hints
  (commands inline are fine; files are created in VS Code), then how to submit.
  M01 setup lessons keep a step-by-step health check instead.
- Stage 4 walks every Stage 1 step: what it did, why, and one alternative.
  Fix the step numbers if steps move.
- Add a Troubleshoot box after steps that commonly fail (blocked downloads, UAC
  prompt, "command not found" until a new terminal, sign-in prompts).
- Time-sensitive facts (versions, package ids, product limits) are checked
  against current docs. Steps not run on a real laptop get
  **Checked against docs only. Not run on a real laptop.** in bold at the top
  of that Stage 4 section.
- Rubric `section` labels start with the lesson id, for example
  `M02-L03 Stage 1, step 4`.
- Honest `estMinutes` of 25 or less, counting Stage 1 + Stage 2 only. Split a
  lesson rather than exceed it. State the Stage 3 time separately ("Your
  SwiftShip turn: about N more minutes.") in the TL;DR and at the top of Stage 3.

## 10. Evaluation rubrics

Every lesson that has a "Your turn" needs a rubric: `evaluation/rubrics/<lessonId>.yml`
(e.g. `M03-L01.yml`). It holds `lessonId`, `title`, `checks` and `selfCheck`.

- **`selfCheck`** — questions the learner ticks on the lesson page (see `SelfCheck`
  above). Each has an `id` (kebab-case), a `question` and a FreshMart `goodExample`.
- **`checks`** — things the free `check.py` script verifies in the learner's repo. Each
  has `id`, `label`, `hint` (a kind next step), an optional `section` and a `type`:
  - `file_exists` — a file is in the repo.
  - `mermaid_entities` — a Mermaid `erDiagram` or `flowchart` file names these entities.
  - `mermaid_relationships` — the diagram links these pairs of entities.
  - `mermaid_keys` — these entities have primary keys in the diagram.
  - `sql_defines` — a SQL file creates these tables, views or procedures.
  - `git_min_commits` — the repo has at least N commits.
  - `git_branch_merged` — a branch matching a pattern was merged.
  - `git_min_merges` — at least N merge commits.
  - `git_conflict_resolved` — a merge conflict was resolved.
  - `command_works` — a tool runs on the laptop: `command: [exe, ...args]` (its own version command, no shell), optional `minVersion` such as `"2.38"` (dotted numbers). Used by the M01 health check.
- **Rules for `checks` text and types:**
  - Checks only test what the SwiftShip brief states (required entities, keys, names, Git
    steps). If the brief does not say it, do not check it.
  - `hint` is a kind next step, printed as `Next step: <hint>`. It never lists answer items
    (no entity names, no relationship pairs). The failure reason already names what is missing.
  - `section` is optional, for example `M03 Stage 1, step 6`. When present it is printed as
    `Re-read: <section>`.
  - Use plain ASCII in `title`, `label`, `hint` and `section` (no curly quotes or en dashes);
    the schema rejects anything else because `check.py` prints ASCII only.
  - `path` tokens resolve with FreshMart-scope names (`{{PROJECT}}` is `fm`). `check.py` runs in
    the learner's SwiftShip repo, so prefer plain paths like `m03-requirements/er-diagram.md`.
  - `selfCheck` text must not contain `{{TOKENS}}`: it renders inside the SwiftShip block, and a
    FreshMart example must keep FreshMart names.
  - A new check `type` needs a handler in `learner-template/check.py` (`CHECKS`), a schema entry
    in `site/src/lib/rubric-schema.ts` and a test.
- After editing a rubric run `cd site && npm run build:rubrics` (compiles them for
  `check.py`). `npm run check:rubrics` (part of `npm run verify`) fails if they are stale.
- The learner runs `python check.py Mxx` (the module id, e.g. `python check.py M03`)
  in their repo.

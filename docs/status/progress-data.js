// Live data for docs/status/index.html. The page re-reads this file every 20 seconds.
// RULE (see CLAUDE.md "Progress page"): after every finished task, update `updated`,
// `now`, the affected rows below, and add one line at the TOP of `activity`.
// Status values: done | active | next | waiting | planned | open
window.PROGRESS = {
  updated: "2026-11-25 — Plan 6 merged (PR #3, 831adb8)",
  phase: "v0 — Plans 1–6 merged; owner real Azure run (Task 16) pending; Plan 7 (M06) next",
  now: "Plan 6 done. Waiting for: your real Azure run (Task 16) when you choose; then Plan 7 (M06 landing zone)",

  kpis: [
    { label: "Plans merged", value: 6, of: 6 },
    { label: "Plan 6 lessons passed review", value: 23, of: 23 },
    { label: "v0 'done' criteria met", value: 3, of: 5 },
    { label: "Lessons written (M00–M05)", value: 36, of: 36 },
    { label: "Exam skills taught so far", value: 21, of: 179 },
    { label: "Course modules with lessons", value: 6, of: 17 },
  ],

  // 1. What was asked (docs/requirements/user-requirements.md)
  asks: [
    { id: "R0", area: "Product", ask: "Learning site for real-world Azure + Fabric data engineering, ending at Power BI; v0 local, v1 free public host, v2 logins + database", status: "active", where: "v0 built; v1/v2 later" },
    { id: "R1", area: "Learner start", ask: "Assume basic SQL only, ADHD-friendly, setup from a bare Windows laptop", status: "done", where: "Authoring guide, content check, M01 (6 lessons)" },
    { id: "R2", area: "Project-based", ask: "FreshMart (taught) + SwiftShip (learner does it); requirement, conceptual, logical, ER, architecture diagrams", status: "done", where: "Both requirement packs, seed data, M03" },
    { id: "R3", area: "Lesson sequence", ask: "Follow along → Q&A → Your turn (cleanup first) → Deep dive; life-cycle order; evaluate via learner's Git repo", status: "done", where: "Every lesson; check.py + SelfCheck" },
    { id: "R4", area: "AI-assisted dev", ask: "Claude Code + Copilot, validating AI changes, guardrails to production", status: "planned", where: "M16 (and M14 for guardrails)" },
    { id: "R5", area: "Languages", ask: "In-context Python/Spark/KQL bridges + separate tracks", status: "planned", where: "Tracks M20–M24" },
    { id: "R6", area: "Exam mapping", ask: "DP-600/700/800 skills, courses, labs; map every module; extra lessons for gaps", status: "done", where: "179 skills + 48 Learn modules mapped, owner-approved" },
    { id: "R7", area: "Name flexibility", ask: "Lessons still work if the learner picked different names", status: "done", where: "Name tokens + My Names page" },
    { id: "R8", area: "How it's built", ask: "Context files in repo, local first then GitHub, Git explained, cheapest model per task", status: "active", where: "GitHub step (Plan 5) not started" },
  ],

  // 2. Plans and models (docs/superpowers/plans/)
  plans: [
    { id: "Plan 1", name: "Platform", status: "done", merge: "a05e9ef", tasks: [
      ["Scaffold Astro + Starlight site", "Sonnet 5.5"],
      ["git init, explained to owner", "Opus 5.5 (main)"],
      ["Storage, names, My Names, content schema", "Sonnet 5.5"],
      ["Progress ticks, Focus mode, Flow, Compare, lesson frame", "Sonnet 5.5"],
      ["Exam schema, coverage check, Exam Map, home dashboard", "Sonnet 5.5"],
      ["verify command + link check; final test run", "Sonnet 5.5 + site-tester (Haiku 5.5)"],
      ["Whole-branch review", "Opus 5.5"],
    ]},
    { id: "Plan 2", name: "Exam data + coverage", status: "done", merge: "75868ff", tasks: [
      ["Coverage check hardening", "Sonnet 5.5"],
      ["DP-700, DP-600, DP-800 data (in parallel)", "exam-researcher (Haiku 5.5)"],
      ["Full coverage map + proposed mapping", "exam-mapper (Sonnet 5.5)"],
      ["Exam Map shows Learn modules and labs", "Sonnet 5.5"],
      ["Owner checkpoint: mapping approved (merge 9d7e69d)", "Owner + Opus 5.5"],
    ]},
    { id: "Plan 3", name: "Evaluation toolkit", status: "done", merge: "1d75197", tasks: [
      ["Rubric schema, M02/M03 rubrics", "Sonnet 5.5"],
      ["check.py core, Mermaid + SQL checks", "Sonnet 5.5"],
      ["Git checks + generated sample repos", "Sonnet 5.5"],
      ["SelfCheck component on lesson pages", "Sonnet 5.5"],
    ]},
    { id: "Plan 4", name: "Content M00–M03", status: "done", merge: "7a457a8", tasks: [
      ["Mermaid, template zip, command_works check, seed data", "Sonnet 5.5"],
      ["FreshMart + SwiftShip packs, glossary", "lesson-author (Sonnet 5.5)"],
      ["Rubrics for all lessons, leak guard", "Sonnet 5.5"],
      ["13 lessons (M00×1, M01×6, M02×4, M03×2)", "lesson-author (Sonnet 5.5)"],
      ["Review of every lesson → PASS", "lesson-reviewer (Sonnet 5.5)"],
      ["Whole-branch review + fix wave", "Opus 5.5"],
    ]},
    { id: "Plan 5", name: "GitHub (private repo, push, PR, Actions)", status: "done", merge: "cb589b1, 56b42b5", tasks: [
      ["Write the plan (done)", "Opus 5.5"],
      ["T1 secret scan, README, CI workflow (done, review clean)", "Sonnet 5.5 + Sonnet reviewer + Haiku re-review"],
      ["T2 create private repo + first push (done)", "Opus 5.5 (main) explains each Git step"],
      ["T3 first PR with Actions (done: green first time, merged cb589b1)", "Opus 5.5 + owner"],
      ["T4 lesson truth-check (M02-L04), docs, PR-only way of working (done, PR #2)", "Opus 5.5 + lesson-author/reviewer (Sonnet)"],
    ]},
    { id: "Plan 6", name: "M04 Azure foundations + M05 Azure SQL (23 lessons)", status: "done", merge: "831adb8 (PR #3)", tasks: [
      ["Write the plan (done)", "Opus 5.5"],
      ["T1–T4 check.py SQL kinds, SQL seed scripts, reference SQL projects + build/sync tests, rubrics", "Sonnet 5.5"],
      ["T5–T15 twenty-three lessons (M04 four done; M05 nineteen)", "lesson-author + lesson-reviewer (Sonnet 5.5)"],
      ["T16 owner's real run on Azure (budget, free DB) — PENDING, owner-paced", "Owner + Opus 5.5"],
      ["T17 final review, PR", "Opus 5.5"],
    ]},
  ],

  // 3. What was achieved
  achieved: [
    { what: "Website (Astro + Starlight) with name tokens, progress ticks, Focus mode, Flow, Compare, WhereAmI, exam tags, Exam Map, dashboard", plan: "Plan 1" },
    { what: "DP-600 / DP-700 / DP-800: 179 skills + 48 Learn modules, every one mapped to a course module (owner-approved 2026-11-17)", plan: "Plan 2" },
    { what: "check.py (offline, stdlib only) + rubrics + good/broken sample repos + SelfCheck lists", plan: "Plan 3" },
    { what: "FreshMart and SwiftShip requirement packs, diagrams, data dictionaries, seed data + generator; SwiftShip answers kept hidden", plan: "Plan 4" },
    { what: "Glossary, real overview pages, learner-template zip download", plan: "Plan 4" },
    { what: "13 lessons, each with a lesson-reviewer PASS; 13 rubrics", plan: "Plan 4" },
    { what: "Last full check: npm run verify exit 0 (end of Plan 4, 2026-11-17)", plan: "Plan 4" },
  ],

  doneCriteria: [
    { item: "Build, unit tests, browser tests and link check pass", status: "done" },
    { item: "M00–M03 each get a lesson-reviewer PASS", status: "done" },
    { item: "check.py passes good samples and flags broken ones (M02, M03)", status: "done" },
    { item: "Owner works through one lesson in the browser and signs it off", status: "open" },
    { item: "Owner's Git journey to GitHub + Actions (spec §7 item 6, Plan 5)", status: "waiting" },
  ],

  // 4. Yet to plan / build
  todo: [
    { item: "Plan 5 — GitHub: private repo, push, PR, GitHub Actions", kind: "Running", gate: "Owner sign-ins", status: "active" },
    { item: "Plan 6 — M04 + M05 (free Azure SQL tier; budget ₹10,000/month PAYG, alerts only)", kind: "Plan written", gate: "Merged (PR #3); real Azure run pending", status: "done" },
    { item: "v1: branch ruleset (PR + verify required) once the repo is public", kind: "Settings", gate: "v1", status: "planned" },
    { item: "Fabric Apps (Rayfin SDK): still Preview on Learn; not a host. Maybe an optional lesson later", kind: "Finding", gate: "—", status: "planned" },
    { item: "M06 ADLS Gen2 landing zone (0 exam skills by your choice — revisit)", kind: "Plan not written", gate: "—", status: "planned" },
    { item: "M07–M11 Fabric: lakehouse, notebooks, warehouse, Power BI, real-time", kind: "Plan not written", gate: "Fabric trial", status: "planned" },
    { item: "M12–M16 Gen AI in SQL, security, CI/CD, monitoring, AI-assisted dev", kind: "Plan not written", gate: "—", status: "planned" },
    { item: "Tracks M20–M24: Python, Spark, KQL, DAX, T-SQL", kind: "Plan not written", gate: "—", status: "planned" },
    { item: "Clean Windows 11 VM run of M01 (fix timings, Python PATH claim)", kind: "Owner task", gate: "Before v1", status: "planned" },
    { item: "v1: free public host + licences", kind: "Decision", gate: "Before v1", status: "planned" },
    { item: "v2: logins, database, hosted AI evaluation", kind: "Design later", gate: "After v1", status: "planned" },
    { item: "Deferred minor fixes (Plans 2–4, ~25 items)", kind: "Small fixes", gate: "Any time", status: "planned" },
  ],

  // 5. Next step and input needed from the owner
  inputs: [
    { q: "Review the site (running at http://localhost:4321) and sign off one lesson", why: "Last open v0 'done' criterion", status: "open" },
    { q: "Merge PR #2 (Plan 5 docs) when its verify is green", why: "Finishes Plan 5", status: "done" },
    { q: "Two learner repos (fm = FreshMart, ss = SwiftShip) or one?", why: "Changes the template and M02 checks", status: "done" },
    { q: "Install .NET SDK 10 on this laptop for Plan 6 tests? (else CI only)", why: "Lets SQL projects build locally", status: "done" },
    { q: "Read docs/exam-map/unlinked-skills.md (57 skills with no Learn module)", why: "Later, by your choice", status: "waiting" },
    { q: "Licences for code and lessons (host decided: Azure Static Web Apps Free)", why: "Before v1", status: "waiting" },
  ],

  // Newest first. Add one line per finished task.
  activity: [
    { when: "2026-11-25", what: "Plan 6 DONE: PR #3 merged (831adb8); worktree removed; after-merge docs on branch docs/after-plan-6" },
    { when: "2026-11-25", what: "Whole-branch review (Opus): no critical findings; fix wave aligned 4 SwiftShip answer files with the briefs, added the routes keys to M05-L06, coverage and doc fixes; verify exit 0" },
    { when: "2026-11-25", what: "Owner ruled: 25-minute limit counts Stage 1+2; SwiftShip turn shown separately (S24). All 19 M05 lessons PASS; verify exit 0 (333 unit, 75 browser); committed 93dbd2f, 1e0ef85, 0b162b6" },
    { when: "2026-11-24", what: "M05-L04 to L08 PASS. Reviews kept failing on honest time, so M05 grew to 19 lessons (rulings S14–S23); SwiftShip Stage 3 now publishes only where live data is the point (S20). L09–L19 written; usage limit hit once, work resumed" },
    { when: "2026-11-24", what: "M05-L01 Tools, M05-L02 Create free DB, M05-L03 Connect and pause: lesson-reviewer PASS. Splits S10, S11, S13 make M05 twelve lessons; rubrics renumbered, tests pass" },
    { when: "2026-11-24", what: "Resumed: M05-L01 split started with the seven review fixes; ruling S9 — earlier versions of reference SQL files live in evaluation/reference/freshmart/stages/<lesson>/ and are tested too" },
    { when: "2026-11-24", what: "M05-L01 review FAIL (too long; STOP-if-not-free warning too late). Ruling: split into Tools + Free database; M05 now 9 lessons; rubrics renumbered, tests pass; paused here (usage limit)" },
    { when: "2026-11-24", what: "M04-L04 Capacity and gateways committed (6f33016): DP-600 1.2.5 + 1.1.3 covered; M04 complete (4 lessons)" },
    { when: "2026-11-24", what: "M04-L03 Budgets, alerts and cleanup committed (7e8ae66): trimmed 20 → 16 steps after review; PASS; verify exit 0" },
    { when: "2026-11-24", what: "M04-L01 + M04-L02 committed (88c6fcf) after lesson-reviewer PASS; verify exit 0 (297 unit, 75 browser); fixed a stale test and the flaky rubric test" },
    { when: "2026-11-24", what: "M04-L01 review FAIL (honest time 40+ min): ruling — split into M04-L01 resource groups + M04-L02 naming plan; budgets → L03, gateways → L04; rubrics renumbered, sample tests pass" },
    { when: "2026-11-24", what: "Plan 6 Task 4 DONE (d04fa81): 11 rubrics; check.py searches SQL project folders; no lingering dotnet build servers; leak guard now protects reference code" },
    { when: "2026-11-24", what: "Plan 6 Task 3 DONE (9ebe47b): FreshMart + SwiftShip SQL projects build in CI; review found a price-reset trap for the trigger demo, fixed; comments made beginner-friendly" },
    { when: "2026-11-24", what: "Plan 6 Task 2 DONE (4a3bfde): 10 SQL insert scripts from the seed data; Azure foundations map node; review approved" },
    { when: "2026-11-24", what: "Plan 6 Task 1 DONE (23e82c1): review found a Windows hang risk in the time limit; fixed (kills the whole process tree) and re-review approved" },
    { when: "2026-11-24", what: "Plan 6 Task 1 built (76dbf29): check.py knows SQL functions/triggers/sequences/indexes, command time limit, hard-coded-name rule for M04+" },
    { when: "2026-11-24", what: ".NET SDK 10.0.404 installed; Plan 6 worktree created (feat/m04-m05)" },
    { when: "2026-11-24", what: "Plan 5 DONE: PR #2 merged (56b42b5)" },
    { when: "2026-11-24", what: "PR #2 opened: lesson fix (passed lesson-reviewer after one fix round), Plan 5 docs, Plan 6 plan" },
    { when: "2026-11-24", what: "Task 4: M02-L04 fixed from the real run (.git optional, no window if signed in, real output lines); journal, spec (host decided), CLAUDE.md (PR-only), execution record" },
    { when: "2026-11-24", what: "Owner merged PR #1 (cb589b1); local main pulled, feat/ci deleted" },
    { when: "2026-11-24", what: "PR #1 verify passed first time on GitHub Actions (1m26s): 253 unit, build, 75 browser tests" },
    { when: "2026-11-24", what: "GitHub CLI 2.105.0 installed; owner signed in; owner opened PR #1" },
    { when: "2026-11-24", what: "feat/ci pushed; PR link ready" },
    { when: "2026-11-24", what: "Plan 5 Task 2 done: origin linked, main pushed to private repo (commits already use the no-reply email)" },
    { when: "2026-11-24", what: "Plan 5 Task 1 done: Actions bumped to v7 after review; re-review approved (d11d93e)" },
    { when: "2026-11-24", what: "Plan 5 Task 1 built (CI workflow, README, secret scan clean); in review" },
    { when: "2026-11-24", what: "Plan 6 written: M04 + M05, 11 lessons, free Azure SQL tier" },
    { when: "2026-11-24", what: "Fabric Apps checked on Microsoft Learn: still Preview; Azure Static Web Apps Free stays" },
    { when: "2026-11-24", what: "Plan 5 written and started on branch feat/ci" },
    { when: "2026-11-24", what: "Progress page committed (merge d5a8e53); site dev server started for owner review" },
    { when: "2026-11-24", what: "Status review: read handoff, plans, memory; built this progress page" },
    { when: "2026-11-17", what: "Plan 4 merged (7a457a8): content M00–M03, verify exit 0" },
    { when: "2026-11-17", what: "Owner-approved exam mapping merged (9d7e69d)" },
    { when: "2026-11-17", what: "Plan 3 merged (1d75197): evaluation toolkit" },
    { when: "2026-11-16", what: "Plan 2 merged (75868ff): exam data + coverage" },
    { when: "2026-11-16", what: "Plan 1 merged (a05e9ef): platform" },
  ],
};

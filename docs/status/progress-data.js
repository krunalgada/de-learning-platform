// Live data for docs/status/index.html. The page re-reads this file every 20 seconds.
// RULE (see CLAUDE.md "Progress page"): after every finished task, update `updated`,
// `now`, the affected rows below, and add one line at the TOP of `activity`.
// Status values: done | active | next | waiting | planned | open
window.PROGRESS = {
  updated: "2026-11-24 (session start: status review)",
  phase: "v0 — local build. Plans 1–4 merged; waiting on owner review",
  now: "Owner reviews the site and signs off one lesson (spec §7)",

  kpis: [
    { label: "v0 plans merged", value: 4, of: 5 },
    { label: "v0 'done' criteria met", value: 3, of: 5 },
    { label: "Lessons written (M00–M03)", value: 13, of: 13 },
    { label: "Exam skills taught so far", value: 3, of: 179 },
    { label: "Course modules with lessons", value: 4, of: 17 },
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
    { id: "Plan 5", name: "GitHub (private repo, push, PR, Actions)", status: "waiting", merge: "—", tasks: [
      ["Write the plan", "Opus 5.5"],
      ["Create private repo, push, branch + PR (owner signs in)", "Opus 5.5 (main) explains each Git step"],
      ["GitHub Actions running build + tests", "Sonnet 5.5"],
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
    { item: "Plan 5 — GitHub: private repo, push, PR, GitHub Actions", kind: "Plan not written", gate: "Your go-ahead", status: "waiting" },
    { item: "M04 Azure foundations + M05 Azure SQL source DB (M05 must install the SQL extension)", kind: "Plan not written", gate: "Needs small Azure spend", status: "planned" },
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
    { q: "Review the site and sign off one lesson (suggest M02-L01 or M03-L01)", why: "Last open v0 'done' criterion", status: "open" },
    { q: "Go-ahead for Plan 5 (GitHub)? You will sign in; repo stays private until v1", why: "Nothing is pushed without your word", status: "open" },
    { q: "After v0: start M04 + M05 (needs a small Azure budget) or something else first?", why: "Sets the order of Plans 6+", status: "open" },
    { q: "Keep two learner repos (fm-… and ss-…) or one? (Plan 3 ruling R5)", why: "Changes the template and M02 checks", status: "open" },
    { q: "Read docs/exam-map/unlinked-skills.md (57 skills with no Learn module)", why: "Optional, improves Learn links", status: "open" },
    { q: "Before v1: host (Azure Static Web Apps Free vs GitHub Pages) and licences", why: "Not urgent", status: "open" },
  ],

  // Newest first. Add one line per finished task.
  activity: [
    { when: "2026-11-24", what: "Status review: read handoff, plans, memory; built this progress page" },
    { when: "2026-11-17", what: "Plan 4 merged (7a457a8): content M00–M03, verify exit 0" },
    { when: "2026-11-17", what: "Owner-approved exam mapping merged (9d7e69d)" },
    { when: "2026-11-17", what: "Plan 3 merged (1d75197): evaluation toolkit" },
    { when: "2026-11-16", what: "Plan 2 merged (75868ff): exam data + coverage" },
    { when: "2026-11-16", what: "Plan 1 merged (a05e9ef): platform" },
  ],
};

# User Requirements

Source: the owner's brief and follow-up answers (2026-11-16). IDs are stable;
refer to them in plans, commits and reviews (e.g. "implements R3.2").

## R0 — Product

| ID | Requirement |
|---|---|
| R0.1 | A learning website that teaches a fresher real-world data engineering on the Azure stack: Azure SQL Database, ADLS Gen2, Gen AI features, Microsoft Fabric, Power BI. |
| R0.2 | Also teaches the engineering around it: VS Code project setup and daily use, Git and GitHub, Azure DevOps, CI/CD with GitHub Actions and Azure DevOps Pipelines, Fabric deployment. |
| R0.3 | Everything is learnable in one place; the learner should not need to leave the site to understand a topic (external links are optional extras only). |
| R0.4 | Content must be easy to update as Azure/Fabric change and as new modules are developed. |
| R0.5 | v0 runs on the owner's local machine for personal use: a static site with semi-dynamic features in the browser. |
| R0.6 | v2: hosted site with learner login, saved progress, database; each learner profile holds their own names and their own way of getting Azure and Fabric access. |
| R0.7 | v1: the site is deployed from Git to a free public host; it is public for any fresher to learn from, and the repo is usable by others as a template. |

## R1 — Learner starting point

| ID | Requirement |
|---|---|
| R1.1 | Assume the learner only knows basic SQL query writing. |
| R1.2 | ADHD-friendly presentation throughout. |
| R1.3 | Explain setting up the whole system from scratch: software installs, accounts, environment configuration. |

## R2 — Project-based learning

| ID | Requirement |
|---|---|
| R2.1 | Learning is built on realistic simulated use cases. |
| R2.2 | One use case is taught step by step (FreshMart); a parallel one is done by the learner on their own (SwiftShip). |
| R2.3 | Teach understanding requirements and producing: project requirement diagram, conceptual diagram, logical diagram, ER diagram, and architecture/data-flow diagrams. |
| R2.4 | Any example must come from the active use case — no random examples. |

## R3 — Lesson sequence and structure

| ID | Requirement |
|---|---|
| R3.1 | Stage 1 — Follow along: learner copies exactly (setup requirements, how to do the setup, code, run, system setup). |
| R3.2 | Stage 2 — Questions and answers to check understanding. |
| R3.3 | Stage 3 — Your turn: learner repeats the process on the parallel use case. If cleanup is needed first, cleanup steps come first and assume the learner has never cleaned up anything. |
| R3.4 | Stage 4 — Deep dive: detailed explanation of every step, after the whole step is complete. |
| R3.5 | Topics are organised along the project life cycle, software development life cycle and data engineering life cycle, ending at the reporting life cycle. |
| R3.6 | The learner's implementation can be evaluated through their Git repo. v0/v1: free check script + self-assessment checklist (owner decision 2026-11-16). v2: AI agent evaluation run on the host. |

## R4 — AI-assisted development (after the core path)

| ID | Requirement |
|---|---|
| R4.1 | Once the learner can build on their own, teach AI-assisted development in VS Code with Claude Code and GitHub Copilot. |
| R4.2 | Teach how to validate AI-made changes. |
| R4.3 | Teach how to stop AI-made changes from reaching production directly (branch protection, PRs, approvals, environments). |

## R5 — Supporting languages

| ID | Requirement |
|---|---|
| R5.1 | When Python, Spark or KQL is needed, give a basic in-context explanation at that point in the lesson. |
| R5.2 | Separate learning tracks for Python, Spark and KQL, still using the project use cases. |

## R6 — Certification mapping

| ID | Requirement |
|---|---|
| R6.1 | Build a resource and topic map from the DP-600, DP-700 and DP-800 study guides and course pages, including their sub-modules, practice assessments and labs. |
| R6.2 | Map every project module to where it appears in each exam, so the learner sees how use case and exam connect. |
| R6.3 | Exam topics not naturally covered by the use cases get extra in-context lessons (still project-based). |

Sources:
- DP-600 study guide: https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/dp-600
- DP-600 course: https://learn.microsoft.com/en-us/training/courses/dp-600t00
- DP-700 study guide: https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/dp-700
- DP-700 course: https://learn.microsoft.com/en-us/training/courses/dp-700t00
- DP-800 study guide: https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/dp-800
- DP-800 course: https://learn.microsoft.com/en-us/training/courses/dp-800t00

## R7 — Name flexibility

| ID | Requirement |
|---|---|
| R7.1 | Every example must still be easy to follow if the learner used different names from ours. |

## R8 — How the platform itself is built

| ID | Requirement |
|---|---|
| R8.1 | Keep Claude Code context artifacts in the repo (system context, user context, learner persona, requirements, memory, agent definitions). |
| R8.2 | Build locally first, validate locally, then move to Git and GitHub. |
| R8.3 | Explain Git/GitHub to the owner during the build. |
| R8.4 | Document which AI agent and model is used for which development task, and choose the cheapest suitable model per task. |

# User Context — the project owner

Who Claude is working *for* when building this repo.

## Role

- Owner and sole maintainer of the learning platform.
- Building it first for **personal use on a local Windows 11 machine**, later
  to host it publicly with learner logins.
- Comfortable with data engineering concepts on the Azure stack; **learning Git
  and GitHub hands-on while building this project.**

## How they want to work

- Explain Git/GitHub steps in plain language as they happen (what, why, what
  could go wrong). Log them in `docs/git-journal.md` so the log can later
  become lesson material.
- Build locally first, validate locally, then move to Git, then GitHub.
- Cost-aware with AI: route each task to the cheapest model that does it well;
  do not default everything to Opus.
- Wants the content to be easy to update as Azure/Fabric features change and
  as new modules get added.

## Machine (checked 2026-11-16)

| Tool | Status |
|---|---|
| Git | 2.50.1 installed |
| Node.js / npm | 24.21 / 11.19 installed |
| Python | 3.11.9 installed |
| VS Code | 1.145 installed |
| winget | 1.29 installed |
| Azure CLI | not installed |
| GitHub CLI (`gh`) | not installed |

## Roadmap

- **v0 (now):** local, personal use. Static + semi-dynamic (browser-only) site.
- **v1:** deployed from GitHub to a free public host; public repo others can
  use as a template.
- **v2:** learner login, saved progress, database, a profile that stores the
  learner's own names and their own way of getting Azure and Fabric access
  (free account, company tenant, trial, etc.).

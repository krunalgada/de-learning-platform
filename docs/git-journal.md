# Git Journal

A plain-English log of every Git and GitHub step taken while building this
project. Each entry: what we ran, what it did, why, and what to watch out for.
This log will later feed module M02 (Git and GitHub).

## 2026-11-16 — Starting point

- The project folder `D:\claude_code\learning_module` is **not a Git repo yet**.
  That is on purpose: we build and check things locally first, then turn the
  folder into a Git repo, then connect it to GitHub.
- Git 2.50.1 is already installed. The GitHub CLI (`gh`) is not; we will use
  the GitHub website for the first repo, then decide whether to install `gh`.

## 2026-11-16 — First commit

The site was built and checked in the browser first (`npm run build`,
`npm run dev`). Only then did we start using Git.

| Command / file | What it does | Watch out for |
|---|---|---|
| `.gitignore` | Lists what Git must never save: `node_modules/` (re-created by `npm install`), build output, test reports, `.env` secrets. | Add it **before** the first `git add`, or big/secret files sneak into history. |
| `git init -b main` | Creates the hidden `.git` folder that holds all history. `-b main` names the first branch `main`. | Run it once, in the project's top folder. |
| `git status` | Shows what Git sees: untracked (new), modified, staged. | Run it before every commit — it's free and stops surprises. |
| `git add .` | *Stages* files: chooses what goes into the next snapshot. `.` = everything in this folder (minus ignored files). | Check `git status` after; staged ≠ saved yet. |
| `.gitattributes` with `* text=auto eol=lf` | Stores every text file with Linux line endings in the repo. Windows uses CRLF, Linux/macOS LF; mixing them makes every line look "changed". | Git warned "LF will be replaced by CRLF" — this file is the fix. `git add --renormalize .` re-applies it to staged files. |
| `git commit -m "…"` | Saves the staged files as a snapshot with a message, your name/email and a timestamp. | Write *why*, not just *what*. Messages here use `type: summary` (e.g. `feat:`, `fix:`, `docs:`, `chore:`). |
| `git log --oneline` | Lists commits, newest first, one line each. `6e8cc94` is the first commit's short ID. | The ID is a fingerprint of the exact snapshot — any change makes a new ID. |

_Next entry: creating a branch for the platform work._

## 2026-11-16 — Task 3 (storage module)

| Command | What it does | Watch out for |
|---|---|---|
| `git branch --show-current` | Prints the name of the branch you are on (here `feat/platform`). | Handy sanity check before committing so work lands on the right branch. |
| `git diff --stat` | Summarises which files changed and by how many lines, without showing the changes. | Only shows unstaged changes; use `--staged` after `git add`. |

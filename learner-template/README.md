# My Data Engineering Repo

This is the starter folder for your course repos. You make two repos from it:

- `fm-data-platform` - the FreshMart follow-along. `check.py` does not check it.
- `ss-data-platform` - your SwiftShip work. **This is the one `check.py` checks.**

`check.py` is a small program that tells you what is missing in your SwiftShip work.
It works offline by default. Some lessons also have optional online checks: sign in with `az login`, then add `--online` (for example `python check.py M06 --online`). Online checks only read from Azure (they never create, change or delete anything). Without `--online` they show as `[SKIPPED]`. check.py sends nothing anywhere (the Azure CLI may send its own usage data; turn it off with `az config set core.collect_telemetry=false`). The M01 checks run your tools' own version commands (like `git --version`) and only read the answer.

The online checks look at your **SwiftShip** resources in Azure, so they use the SwiftShip names: the same names as on the My Names page, built with your SwiftShip project code (`SS_PROJECT`), for example `stssabdev` and `rg-ss-dev`. If a SwiftShip name was taken and you picked another one, add a line to `learner.config.yml` with `SS_` in front of the name, for example `SS_STORAGE: stssxyzdev` or `SS_SQL_SERVER: sql-ss-ab-dev2`. A line without `SS_` (like `STORAGE: ...`) is for FreshMart and does not change the online checks.

## What you need

- Python 3.10 or newer. Test it: open a terminal and type `python --version`.
- If `python` opens the Microsoft Store instead, type `py --version`. If that works, use `py` wherever this page says `python`.

## How to run a check

1. Open File Explorer and go to your `ss-data-platform` folder (the one that contains `check.py`).
2. Right-click an empty spot in the folder and choose **Open in Terminal**.
3. Open `learner.config.yml` and make sure your names are right. Copy them from the **My Names** page on the course site.
4. Type the module you want to check, for example:

```
python check.py M03
```

   (or `py check.py M03` if `python` opens the Microsoft Store)

5. Read the result. Fix anything marked FAIL, then run it again.
6. When there is no FAIL, go back to the lesson page and tick **Check your own work**.

You can check one lesson only: `python check.py M03-L01`.

## What the results mean

- **PASS** - this check is done. Nice.
- **FAIL** - something is missing or wrong. The line under it starts with `Next step:` and says what to do. Sometimes a `Re-read:` line tells you which part of the lesson to open.
- **SKIP** - this check needs a newer `check.py`. See "Getting a newer copy" below. It is not your fault.

The last line shows how many passed and failed. No FAIL means the lesson is done.

## Please do not edit these

Do not change `check.py` or anything in the `checks/` folder. They get replaced when you update. Your own files and `learner.config.yml` are yours to change.

## Getting a newer copy

Download the newest template zip from lesson M01-L02 (Get the course folders) on the course site (it is the file `learner-template.zip`). Extract it to a new folder, then copy the new `check.py` and the whole `checks/` folder into your repo, replacing the old ones.

## If it says "Run it in your repo folder"

You are in the wrong folder. Open the terminal from the folder that has `learner.config.yml` (step 1 and 2 above).

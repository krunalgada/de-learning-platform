# My Data Engineering Repo

This is your own repo for the course. You build the SwiftShip work here.
`check.py` is a small program that checks your work and tells you what is missing.

It works offline. It sends nothing anywhere.

## What you need

- Python 3.10 or newer. Test it: open a terminal and type `python --version`.

## How to run a check

1. Open a terminal in this folder (the one that contains `check.py`).
2. Open `learner.config.yml` and make sure your names are right.
3. Type the lesson you want to check, for example:

```
python check.py M03
```

4. Read the result. Fix anything marked FAIL, then run it again.

You can check one lesson only: `python check.py M03-L01`.

## What the results mean

- **PASS** - this check is done. Nice.
- **FAIL** - something is missing or wrong. The line under it says what to re-read.
- **SKIP** - this check needs a newer `check.py`. Ask for the latest copy. It is not your fault.

The last line shows how many passed and failed. No FAIL means the lesson is done.

## If it says "Run it in your repo folder"

You are in the wrong folder. Use `cd` to go to the folder that has `learner.config.yml`.

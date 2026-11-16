#!/usr/bin/env python3
"""check.py - checks your repo against a lesson's checklist. Works offline.

Usage:  python check.py M03        (every lesson in module M03)
        python check.py M03-L01    (one lesson)
Python 3.10+, standard library only.
"""
import argparse
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
CONFIG_NAME = "learner.config.yml"
TOKEN_RE = re.compile(r"\{\{([A-Z][A-Z0-9_]*)\}\}")
ID_RE = re.compile(r"^M\d{2}(-L\d{2})?$", re.IGNORECASE)


class CheckError(Exception):
    """A problem the learner can fix. The message is one plain line."""


# ---------------------------------------------------------------- config / names
def read_config(path):
    """Flat `KEY: value` lines. `#` starts a comment. No PyYAML needed."""
    out = {}
    for raw in Path(path).read_text(encoding="utf-8-sig").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or ":" not in line:
            continue
        key, _, value = line.partition(":")
        value = re.sub(r"\s+#.*$", "", value).strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1].strip()
        out[key.strip()] = value
    return out


def fill(text, names):
    """Replace {{TOKEN}} with its value. Unknown tokens are left as they are."""
    return TOKEN_RE.sub(lambda m: names.get(m.group(1), m.group(0)), text)


def _non_blank(v):
    return v.strip() if isinstance(v, str) and v.strip() else None


def resolve_names(config, names_json):
    """Same rules as the website: base value or default, then derived name."""
    out = {}
    for tok, default in names_json["baseDefaults"].items():
        out[tok] = _non_blank(config.get(tok)) or default
    for tok, template in names_json["derivedTemplates"].items():
        out[tok] = _non_blank(config.get(tok)) or fill(template, out)
    return out


# ---------------------------------------------------------------- check types
def check_file_exists(check, repo, names):
    rel = fill(check["path"], names)
    if (repo / rel).is_file():
        return True, "found " + rel
    return False, "cannot find " + rel


CHECKS = {"file_exists": check_file_exists}


def run_check(check, repo, names):
    """Returns (status, reason); status is PASS, FAIL or SKIP."""
    fn = CHECKS.get(check.get("type"))
    if fn is None:
        return "SKIP", "this check type is new - update check.py (get the latest from the course repo)"
    try:
        ok, reason = fn(check, repo, names)
    except Exception as exc:  # never show a traceback to the learner
        return "FAIL", "could not run this check (%s)" % type(exc).__name__
    return ("PASS" if ok else "FAIL"), reason


# ---------------------------------------------------------------- main
def ascii_only(text):
    return text.encode("ascii", "replace").decode("ascii")


def load_json(path, what):
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except FileNotFoundError:
        raise CheckError("%s is missing. Get the latest check.py and checks/ folder from the course repo." % what)
    except ValueError:
        raise CheckError("%s is damaged. Get a fresh copy from the course repo." % what)


def modules(rubrics):
    return sorted({k.split("-")[0] for k in rubrics})


def select(rubrics, wanted):
    wanted = wanted.upper()
    if not ID_RE.match(wanted):
        raise CheckError("'%s' is not a lesson id. Try one of: %s" % (wanted, ", ".join(modules(rubrics))))
    if "-L" in wanted:
        picked = [rubrics[k] for k in sorted(rubrics) if k.upper() == wanted]
    else:
        picked = [rubrics[k] for k in sorted(rubrics) if k.upper().startswith(wanted + "-")]
    if not picked:
        raise CheckError("No checks for %s. Available modules: %s" % (wanted, ", ".join(modules(rubrics))))
    return picked


def run(argv):
    ap = argparse.ArgumentParser(prog="check.py", description="Check your repo against a lesson checklist (works offline).")
    ap.add_argument("lesson", help="module or lesson id, e.g. M03 or M03-L01")
    args = ap.parse_args(argv)

    repo = Path.cwd()
    cfg_path = repo / CONFIG_NAME
    if not cfg_path.is_file():
        raise CheckError("%s not found here. Run it in your repo folder (the one with %s)." % (CONFIG_NAME, CONFIG_NAME))
    config = read_config(cfg_path)
    rubrics = load_json(HERE / "checks" / "rubrics.json", "checks/rubrics.json")
    names_json = load_json(HERE / "checks" / "names.json", "checks/names.json")
    names = resolve_names(config, names_json)
    chosen = select(rubrics, args.lesson)

    passed = failed = skipped = 0
    for rub in chosen:
        print("")
        print("%s - %s" % (rub["lessonId"], rub["title"]))
        for check in rub["checks"]:
            status, reason = run_check(check, repo, names)
            print(ascii_only("  [%s] %s - %s" % (status, fill(check["label"], names), reason)))
            if status == "PASS":
                passed += 1
            elif status == "FAIL":
                failed += 1
                print(ascii_only("         Re-read: %s" % fill(check["hint"], names)))
            else:
                skipped += 1
    print("")
    line = "%d passed, %d failed" % (passed, failed)
    if skipped:
        line += ", %d skipped" % skipped
    print(line)
    return 1 if failed else 0


def main():
    try:
        code = run(sys.argv[1:])
    except CheckError as exc:
        print(ascii_only("Problem: %s" % exc), file=sys.stderr)
        return 2
    except SystemExit as exc:  # argparse usage errors (it prints the usage text itself)
        return 2 if exc.code not in (0, None) else 0
    except Exception as exc:
        print("Problem: check.py hit an unexpected error (%s). Get the latest check.py from the course repo." % type(exc).__name__, file=sys.stderr)
        return 2
    return code


if __name__ == "__main__":
    sys.exit(main())

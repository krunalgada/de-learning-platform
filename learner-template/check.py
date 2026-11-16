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
def _decode(data):
    """UTF-8 (with or without BOM) or UTF-16 with BOM (PowerShell 5.1 writes this)."""
    try:
        if data[:2] in (bytes([0xff, 0xfe]), bytes([0xfe, 0xff])):
            return data.decode("utf-16")
        return data.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise CheckError("%s is not plain text. Open it in VS Code and save it with UTF-8 encoding." % CONFIG_NAME)


def read_config(path):
    """Flat `KEY: value` lines. `#` starts a comment. No PyYAML needed."""
    out = {}
    for raw in _decode(Path(path).read_bytes()).splitlines():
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
    return sorted({k.split("-")[0] for k, v in rubrics.items() if v.get("checks")})


EXAMPLE = "Example: python check.py M03"


def usage_error(rubrics, problem):
    return CheckError("%s %s Known modules: %s" % (problem, EXAMPLE + ".", ", ".join(modules(rubrics))))


def select(rubrics, wanted):
    wanted = wanted.upper()
    if not ID_RE.match(wanted):
        raise usage_error(rubrics, "'%s' is not a lesson id." % wanted)
    if "-L" in wanted:
        picked = [rubrics[k] for k in sorted(rubrics) if k.upper() == wanted and rubrics[k].get("checks")]
    else:
        picked = [rubrics[k] for k in sorted(rubrics) if k.upper().startswith(wanted + "-") and rubrics[k].get("checks")]
    if not picked:
        raise usage_error(rubrics, "No checks for %s." % wanted)
    return picked


def run(argv):
    ap = argparse.ArgumentParser(prog="check.py", description="Check your repo against a lesson checklist (works offline).")
    ap.add_argument("lesson", nargs="?", help="module or lesson id, e.g. M03 or M03-L01")
    args = ap.parse_args(argv)

    repo = Path.cwd()
    rubrics = load_json(HERE / "checks" / "rubrics.json", "checks/rubrics.json")
    if not args.lesson:
        raise usage_error(rubrics, "Tell me which module to check.")
    cfg_path = repo / CONFIG_NAME
    if not cfg_path.is_file():
        raise CheckError("%s not found here. Run it in your repo folder (the one with %s)." % (CONFIG_NAME, CONFIG_NAME))
    config = read_config(cfg_path)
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
    except KeyboardInterrupt:
        return 2
    except SystemExit as exc:  # argparse usage errors (it prints the usage text itself)
        return 2 if exc.code not in (0, None) else 0
    except Exception as exc:
        print("Problem: check.py hit an unexpected error (%s). Get the latest check.py from the course repo." % type(exc).__name__, file=sys.stderr)
        return 2
    return code


if __name__ == "__main__":
    sys.exit(main())

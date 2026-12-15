#!/usr/bin/env python3
"""check.py - checks your repo against a lesson's checklist. Works offline.

Usage:  python check.py M03        (every lesson in module M03)
        python check.py M03-L01    (one lesson)
Python 3.10+, standard library only.
"""
import argparse
import json
import fnmatch
import os
import re
import shutil
import subprocess
import sys
import tempfile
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


def resolve_swiftship_names(config, names_json):
    """SwiftShip names, like the website's resolveSwiftShipNames: the same base values, PROJECT is SS_PROJECT,
    and each derived name comes from its template. FreshMart overrides (STORAGE: ...) do not apply here;
    a SwiftShip override is written with SS_ in front (SS_STORAGE: ...)."""
    out = resolve_names({k: config[k] for k in names_json["baseDefaults"] if k in config}, names_json)
    out["PROJECT"] = out["SS_PROJECT"]
    for tok, template in names_json["derivedTemplates"].items():
        out[tok] = _non_blank(config.get("SS_" + tok)) or fill(template, out)
    return out


# ---------------------------------------------------------------- check types
def check_file_exists(check, repo, names):
    rel = fill(check["path"], names)
    if (repo / rel).is_file():
        return True, "found " + rel
    return False, "cannot find " + rel


# ---------------------------------------------------------------- tools on this laptop
VERSION_RE = re.compile(r"\d+(?:\.\d+)+")


def _version_tuple(text, size=0):
    """'2.38' -> (2, 38). Padded with zeros so 2.38 equals 2.38.0."""
    parts = [int(p) for p in text.split(".")]
    return tuple(parts + [0] * (size - len(parts)))


def _kill_tree(proc):
    """Stop the command and every process it started."""
    try:
        if os.name == "nt":
            # Full path: taskkill must be found even when PATH is unusual.
            taskkill = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "taskkill.exe")
            subprocess.run([taskkill, "/T", "/F", "/PID", str(proc.pid)], stdin=subprocess.DEVNULL,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=15)
        else:
            os.killpg(proc.pid, 9)
    except (OSError, subprocess.SubprocessError):
        pass
    try:
        proc.kill()
    except OSError:
        pass


def run_limited(cmd, repo, seconds):
    """Run cmd with a time limit that also covers child processes. Output goes to temp files, not pipes,
    so a leftover child cannot keep us waiting. Returns an object with returncode, stdout, stderr."""
    # No build servers left running after dotnet build: they would hold locks on bin/obj.
    env = dict(os.environ, MSBUILDDISABLENODEREUSE="1", DOTNET_CLI_USE_MSBUILD_SERVER="0",
               UseSharedCompilation="false", DOTNET_SKIP_FIRST_TIME_EXPERIENCE="1")
    with tempfile.TemporaryFile() as out, tempfile.TemporaryFile() as err:
        extra = {"start_new_session": True} if os.name != "nt" else {}
        proc = subprocess.Popen(cmd, cwd=str(repo), env=env, stdin=subprocess.DEVNULL, stdout=out, stderr=err, **extra)
        try:
            proc.wait(timeout=seconds)
        except subprocess.TimeoutExpired:
            _kill_tree(proc)
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                pass
            raise

        def read(f):
            f.seek(0)
            return f.read().decode("utf-8", errors="replace")

        return subprocess.CompletedProcess(cmd, proc.returncode, read(out), read(err))


def check_command_works(check, repo, names):
    """Run a tool's own version command (no shell, nothing is sent anywhere). Never prints the command's output."""
    exe, args = check["command"][0], check["command"][1:]
    seconds = check.get("timeoutSeconds", 30)
    resolved = shutil.which(exe)  # finds git.exe and npm.cmd on Windows
    if not resolved:
        return False, "cannot find %s - is it installed?" % exe
    try:
        r = run_limited([resolved] + list(args), repo, seconds)
    except subprocess.TimeoutExpired:
        return False, "%s took longer than %d seconds" % (exe, seconds)
    except OSError:
        return False, "cannot find %s - is it installed?" % exe
    if r.returncode != 0:
        return False, "%s did not work (exit %d)" % (exe, r.returncode)
    found = VERSION_RE.search((r.stdout or "") + " " + (r.stderr or ""))
    need = check.get("minVersion")
    if need:
        if not found:
            return False, "%s worked but I could not read its version, need %s or newer" % (exe, need)
        size = max(len(found.group(0).split(".")), len(need.split(".")))
        if _version_tuple(found.group(0), size) < _version_tuple(need, size):
            return False, "found version %s, need %s or newer" % (found.group(0), need)
    wants_version = bool(need) or any(a in ("--version", "version") for a in args)
    return True, ("version " + found.group(0)) if (found and wants_version) else "works"


# Only these read-only Azure CLI commands may ever run (owner decision 2026-11-25). Enforced again here
# because checks/rubrics.json could be edited by hand; the rubric schema enforces the same rules.
# Keep in step with AZURE_ALLOWED_COMMANDS in site/src/lib/rubric-schema.ts.
AZURE_ALLOWED_COMMANDS = [
    "storage account show",
    "storage account blob-service-properties show",
    "storage fs exists",
    "storage fs file list",
    "sql db show",
    "sql server ad-only-auth get",
    "sql server firewall-rule list",
    "consumption budget list",
]
AZURE_FORBIDDEN_FLAGS = {"--account-key", "--sas-token", "--connection-string",
                         "--query", "--output", "-o", "--debug", "--verbose"}
# Words that mean the command hands back a secret. Matched against whole arguments, case-insensitively.
AZURE_SECRET_WORDS = {"keys", "secret", "secrets", "credential", "credentials", "connection-string",
                      "show-connection-string", "token", "get-access-token", "generate-sas", "sas"}
# Rubric text: printable ASCII without the characters cmd.exe acts on, or the quote check.py wraps args in.
AZURE_RUBRIC_TEXT_RE = re.compile(r'^[ -~]+$')
AZURE_UNSAFE_CHARS = set('&|^%<>"')
# A filled-in name from learner.config.yml may only hold these characters.
AZURE_NAME_RE = re.compile(r"^[A-Za-z0-9._-]+$")
AZURE_RUBRIC_PROBLEM = "this check in checks/rubrics.json is not allowed (get the latest check.py and checks folder)"
AZURE_NAME_PROBLEM = "a name in learner.config.yml contains a character check.py cannot pass to az safely"
AZURE_ONLINE_SKIP = "online check: run python check.py %s --online after az login"


def _azure_args_problem(args):
    """Returns why these az arguments are not allowed, or None if they are one of the allowed read-only commands."""
    for a in args:
        base = a.split("=")[0].lower() if a.startswith("-") else a.lower()
        if base in AZURE_FORBIDDEN_FLAGS:
            return "this check uses a flag that is not allowed"
        if base.lstrip("-") in AZURE_SECRET_WORDS:
            return "this check could read a secret"
    for i, a in enumerate(args):
        if a.lower() == "--auth-mode" and i + 1 < len(args) and args[i + 1].lower() == "key":
            return "this check uses key-based access"
        if a.lower() == "--auth-mode=key":
            return "this check uses key-based access"
    words = []
    for a in args:
        if a.startswith("-"):
            break
        words.append(a)
    if " ".join(words) not in AZURE_ALLOWED_COMMANDS:
        return "this command is not on the list of read-only commands"
    return None


def _rubric_text_ok(text):
    return isinstance(text, str) and bool(AZURE_RUBRIC_TEXT_RE.match(text)) and not any(c in AZURE_UNSAFE_CHARS for c in text)


def _windows_command_line(cmd):
    """Every argument in double quotes. az.cmd runs `python ... %*` inside a ( ) block, where an unquoted )
    would end the block. Arguments never contain a double quote (checked before). Backslashes before the
    closing quote are doubled, so the C runtime does not read them as an escaped quote."""
    return " ".join('"%s"' % re.sub(r"(\\+)$", r"\1\1", a) for a in cmd)


def check_azure_cli(check, repo, names):
    """Run one read-only `az ... --query ... -o json` and compare the answer. Only reached with --online.
    `names` are the SwiftShip names (resolve_swiftship_names): online checks look at SwiftShip's resources."""
    if not isinstance(check.get("args"), list) or not all(_rubric_text_ok(a) for a in check["args"] + [check.get("query")]):
        return False, AZURE_RUBRIC_PROBLEM
    used = TOKEN_RE.findall(" ".join(check["args"] + [check["query"]]))
    if any(t in names and not AZURE_NAME_RE.match(names[t]) for t in used):
        return False, AZURE_NAME_PROBLEM
    args = [fill(a, names) for a in check["args"]]
    problem = _azure_args_problem(args)
    if problem:
        return False, "not run: only read-only Azure checks are allowed (%s)" % problem
    query = fill(check["query"], names)
    az = shutil.which("az")  # finds az.cmd on Windows
    if not az:
        return False, "Azure CLI not found (install it in M01)"
    seconds = check.get("timeoutSeconds", 60)
    cmd = [az] + args + ["--query", query, "-o", "json"]
    if os.name == "nt":
        cmd = _windows_command_line(cmd)
    try:
        r = run_limited(cmd, repo, seconds)
    except subprocess.TimeoutExpired:
        return False, "az took longer than %d seconds" % seconds
    except OSError:
        return False, "Azure CLI not found (install it in M01)"
    if r.returncode != 0:
        err = (r.stderr or "").strip()
        if "az login" in err:
            return False, "not signed in: run az login"
        lines = [ln.strip() for ln in err.splitlines() if ln.strip()]
        first = next((ln for ln in lines if ln.startswith("ERROR")), lines[0] if lines else "")
        return False, first or "az did not work (exit %d)" % r.returncode
    try:
        got = json.loads(r.stdout)
    except ValueError:
        return False, "could not read the answer from az"
    want = check["expect"]
    if got == want and isinstance(got, bool) == isinstance(want, bool):
        return True, "matches"
    return False, "expected %s, got %s" % (json.dumps(want), json.dumps(got))


# ---------------------------------------------------------------- shared helpers for file checks
def read_text(path):
    """Read a learner file as text. UTF-8, or UTF-16 with BOM; anything else is read leniently."""
    data = Path(path).read_bytes()
    if data[:2] in (bytes([0xff, 0xfe]), bytes([0xfe, 0xff])):
        text = data.decode("utf-16", errors="replace")
    else:
        text = data.decode("utf-8-sig", errors="replace")
    return text.replace("\r\n", "\n").replace("\r", "\n")


def load_learner_file(check, repo, names):
    """Returns (rel_path, text, None) or (rel_path, None, failure_reason)."""
    rel = fill(check["path"], names)
    target = repo / rel
    if not target.is_file():
        return rel, None, "cannot find " + rel
    return rel, read_text(target), None


# ---------------------------------------------------------------- mermaid
FENCE_RE = re.compile(r"^[ \t]*(?:`{3,}|~{3,})[ \t]*mermaid[^\n]*\n(.*?)^[ \t]*(?:`{3,}|~{3,})[ \t]*$", re.S | re.M | re.I)
# Cardinality ends look like ||  |o  o|  }o  o{  }|  |{  (kept loose on purpose)
REL_RE = re.compile(
    r'^\s*("[^"]+"|[\w.-]+)\s+[|}{o][|}{o]\s*(?:--|\.\.)\s*[|}{o][|}{o]\s+("[^"]+"|[\w.-]+)\s*(?::.*)?$'
)
ER_BLOCK_RE = re.compile(r'^[ \t]*("[^"]+"|[\w.-]+)(?:\[[^\]]*\])?[ \t]*\{([^}]*)\}', re.M)
SHAPED_RE = re.compile(
    r'([A-Za-z_]\w*)[ \t]*(?:\[\[|\[\(|\(\[|\(\(|\{\{|\[|\(|\{|>)[ \t]*"?([^\]\)\}"\n]*?)"?[ \t]*(?:\]\]|\)\]|\]\)|\)\)|\}\}|\]|\)|\})'
)
FLOW_WORDS = {"subgraph", "end", "direction", "style", "classdef", "class", "click", "linkstyle", "flowchart", "graph",
              "td", "tb", "bt", "lr", "rl", "default"}


def mermaid_blocks(text):
    """The inside of every fenced mermaid block in a Markdown file."""
    return [m.group(1) for m in FENCE_RE.finditer(text)]


def _clean_lines(block):
    """Lines of a mermaid block without %% comments or blank lines."""
    out = []
    for raw in block.splitlines():
        line = re.sub(r"\s*%%.*$", "", raw).strip()
        if line:
            out.append(line)
    return out


def _diagram_blocks(text, kinds):
    """Cleaned lines (after the keyword line) of blocks starting with one of the diagram keywords."""
    found = []
    for block in mermaid_blocks(text):
        lines = _clean_lines(block)
        if lines and lines[0] == "---":  # Mermaid frontmatter (title: ...) comes before the diagram keyword
            try:
                lines = lines[lines.index("---", 1) + 1:]
            except ValueError:
                lines = []
        if lines and re.match(r"(?:%s)\b" % "|".join(kinds), lines[0]):
            found.append(lines[1:])
    return found


def _norm(name):
    return name.strip().strip('"').strip().strip("?!.:,;").strip().lower()


def er_parse(lines):
    """Returns (entities {key: name}, relationship pairs, {key: [attribute lines]}) for one erDiagram block."""
    entities, pairs, attrs = {}, [], {}
    rest = []
    for line in lines:
        m = REL_RE.match(line)
        if m:
            a, b = m.group(1).strip('"'), m.group(2).strip('"')
            entities.setdefault(_norm(a), a)
            entities.setdefault(_norm(b), b)
            pairs.append((_norm(a), _norm(b)))
        else:
            rest.append(line)
    for m in ER_BLOCK_RE.finditer("\n".join(rest)):
        name = m.group(1).strip('"')
        entities.setdefault(_norm(name), name)
        body = [re.sub(r'"[^"]*"', " ", x) for x in re.split(r"[\n;]", m.group(2))]
        attrs.setdefault(_norm(name), []).extend(x for x in body if x.strip())
    return entities, pairs, attrs


def flow_names(lines):
    """Node ids, node labels and subgraph titles in one flowchart block (lowercased)."""
    names = set()

    def keep(m):
        names.update([_norm(m.group(1)), _norm(m.group(2))])
        return m.group(1)

    for line in lines:
        if re.match(r"subgraph\b", line, re.I):
            title = line[len("subgraph"):].strip()
            m = re.match(r'([A-Za-z_]\w*)\s*\[\s*"?([^\]"]*)"?\s*\]', title)
            if m:
                names.update([_norm(m.group(1)), _norm(m.group(2))])
            else:
                names.add(_norm(title.strip('"')))
            continue
        line = re.sub(r"\|[^|]*\|", " ", line)               # edge labels
        line = re.sub(r"--\s+[^->]+?\s+-->", "-->", line)    # -- text -->
        line = SHAPED_RE.sub(keep, line)
        for tok in re.findall(r"[A-Za-z_]\w*", line):
            if tok.lower() not in FLOW_WORDS:
                names.add(tok.lower())
    names.discard("")
    return names


def _word_forms(word):
    word = word.lower()
    return {word, word[:-1]} if len(word) > 3 and word.endswith("s") else {word}


def flow_index(names):
    """Everything a wanted entity may match: whole names, names without spaces, and every word (plural or not)."""
    have = set()
    for name in names:
        words = re.findall(r"[a-z0-9]+", name)
        have.add("".join(words))
        for w in words:
            have |= _word_forms(w)
    return have


def flow_has(have, wanted):
    """True when all words of `wanted` are in the index (Customers = Customer, "Swift Ship" = SwiftShip)."""
    words = re.findall(r"[a-z0-9]+", wanted.lower())
    if "".join(words) in have:
        return True
    return bool(words) and all(have & _word_forms(w) for w in words)


def _er_blocks_or_reason(text, rel):
    if not mermaid_blocks(text):
        return None, "No ```mermaid block found in " + rel
    blocks = _diagram_blocks(text, ["erDiagram"])
    if not blocks:
        return None, "No erDiagram found in " + rel + " (the mermaid block must start with erDiagram)"
    return blocks, None


def _er_all(blocks):
    entities, pairs, attrs = {}, [], {}
    for lines in blocks:
        e, p, a = er_parse(lines)
        for k, v in e.items():
            entities.setdefault(k, v)
        pairs.extend(p)
        for k, v in a.items():
            attrs.setdefault(k, []).extend(v)
    return entities, pairs, attrs


def check_mermaid_entities(check, repo, names):
    rel, text, bad = load_learner_file(check, repo, names)
    if bad:
        return False, bad
    wanted = check["entities"]
    if check.get("diagram") == "flowchart":
        if not mermaid_blocks(text):
            return False, "No ```mermaid block found in " + rel
        blocks = _diagram_blocks(text, ["flowchart", "graph"])
        if not blocks:
            return False, "No flowchart found in " + rel + " (the mermaid block must start with flowchart)"
        names_seen = set()
        for lines in blocks:
            names_seen |= flow_names(lines)
        have = flow_index(names_seen)
        where = "your diagram"
    else:
        blocks, reason = _er_blocks_or_reason(text, rel)
        if reason:
            return False, reason
        have = set(_er_all(blocks)[0])
        where = "your ER diagram"
    if check.get("diagram") == "flowchart":
        missing = [e for e in wanted if not flow_has(have, e)]
    else:
        missing = [e for e in wanted if _norm(e) not in have]
    if missing:
        return False, "; ".join("%s is not in %s" % (e, where) for e in missing)
    return True, "found all %d in %s" % (len(wanted), rel)


def check_mermaid_relationships(check, repo, names):
    rel, text, bad = load_learner_file(check, repo, names)
    if bad:
        return False, bad
    blocks, reason = _er_blocks_or_reason(text, rel)
    if reason:
        return False, reason
    pairs = _er_all(blocks)[1]
    linked = {frozenset(p) for p in pairs}
    missing = [(a, b) for a, b in check["pairs"] if frozenset((_norm(a), _norm(b))) not in linked]
    if missing:
        return False, "; ".join("no relationship line between %s and %s" % (a, b) for a, b in missing)
    return True, "found all %d relationships in %s" % (len(check["pairs"]), rel)


def check_mermaid_keys(check, repo, names):
    rel, text, bad = load_learner_file(check, repo, names)
    if bad:
        return False, bad
    blocks, reason = _er_blocks_or_reason(text, rel)
    if reason:
        return False, reason
    entities, _, attrs = _er_all(blocks)
    problems = []
    for e in check["entities"]:
        k = _norm(e)
        if k not in entities:
            problems.append("%s is not in your ER diagram" % e)
            continue
        has_pk = any("PK" in re.split(r"[\s,]+", line.strip().upper())[2:] for line in attrs.get(k, []))
        if not has_pk:
            problems.append("%s has no PK attribute" % e)
    if problems:
        return False, "; ".join(problems)
    return True, "every listed entity has a PK in " + rel


# ---------------------------------------------------------------- sql
SQL_KINDS = {
    "table": r"CREATE\s+(?:OR\s+ALTER\s+)?(?:EXTERNAL\s+|(?:GLOBAL\s+)?TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?",
    "view": r"CREATE\s+(?:OR\s+(?:ALTER|REPLACE)\s+)?(?:MATERIALIZED\s+)?VIEW\s+(?:IF\s+NOT\s+EXISTS\s+)?",
    "procedure": r"CREATE\s+(?:OR\s+(?:ALTER|REPLACE)\s+)?(?:PROCEDURE|PROC)\s+",
    "function": r"CREATE\s+(?:OR\s+(?:ALTER|REPLACE)\s+)?FUNCTION\s+",
    "trigger": r"CREATE\s+(?:OR\s+(?:ALTER|REPLACE)\s+)?TRIGGER\s+",
    "sequence": r"CREATE\s+SEQUENCE\s+",
    "index": r"CREATE\s+(?:UNIQUE\s+)?(?:(?:CLUSTERED|NONCLUSTERED)\s+)?(?:COLUMNSTORE\s+)?INDEX\s+",
    # A schema is usually created inside EXEC('...'), so it is searched with strings kept.
    "schema": r"CREATE\s+SCHEMA\s+",
    "external_model": r"CREATE\s+EXTERNAL\s+MODEL\s+",
    "vector_index": r"CREATE\s+VECTOR\s+INDEX\s+",
    "fulltext_index": r"CREATE\s+FULLTEXT\s+INDEX\s+ON\s+",  # the name is the table
    # M13 security objects
    "security_policy": r"CREATE\s+SECURITY\s+POLICY\s+",
    "role": r"CREATE\s+ROLE\s+",
    "certificate": r"CREATE\s+CERTIFICATE\s+",
    "symmetric_key": r"CREATE\s+SYMMETRIC\s+KEY\s+",
    "column_master_key": r"CREATE\s+COLUMN\s+MASTER\s+KEY\s+",
    "column_encryption_key": r"CREATE\s+COLUMN\s+ENCRYPTION\s+KEY\s+",
}
# kind "mask" is not a CREATE: the named column ("table.column", "schema.table.column" or just "column") gets MASKED WITH.
SQL_QUALIFIER = r"(?:(?:\[[^\]]+\]|\"[^\"]+\"|`[^`]+`|\w+)\s*\.\s*)*"


SQL_TOKEN_RE = re.compile(r"'(?:[^']|'')*'?|--[^\n]*|/\*.*?(?:\*/|\Z)", re.S)


def strip_sql_comments(sql):
    """Blank out string literals and comments (an unclosed /* runs to the end of the file)."""
    return SQL_TOKEN_RE.sub(" ", sql)


def _keep_strings(match):
    return match.group(0) if match.group(0).startswith("'") else " "


SKIPPED_FOLDERS = {"bin", "obj", ".git", "node_modules"}


def _is_junction(path):
    """True for a Windows junction (Python 3.12+ has Path.is_junction; older versions need the attribute)."""
    try:
        if hasattr(path, "is_junction"):
            return path.is_junction()
        return bool(os.stat(str(path), follow_symlinks=False).st_file_attributes & 0x400)
    except (OSError, AttributeError):
        return False


def sql_files_under(folder):
    """Every .sql file under a folder (sub-folders too), leaving out build output such as bin and obj."""
    found = []
    for item in sorted(folder.iterdir(), key=lambda p: p.name.lower()):
        if item.is_symlink() or _is_junction(item):
            continue  # never follow links out of the folder
        if item.is_dir():
            if item.name.lower() not in SKIPPED_FOLDERS:
                found.extend(sql_files_under(item))
        elif item.suffix.lower() == ".sql":
            found.append(item)
    return found


def _mask_found(code, name):
    """True when the column gets MASKED WITH: in its column definition (CREATE/ALTER TABLE) or by
    ALTER TABLE ... ALTER COLUMN <column> ADD MASKED WITH. `code` has comments and strings blanked."""
    parts = [p.strip("[]\"` ") for p in name.split(".")]
    column, table = parts[-1], (parts[-2] if len(parts) > 1 else None)
    col = r"[\[\"`]?" + re.escape(column) + r"[\]\"`]?(?!\w)"
    table_re = r"[^\s(;]+"
    if table:
        table_re = r"(?:(?:\[[^\]]+\]|\"[^\"]+\"|`[^`]+`|\w+)\s*\.\s*)*[\[\"`]?" + re.escape(table) + r"[\]\"`]?(?!\w)"
    for start in re.finditer(r"\b(?:CREATE|ALTER)\s+TABLE\s+" + table_re, code, re.I):
        end = re.search(r";|^\s*GO\s*$", code[start.end():], re.I | re.M)
        segment = code[start.start(): start.end() + (end.start() if end else len(code))]
        if re.search(r"\bALTER\s+COLUMN\s+" + col + r"\s+ADD\s+MASKED\s+WITH\b", segment, re.I):
            return True
        if re.search(r"(?<![\w.\[\"`])" + col + r"\s+(?:[^,;()]|\([^()]*\))*?\bMASKED\s+WITH\b", segment, re.I):
            return True
    return False


def check_sql_defines(check, repo, names):
    """`path` is one .sql file, or a folder: then every .sql file under it is searched (each with comments stripped)."""
    rel = fill(check["path"], names)
    target = repo / rel
    if target.is_dir():
        files = sql_files_under(target)
        if not files:
            return False, "no .sql files found in " + rel
        texts = [read_text(f) for f in files]
    else:
        rel, text, bad = load_learner_file(check, repo, names)
        if bad:
            return False, bad
        texts = [text]
    code = "\n".join(strip_sql_comments(t) for t in texts)
    with_strings = "\n".join(SQL_TOKEN_RE.sub(_keep_strings, t) for t in texts)
    missing = []
    for obj in check["objects"]:
        kind, name = obj["kind"], obj["name"]
        if kind == "mask":
            if not _mask_found(code, name):
                missing.append("no MASKED WITH on %s in %s" % (name, rel))
            continue
        pattern = SQL_KINDS[kind] + SQL_QUALIFIER + r"[\[\"`]?" + re.escape(name) + r"[\]\"`]?(?!\w)"
        if not re.search(pattern, with_strings if kind == "schema" else code, re.I):
            missing.append("no CREATE for %s %s in %s" % (kind, name, rel))
    if missing:
        return False, "; ".join(missing)
    return True, "found all %d objects in %s" % (len(check["objects"]), rel)


# ---------------------------------------------------------------- semantic model (TMDL)
TMDL_NAME = r"('(?:[^']|'')*'|[^\s=:'.]+)"
TMDL_TABLE_RE = re.compile(r"^table\s+" + TMDL_NAME + r"\s*$")
TMDL_MEASURE_RE = re.compile(r"^\s+measure\s+" + TMDL_NAME + r"\s*(?:=.*)?$")
TMDL_PARTITION_RE = re.compile(r"^\s+partition\s+" + TMDL_NAME)
TMDL_MODE_RE = re.compile(r"^\s+mode\s*:\s*(\w+)\s*$")
TMDL_COLUMN_REF_RE = re.compile(r"^\s+(fromColumn|toColumn)\s*:\s*" + TMDL_NAME + r"\s*\.\s*" + TMDL_NAME + r"\s*$")
TMDL_BOTH_RE = re.compile(r"^\s+crossFilteringBehavior\s*:\s*bothDirections\s*$", re.I)
TMDL_ROLE_RE = re.compile(r"^role\s+" + TMDL_NAME + r"\s*$")
TMDL_TABLE_PERMISSION_RE = re.compile(r"^\s+tablePermission\s+" + TMDL_NAME + r"\s*(=.*)?$")
TMDL_FILTER_PROPERTY_RE = re.compile(r"^\s+filterExpression\s*[:=]")
TMDL_COLUMN_PERMISSION_RE = re.compile(r"^\s+columnPermission\s+" + TMDL_NAME + r"\s*(?:=\s*(\w+))?\s*$")
TMDL_METADATA_NONE_RE = re.compile(r"^\s+metadataPermission\s*[:=]\s*none\s*$", re.I)
TMDL_FORMAT_HINT = "save the project in TMDL format (see M10-L02 Troubleshoot)"


def _tmdl_name(raw):
    """'Manager''s notes' -> Manager's notes; a bare name is returned as it is."""
    if len(raw) >= 2 and raw[0] == raw[-1] == "'":
        return raw[1:-1].replace("''", "'")
    return raw


def _tmdl_key(name):
    """Names compare without case, with _ and space equal, and without quotes."""
    return " ".join(_tmdl_name(name.strip()).replace("_", " ").lower().split())


def _indent(line):
    return len(line) - len(line.lstrip())


def tmdl_parse(texts):
    """A line-based reading of TMDL documents: tables (storage modes, refresh policy), measures, relationships
    and which tables and measures have a /// description."""
    model = {"tables": {}, "measures": set(), "relationships": [], "described": set(), "roles": {}}
    for text in texts:
        table = rel = partition = role = permission = None  # partition is (table key, indent of the partition line)
        column_ols = None  # the "table[column]" of the columnPermission being read
        described = fenced = False
        for line in text.split("\n"):
            bare = line.strip()
            if fenced:  # inside a ``` expression block: not TMDL
                fenced = not bare.startswith("```")
                continue
            if bare.startswith("///"):
                described = True
                continue
            if bare.endswith("```") and "=" in bare:
                fenced = True
            if not bare:
                described = False
                continue
            if partition and _indent(line) <= partition[1]:
                partition = None
            if _indent(line) == 0:
                table = rel = role = permission = column_ols = None
                m = TMDL_TABLE_RE.match(line)
                if m:
                    table = _tmdl_key(m.group(1))
                    model["tables"].setdefault(table, {"modes": [], "partitions": 0, "policy": False})
                    if described:
                        model["described"].add(table)
                elif bare.startswith("relationship "):
                    rel = {"from": None, "to": None, "both": False}
                    model["relationships"].append(rel)
                else:
                    m = TMDL_ROLE_RE.match(line)
                    if m:
                        role = _tmdl_key(m.group(1))
                        model["roles"].setdefault(role, {"filters": set(), "ols": set()})
            elif role is not None:
                m = TMDL_TABLE_PERMISSION_RE.match(line)
                if m:
                    permission, column_ols = _tmdl_key(m.group(1)), None
                    if m.group(2) is not None:  # "tablePermission T = expression" (or "=" and the expression below)
                        model["roles"][role]["filters"].add(permission)
                elif TMDL_FILTER_PROPERTY_RE.match(line) and permission:
                    model["roles"][role]["filters"].add(permission)
                else:
                    m = TMDL_COLUMN_PERMISSION_RE.match(line)
                    if m and permission:
                        column_ols = "%s[%s]" % (permission, _tmdl_key(m.group(1)))
                        if m.group(2):
                            if m.group(2).lower() == "none":
                                model["roles"][role]["ols"].add(column_ols)
                            column_ols = None
                    elif permission and TMDL_METADATA_NONE_RE.match(line):
                        # "metadataPermission: none" under a columnPermission (that column) or a tablePermission (the table)
                        model["roles"][role]["ols"].add(column_ols or permission)
            elif rel is not None:
                m = TMDL_COLUMN_REF_RE.match(line)
                if m:
                    rel["from" if m.group(1) == "fromColumn" else "to"] = _tmdl_key(m.group(2))
                elif TMDL_BOTH_RE.match(line):
                    rel["both"] = True
            elif table is not None:
                if partition:
                    m = TMDL_MODE_RE.match(line)
                    if m:
                        model["tables"][partition[0]]["modes"].append(m.group(1))
                elif TMDL_PARTITION_RE.match(line):
                    partition = (table, _indent(line))
                    model["tables"][table]["partitions"] += 1
                elif bare == "refreshPolicy":
                    model["tables"][table]["policy"] = True
                else:
                    m = TMDL_MEASURE_RE.match(line)
                    if m:
                        key = _tmdl_key(m.group(1))
                        model["measures"].add(key)
                        if described:
                            model["described"].add(key)
            described = False
    return model


def _tmdl_problems(check, model):
    tables, rels = model["tables"], model["relationships"]
    problems = []

    def linked(pair):
        many, one = _tmdl_key(pair[0]), _tmdl_key(pair[1])
        return [r for r in rels if r["from"] == many and r["to"] == one]

    def need_table(name):
        if _tmdl_key(name) in tables:
            return tables[_tmdl_key(name)]
        problems.append("no table %s" % name)
        return None

    for name in check.get("tables") or []:
        need_table(name)
    for name in check.get("measures") or []:
        if _tmdl_key(name) not in model["measures"]:
            problems.append("no measure %s" % name)
    for pair in check.get("relationships") or []:
        if not linked(pair):
            problems.append("no relationship %s -> %s" % tuple(pair))
    for pair in check.get("both_directions") or []:
        found = linked(pair)
        if not found:
            problems.append("no relationship %s -> %s" % tuple(pair))
        elif not any(r["both"] for r in found):
            problems.append("%s -> %s does not filter both ways" % tuple(pair))
    for name, want in (check.get("modes") or {}).items():
        table = need_table(name)
        if table is None:
            continue
        if table["partitions"] == 0:
            problems.append("%s has no partition" % name)
            continue
        have = sorted(set(table["modes"])) or ["import"]  # a partition with no mode line is an import partition
        if [m.lower() for m in have] != [want.lower()]:
            problems.append("%s is %s, not %s" % (name, " and ".join(have), want))
    for name in check.get("refresh_policy") or []:
        table = need_table(name)
        if table is not None and not table["policy"]:
            problems.append("%s has no refresh policy" % name)
    roles = model["roles"]
    for name in check.get("roles") or []:
        if _tmdl_key(name) not in roles:
            problems.append("no role %s" % name)
    for name, wanted in (check.get("role_filters") or {}).items():
        role = roles.get(_tmdl_key(name))
        if role is None:
            problems.append("no role %s" % name)
            continue
        for table in wanted:
            if _tmdl_key(table) not in role["filters"]:
                problems.append("role %s has no filter on %s" % (name, table))
    for name, wanted in (check.get("ols") or {}).items():
        role = roles.get(_tmdl_key(name))
        if role is None:
            problems.append("no role %s" % name)
            continue
        for target in wanted:
            m = re.match(r"^(.*?)\s*\[(.*)\]\s*$", target)
            key = "%s[%s]" % (_tmdl_key(m.group(1)), _tmdl_key(m.group(2))) if m else _tmdl_key(target)
            if key not in role["ols"]:
                problems.append("role %s does not hide %s" % (name, target))
    for name in check.get("described") or []:
        key = _tmdl_key(name)
        if key not in tables and key not in model["measures"]:
            problems.append("no table or measure %s" % name)
        elif key not in model["described"]:
            problems.append("%s has no /// description" % name)
    return list(dict.fromkeys(problems))  # each problem once, in order


def check_tmdl_defines(check, repo, names):
    """`path` is a *.SemanticModel folder or its definition folder. Every *.tmdl under definition is read."""
    rel = fill(check["path"], names)
    target = repo / rel
    definition = target if target.name.lower() == "definition" else target / "definition"
    if not definition.is_dir():
        if (definition.parent / "model.bim").is_file():
            return False, TMDL_FORMAT_HINT
        return False, "no semantic model folder at " + rel
    files = sorted((p for p in definition.rglob("*.tmdl") if p.is_file()), key=lambda p: str(p).lower())
    problems = _tmdl_problems(check, tmdl_parse([read_text(p) for p in files]))
    if problems:
        return False, "; ".join(problems)
    return True, "the model in %s has everything listed" % rel


# ---------------------------------------------------------------- kql
KQL_NAME = r"[\[\'\"]*(\w+)"
KQL_WITH = r"(?:with\s*\((?:[^()\"\']|\"[^\"]*\"|\'[^\']*\')*\)\s*)?"
KQL_COMMENT_RE = re.compile(r"""("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|//[^\n]*""")
# rubric key -> (word used in the message, pattern for the command that creates it)
KQL_KINDS = {
    "tables": ("no table", r"\.create(?:-merge)?\s+table\s+" + KQL_NAME),
    "functions": ("no function", r"\.create-or-alter\s+function\s+" + KQL_WITH + KQL_NAME),
    "materialized_views": ("no materialized view",
                           r"\.create-or-alter\s+materialized-view\s+" + KQL_WITH + KQL_NAME),
    "update_policies": ("no update policy on",
                        r"\.alter\s+table\s+" + KQL_NAME + r"[\]\'\"]*\s+policy\s+update\b"),
}


def check_kql_defines(check, repo, names):
    """`path` is a folder. Every *.kql under it is read; names compare without case."""
    rel = fill(check["path"], names)
    folder = repo / rel
    if not folder.is_dir():
        return False, "no folder at " + rel
    text = "\n".join(read_text(p) for p in sorted(folder.rglob("*.kql")) if p.is_file())
    code = KQL_COMMENT_RE.sub(lambda m: m.group(1) or "", text)
    problems = []
    for key, (missing, pattern) in KQL_KINDS.items():
        found = {n.lower() for n in re.findall(r"^[ \t]*" + pattern, code, re.M | re.I)}
        problems.extend("%s %s" % (missing, w) for w in check.get(key) or [] if w.lower() not in found)
    if problems:
        return False, "; ".join(problems)
    return True, "the .kql files in %s have everything listed" % rel


# ---------------------------------------------------------------- json
_MISSING = object()


def json_pointer(doc, pointer):
    """The value at a JSON Pointer ("/runtime/rest/path"; ~1 means / and ~0 means ~), or _MISSING."""
    if pointer == "":
        return doc
    if not pointer.startswith("/"):
        return _MISSING
    for part in pointer[1:].split("/"):
        part = part.replace("~1", "/").replace("~0", "~")
        if isinstance(doc, dict) and part in doc:
            doc = doc[part]
        elif isinstance(doc, list) and re.match(r"(?:0|[1-9]\d*)$", part) and int(part) < len(doc):
            doc = doc[int(part)]
        else:
            return _MISSING
    return doc


def check_json_has(check, repo, names):
    """`keys` is a list of {pointer, equals?}; with equals the value must match exactly."""
    rel, text, bad = load_learner_file(check, repo, names)
    if bad:
        return False, bad
    try:
        doc = json.loads(text)
    except ValueError:
        return False, "%s is not valid JSON (needed: %s)" % (rel, ", ".join(k["pointer"] for k in check["keys"]))
    problems = []
    for key in check["keys"]:
        value = json_pointer(doc, key["pointer"])
        if value is _MISSING:
            problems.append("nothing at %s" % key["pointer"])
        elif "equals" in key:
            want = key["equals"]
            if isinstance(want, str):
                want = fill(want, names)
            # compare as JSON text, so true and 1 are different
            if json.dumps(value, sort_keys=True) != json.dumps(want, sort_keys=True):
                problems.append("%s is not %s" % (key["pointer"], json.dumps(want)))
    if problems:
        return False, "%s: %s" % (rel, "; ".join(problems))
    return True, rel + " has everything listed"


# ---------------------------------------------------------------- plain text
def check_text_has(check, repo, names):
    """`patterns` are regular expressions; each must match somewhere in the file. Case is ignored and ^ and $
    match at every line. A {{TOKEN}} in a pattern stands for the learner's name, taken as plain text."""
    rel, text, bad = load_learner_file(check, repo, names)
    if bad:
        return False, bad
    escaped = {k: re.escape(v) for k, v in names.items()}
    missing = [fill(p, names) for p in check["patterns"] if not re.search(fill(p, escaped), text, re.I | re.M)]
    if missing:
        return False, "%s: nothing matches: %s" % (rel, "; ".join(missing))
    return True, rel + " has everything listed"


# ---------------------------------------------------------------- git
NOT_A_REPO = "This folder is not a Git repo yet - see M02 Stage 1"


class NotARepo(Exception):
    """Git cannot work here. The message (if any) replaces the default "not a Git repo yet" line."""


def trust_message(stderr, repo):
    """The fix for Git's "dubious ownership" refusal, or None for any other git error."""
    if "dubious ownership" in (stderr or ""):
        return "Git does not trust this folder yet. Run: git config --global --add safe.directory %s" % str(repo).replace("\\", "/")
    return None


def git_run(repo, *args):
    """Run git (no shell, no prompts, no pager). Returns (exit code, stdout). Raises NotARepo if git cannot run."""
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0", GIT_PAGER="cat", LC_ALL="C")
    try:
        r = subprocess.run(["git", "--no-pager"] + list(args), cwd=str(repo), env=env, capture_output=True,
                           text=True, encoding="utf-8", errors="replace", timeout=20)
    except (FileNotFoundError, NotADirectoryError, subprocess.TimeoutExpired):
        raise NotARepo()
    if r.returncode != 0:
        msg = trust_message(r.stderr, repo)
        if msg:
            raise NotARepo(msg)
    return r.returncode, r.stdout


def git(repo, *args):
    """Like git_run but any git failure raises NotARepo. Returns stdout."""
    code, out = git_run(repo, *args)
    if code != 0:
        raise NotARepo()
    return out


def _require_repo(repo):
    if git(repo, "rev-parse", "--is-inside-work-tree").strip() != "true":
        raise NotARepo()
    # A parent folder's repo does not count: the learner's repo must be this folder.
    top = Path(git(repo, "rev-parse", "--show-toplevel").strip())
    try:
        if top.resolve() != Path(repo).resolve():
            raise NotARepo()
    except OSError:
        raise NotARepo()


def _git_check(fn):
    def wrapper(check, repo, names):
        try:
            _require_repo(repo)
            return fn(check, repo, names)
        except NotARepo as exc:
            return False, str(exc) or NOT_A_REPO
    return wrapper


FF_HINT = " If you merged without a merge commit (a fast-forward), redo the merge with git merge --no-ff"


def _commit_count(repo):
    try:
        return int(git(repo, "rev-list", "--count", "HEAD").strip())
    except (NotARepo, ValueError):
        return 0  # a repo with no commits yet


def _merge_shas(repo):
    try:
        return git(repo, "rev-list", "--merges", "HEAD").split()
    except NotARepo:
        return []


@_git_check
def check_git_min_commits(check, repo, names):
    n = _commit_count(repo)
    if n >= check["count"]:
        return True, "%d commits" % n
    return False, "only %d commit(s) so far, need at least %d" % (n, check["count"])


@_git_check
def check_git_min_merges(check, repo, names):
    n = len(_merge_shas(repo))
    if n >= check["count"]:
        return True, "%d merge commit(s)" % n
    return False, "found %d merge commit(s), need at least %d.%s" % (n, check["count"], FF_HINT if n == 0 else "")


@_git_check
def check_git_branch_merged(check, repo, names):
    pattern = fill(check["pattern"], names)
    if not _merge_shas(repo):
        return False, "no merge commit found, so no branch matching %s was merged.%s" % (pattern, FF_HINT)
    words = set()
    for sha in _merge_shas(repo):
        subject = git(repo, "log", "-1", "--format=%s", sha)
        words.update(re.findall(r"[\w./-]+", subject))
    try:
        words.update(b.strip().lstrip("*+ ").strip() for b in git(repo, "branch", "--merged", "HEAD", "--format=%(refname:short)").splitlines())
    except NotARepo:
        pass
    hits = set()
    for w in words:
        parts = w.split("/")
        for i in range(len(parts)):  # every "/"-suffix: user/feature/x also tries feature/x and x
            cand = "/".join(parts[i:])
            if cand and fnmatch.fnmatchcase(cand, pattern):
                hits.add("/".join(parts[i:]))
    hits = sorted(hits)
    if hits:
        return True, "merged " + hits[0]
    return False, ("Your merge commit's first line does not name the branch. Keep Git's default first line "
                   "(Merge branch '%s') and write your why on the next lines." % pattern.replace("*", "..."))


def _redo_conflicts(repo, p1, p2):
    """True/False: would merging p1 and p2 again conflict? None if this Git cannot tell (older than 2.38)."""
    code, _ = git_run(repo, "merge-tree", "--write-tree", "--no-messages", p1, p2)
    if code == 1:
        return True
    if code == 0:
        return False
    return None


def _changed_on_both_sides(repo, p1, p2):
    try:
        base = git(repo, "merge-base", p1, p2).split()[0]
        a = set(git(repo, "diff", "--name-only", base, p1).splitlines())
        b = set(git(repo, "diff", "--name-only", base, p2).splitlines())
    except (NotARepo, IndexError):
        return False
    return bool(a & b)


@_git_check
def check_git_conflict_resolved(check, repo, names):
    for sha in _merge_shas(repo):
        parents = git(repo, "rev-list", "--parents", "-n", "1", sha).split()[1:]
        if len(parents) < 2:
            continue
        # Resolving by taking one side (--ours / --theirs / "Accept Current") leaves no combined diff,
        # so also ask whether re-doing the merge would conflict.
        redo = _redo_conflicts(repo, parents[0], parents[1])
        if redo is None:
            redo = _changed_on_both_sides(repo, parents[0], parents[1])
        if redo or "@@@" in git(repo, "diff-tree", "--cc", sha):
            return True, "merge %s had a conflict that was resolved" % sha[:7]
    return False, "no merge commit shows a resolved conflict"


@_git_check
def check_git_ignored(check, repo, names):
    """The path is ignored and not tracked. The file does not have to exist."""
    rel = fill(check["path"], names)
    if git(repo, "ls-files", "--", rel).strip():
        return False, "%s is tracked by Git: remove it from Git with git rm --cached, then commit" % rel
    code, _ = git_run(repo, "check-ignore", "-q", "--", rel)
    if code == 0:
        return True, rel + " is ignored by Git"
    return False, rel + " is not ignored by Git"


CHECKS = {
    "file_exists": check_file_exists,
    "mermaid_entities": check_mermaid_entities,
    "mermaid_relationships": check_mermaid_relationships,
    "mermaid_keys": check_mermaid_keys,
    "sql_defines": check_sql_defines,
    "tmdl_defines": check_tmdl_defines,
    "kql_defines": check_kql_defines,
    "json_has": check_json_has,
    "text_has": check_text_has,
    "git_ignored": check_git_ignored,
    "git_min_commits": check_git_min_commits,
    "git_branch_merged": check_git_branch_merged,
    "git_min_merges": check_git_min_merges,
    "git_conflict_resolved": check_git_conflict_resolved,
    "command_works": check_command_works,
    "azure_cli": check_azure_cli,
}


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
    ap.add_argument("--online", action="store_true",
                    help="also run read-only Azure CLI checks (sign in first with az login)")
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
    # SwiftShip names: for the args and query of online checks, and for {{TOKENS}} in text_has patterns,
    # which look inside the learner's own SwiftShip files (a custom name is SS_<TOKEN> in learner.config.yml).
    ss_names = resolve_swiftship_names(config, names_json)
    chosen = select(rubrics, args.lesson)

    passed = failed = skipped = online_skipped = 0
    missing_files = set()
    for rub in chosen:
        print("")
        print(ascii_only("%s - %s" % (rub["lessonId"], rub["title"])))
        for check in rub["checks"]:
            rel = fill(check["path"], names) if check.get("path") and check.get("type") != "git_ignored" else None
            if rel and rel in missing_files:  # the file is already reported missing: say so once, no repeated hints
                print(ascii_only("  [FAIL] %s - needs %s first" % (fill(check["label"], names), rel)))
                failed += 1
                continue
            if check.get("type") == "azure_cli" and not args.online:
                print(ascii_only("  [SKIPPED] %s - %s" % (fill(check["label"], names), AZURE_ONLINE_SKIP % args.lesson.upper())))
                online_skipped += 1
                continue
            status, reason = run_check(check, repo, ss_names if check.get("type") in ("azure_cli", "text_has") else names)
            if rel and status == "FAIL" and not (repo / rel).exists():
                missing_files.add(rel)
            print(ascii_only("  [%s] %s - %s" % (status, fill(check["label"], names), reason)))
            if status == "PASS":
                passed += 1
            elif status == "FAIL":
                failed += 1
                print(ascii_only("         Next step: %s" % fill(check["hint"], names)))
                if check.get("section"):
                    print(ascii_only("         Re-read: %s" % fill(check["section"], names)))
            else:
                skipped += 1
    print("")
    line = "%d passed, %d failed" % (passed, failed)
    if skipped:
        line += ", %d skipped" % skipped
    print(line)
    if online_skipped:
        print("%d online checks skipped: run python check.py %s --online after az login." % (online_skipped, args.lesson.upper()))
    if skipped and not passed and not failed:
        print("Nothing was checked: get the latest check.py and checks/ folder from the course repo.")
        return 1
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

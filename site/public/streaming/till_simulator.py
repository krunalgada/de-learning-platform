"""FreshMart till simulator: sends made-up till lines to a Fabric eventstream.

You run this script; you do not need to change it. It needs only Python.

    python till_simulator.py --dry-run --max-events 5     # print 5 events, send nothing
    python till_simulator.py --seed 4 --max-events 300    # send 300 events
    python till_simulator.py --to-files out               # write files instead of sending

To send, a .env file next to this script holds:

    EVENTSTREAM_NAMESPACE=<something>.servicebus.windows.net
    EVENTSTREAM_HUB=<event hub name>

Sign-in uses your work account (run "az login" first). With --auth key the .env
file also needs EVENTSTREAM_CONNECTION_STRING; never commit that file.

It stops by itself after --max-events. Stop it early with Ctrl+C.
Exit codes: 0 done, 2 bad arguments or .env, 3 sign-in refused, 4 network error.
"""

import argparse
import base64
import hashlib
import hmac
import json
import random
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

MAX_EVENTS_DEFAULT, MAX_EVENTS_CAP = 5000, 20000
PER_SECOND_DEFAULT, PER_SECOND_CAP = 5, 20
LATE_SHARE = 0.02  # about 2 events in 100 arrive 1 to 4 minutes late

# ---------- the same stores, products and prices as the FreshMart seed data ----------

STORE_IDS = list(range(1, 41))
# product_id: (unit_price, number of order lines in the seed data)
PRODUCTS = {
    1: ('2.60', 37), 2: ('5.57', 46), 3: ('2.77', 41), 4: ('3.61', 46), 5: ('1.10', 49),
    6: ('4.22', 40), 7: ('3.82', 37), 8: ('5.00', 44), 9: ('3.12', 51), 10: ('3.58', 45),
    11: ('2.52', 39), 12: ('1.96', 43), 13: ('3.52', 48), 14: ('2.65', 40), 15: ('4.49', 52),
    16: ('1.69', 50), 17: ('0.91', 43), 18: ('7.03', 44), 19: ('3.39', 40), 20: ('3.44', 48),
    21: ('0.75', 54), 22: ('2.22', 49), 23: ('2.44', 34), 24: ('1.00', 51), 25: ('0.62', 51),
    26: ('5.02', 43), 27: ('1.95', 46), 28: ('3.05', 47), 29: ('2.12', 42), 30: ('1.40', 37),
    31: ('2.30', 47), 32: ('2.92', 43), 33: ('2.41', 51), 34: ('3.71', 38), 35: ('0.72', 47),
    36: ('2.07', 56), 37: ('3.12', 35), 38: ('3.85', 46), 39: ('2.34', 38), 40: ('1.15', 36),
    41: ('3.16', 34), 42: ('6.73', 49), 43: ('4.08', 49), 44: ('8.05', 42), 45: ('2.97', 48),
    46: ('5.07', 51), 47: ('2.43', 43), 48: ('1.49', 35), 49: ('4.86', 43), 50: ('3.64', 45),
    51: ('1.60', 37), 52: ('4.72', 47), 53: ('1.38', 51), 54: ('6.60', 35), 55: ('4.22', 33),
    56: ('4.47', 41), 57: ('1.68', 28), 58: ('7.20', 48), 59: ('2.71', 42), 60: ('6.23', 41),
    61: ('1.75', 30), 62: ('3.45', 56), 63: ('1.64', 38), 64: ('3.05', 47), 65: ('2.92', 38),
    66: ('5.35', 53), 67: ('1.23', 40), 68: ('1.25', 48), 69: ('2.08', 34), 70: ('3.90', 51),
    71: ('3.90', 45), 72: ('2.65', 43), 73: ('1.45', 29), 74: ('3.57', 51), 75: ('2.88', 37),
    76: ('2.50', 45), 77: ('0.82', 52), 78: ('3.38', 35), 79: ('1.72', 35), 80: ('5.07', 44),
    81: ('1.07', 52), 82: ('7.98', 53), 83: ('0.72', 49), 84: ('4.90', 42), 85: ('0.77', 48),
    86: ('6.63', 36), 87: ('1.79', 49), 88: ('4.10', 47), 89: ('2.23', 46), 90: ('7.55', 47),
    91: ('2.85', 37), 92: ('1.98', 43), 93: ('4.65', 52), 94: ('2.77', 36), 95: ('2.60', 37),
    96: ('4.40', 45), 97: ('5.41', 54), 98: ('8.07', 46), 99: ('1.54', 46), 100: ('3.60', 43),
    101: ('3.84', 40), 102: ('6.58', 55), 103: ('2.57', 39), 104: ('10.58', 49), 105: ('2.51', 40),
    106: ('7.44', 41), 107: ('5.90', 40), 108: ('9.94', 46), 109: ('3.22', 38), 110: ('1.93', 56),
    111: ('3.07', 58), 112: ('6.01', 41), 113: ('8.06', 47), 114: ('5.24', 40), 115: ('6.55', 40),
    116: ('9.81', 51), 117: ('1.49', 39), 118: ('2.25', 54), 119: ('4.24', 45), 120: ('11.36', 35),
}
# --scenario spike: this store sells this product (its most frequent one) unusually fast
SPIKE_STORE_ID = 7
SPIKE_PRODUCT_ID = 62
# --scenario bad: every 50th event (from the 25th) has its quantity as text, and every
# 100th (from the 50th) is a plain text line instead of JSON. Nothing random: same count, same places.
BAD_WRONG_TYPE_EVERY, BAD_WRONG_TYPE_FIRST = 50, 24
BAD_NOT_JSON_EVERY, BAD_NOT_JSON_FIRST = 100, 49
BAD_QUANTITY_WORDS = ["two", "three", "one"]


# ---------- making the events ----------

def stamp(moment):
    return moment.strftime("%Y-%m-%dT%H:%M:%S.") + f"{moment.microsecond // 1000:03d}Z"


def make_events(count, per_second, seed, run_id, scenario):
    """The till lines, without times. Each is (event, seconds late). Same seed, same events."""
    rng = random.Random(seed)
    ids = list(PRODUCTS)
    weights = [PRODUCTS[i][1] for i in ids]
    late = set(rng.sample(range(count), round(count * LATE_SHARE)))
    spike_starts = count - 120 * per_second  # the last 2 minutes
    events, basket, lines_left, store = [], 0, 0, 0
    for i in range(count):
        # in the spike scenario the pair sells once every 30 s, then once every 6 s
        every = (6 if i >= spike_starts else 30) * per_second
        if scenario == "spike" and i % every == 0:
            basket += 1
            lines_left = 0
            store, product = SPIKE_STORE_ID, SPIKE_PRODUCT_ID
            quantity = rng.randint(1, 3)
        else:
            if lines_left == 0:
                basket += 1
                lines_left = rng.randint(1, 4)
                store = rng.choice(STORE_IDS)
            lines_left -= 1
            product = rng.choices(ids, weights)[0]
            quantity = rng.choices([1, 2, 3, 4], [50, 30, 15, 5])[0]
        event = {
            "event_id": f"{run_id}-{i + 1:05d}",
            "run_id": run_id,
            "basket_id": f"{run_id}-B{basket:05d}",
            "store_id": store,
            "product_id": product,
            "quantity": quantity,
            "unit_price": float(PRODUCTS[product][0]),
        }
        if scenario == "bad" and i % BAD_NOT_JSON_EVERY == BAD_NOT_JSON_FIRST:
            event = f"TILL ERROR: the line {event['event_id']} could not be written as JSON"
        elif scenario == "bad" and i % BAD_WRONG_TYPE_EVERY == BAD_WRONG_TYPE_FIRST:
            event["quantity"] = BAD_QUANTITY_WORDS[i // BAD_WRONG_TYPE_EVERY % len(BAD_QUANTITY_WORDS)]
        events.append((event, rng.randint(60, 240) if i in late else 0))
    return events


def timed(item, sent):
    """The finished event: when it happened (till_ts) and when it was sent (sent_ts)."""
    event, seconds_late = item
    if isinstance(event, str):  # a plain text line (--scenario bad): sent as it is
        return event
    return {**event, "till_ts": stamp(sent - timedelta(seconds=seconds_late)), "sent_ts": stamp(sent)}


def planned(events, per_second, start):
    return [timed(item, start + timedelta(seconds=i / per_second)) for i, item in enumerate(events)]


# ---------- sending ----------

def stop(code, message):
    print(message, file=sys.stderr)
    sys.exit(code)


def read_env(path, keys):
    values = {}
    if path.is_file():
        try:
            text = path.read_text(encoding="utf-8-sig")
        except UnicodeError:
            stop(2, f"{path} is not UTF-8 text: save it again as UTF-8 (keys: {', '.join(keys)})")
        for line in text.splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                name, value = line.split("=", 1)
                values[name.strip()] = value.strip().strip("\"'")
    for key in keys:
        if not values.get(key):
            stop(2, f"Missing {key} in {path}")
    return values


def endpoint_url(namespace, hub):
    if re.fullmatch(r"http://127\.0\.0\.1:\d+", namespace):  # used by the course's own tests
        base = namespace
    else:
        host = re.sub(r"^(sb|https)://", "", namespace).rstrip("/")
        if not re.fullmatch(r"[A-Za-z0-9-]+\.servicebus\.windows\.net", host):
            stop(2, "EVENTSTREAM_NAMESPACE must be the host name only, ending in .servicebus.windows.net")
        base = f"https://{host}"
    return f"{base}/{urllib.parse.quote(hub, safe='')}"


def entra_header():
    az = shutil.which("az")
    if not az:
        stop(3, "Azure CLI (az) not found: see the Troubleshoot box: sign-in")
    result = subprocess.run(
        [az, "account", "get-access-token", "--resource", "https://eventhubs.azure.net",
         "--query", "accessToken", "-o", "tsv"],
        capture_output=True, text=True)
    token = result.stdout.strip()
    if result.returncode != 0 or not token:
        stop(3, "Could not sign in. Run az login, then see the Troubleshoot box: sign-in")
    return f"Bearer {token}"


def key_header(connection_string, url):
    parts = dict(p.split("=", 1) for p in connection_string.split(";") if "=" in p)
    name, key = parts.get("SharedAccessKeyName"), parts.get("SharedAccessKey")
    if not name or not key:
        stop(2, "EVENTSTREAM_CONNECTION_STRING is not complete: copy it again from the custom endpoint")
    resource = urllib.parse.quote(url, safe="")
    expires = int(time.time()) + 3600 * 6
    digest = hmac.new(key.encode(), f"{resource}\n{expires}".encode(), hashlib.sha256).digest()
    signature = urllib.parse.quote(base64.b64encode(digest).decode(), safe="")
    return f"SharedAccessSignature sr={resource}&sig={signature}&se={expires}&skn={urllib.parse.quote(name, safe='')}"


def post(url, header, events):
    body = json.dumps([{"Body": e if isinstance(e, str) else json.dumps(e)} for e in events]).encode()
    for attempt in range(4):  # the first try and 3 retries
        try:
            request = urllib.request.Request(f"{url}/messages", data=body, method="POST", headers={
                "Authorization": header,
                "Content-Type": "application/vnd.microsoft.servicebus.json",
            })
            with urllib.request.urlopen(request, timeout=30):
                return
        except urllib.error.HTTPError as error:
            if error.code == 403:
                stop(3, "The endpoint refused the sign-in (HTTP 403): your work user needs the Member or Admin role "
                        "on the workspace: see the Troubleshoot box: sign-in.")
            if error.code == 401:
                stop(3, f"The endpoint refused the sign-in (HTTP {error.code}): see the Troubleshoot box: sign-in. "
                        "The sign-in may have expired: run the command again.")
            problem = f"HTTP {error.code}"
        except Exception as error:  # only the type: a message could repeat the sign-in header
            problem = type(error).__name__
        if attempt < 3:
            time.sleep(1)
    stop(4, f"Could not send ({problem}). Check your internet connection and the .env file.")


def send(events, args):
    keys = ["EVENTSTREAM_NAMESPACE", "EVENTSTREAM_HUB"]
    if args.auth == "key":
        keys.append("EVENTSTREAM_CONNECTION_STRING")
    env = read_env(Path(args.env_file), keys)
    url = endpoint_url(env["EVENTSTREAM_NAMESPACE"], env["EVENTSTREAM_HUB"])
    if args.auth == "key":
        header = key_header(env["EVENTSTREAM_CONNECTION_STRING"], url)
    else:
        header = entra_header()

    print(f"Run id: {args.run_id}")
    print("Stop any time with Ctrl+C", flush=True)
    sent = 0
    next_send = time.monotonic()
    try:
        while sent < len(events):
            time.sleep(max(0.0, next_send - time.monotonic()))
            now = datetime.now(timezone.utc)
            batch = [timed(item, now + timedelta(milliseconds=j))
                     for j, item in enumerate(events[sent:sent + args.per_second])]
            post(url, header, batch)
            next_send = max(next_send + 1, time.monotonic())
            before, sent = sent, sent + len(batch)
            if sent // 100 > before // 100:
                print(f"{sent // 100 * 100} events sent...", flush=True)
    except KeyboardInterrupt:
        print("Stopped.")
    print(f"Sent {sent} events in run {args.run_id}")


# ---------- the command line ----------

def whole_number(cap):
    def read(text):
        value = int(text)
        if not 1 <= value <= cap:
            raise argparse.ArgumentTypeError(f"must be from 1 to {cap}")
        return value
    return read


def utc_time(text):
    moment = datetime.fromisoformat(text.replace("Z", "+00:00"))
    if moment.tzinfo is None:
        return moment.replace(tzinfo=timezone.utc)
    return moment.astimezone(timezone.utc)


def main():
    parser = argparse.ArgumentParser(description="Send FreshMart till lines to an eventstream.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="print the events, send nothing")
    mode.add_argument("--to-files", metavar="DIR", help="write JSON-lines files instead of sending")
    parser.add_argument("--max-events", type=whole_number(MAX_EVENTS_CAP), default=MAX_EVENTS_DEFAULT)
    parser.add_argument("--per-second", type=whole_number(PER_SECOND_CAP), default=PER_SECOND_DEFAULT)
    parser.add_argument("--seed", type=int, help="same seed, same events")
    parser.add_argument("--run-id", help="a label to find this run's events again")
    parser.add_argument("--scenario", choices=["normal", "spike", "bad"], default="normal")
    parser.add_argument("--auth", choices=["entra", "key"], default="entra")
    parser.add_argument("--env-file", default=str(Path(__file__).resolve().parent / ".env"))
    parser.add_argument("--start", type=utc_time, help="start time, with --dry-run only")
    args = parser.parse_args()
    if args.start and not args.dry_run:
        parser.error("--start works only with --dry-run")

    start = args.start or datetime.now(timezone.utc)
    args.run_id = args.run_id or "run-" + start.strftime("%Y%m%d-%H%M%S")
    events = make_events(args.max_events, args.per_second, args.seed, args.run_id, args.scenario)

    if args.dry_run:
        for event in planned(events, args.per_second, start):
            print(event if isinstance(event, str) else json.dumps(event))
    elif args.to_files:
        folder = Path(args.to_files)
        folder.mkdir(parents=True, exist_ok=True)
        lines = [(e if isinstance(e, str) else json.dumps(e)) + "\n" for e in planned(events, args.per_second, start)]
        name = re.sub(r"[^A-Za-z0-9_-]", "_", args.run_id)
        for number, first in enumerate(range(0, len(lines), 100), 1):
            with open(folder / f"{name}-{number:03d}.jsonl", "w", encoding="utf-8", newline="\n") as f:
                f.writelines(lines[first:first + 100])
        print(f"Wrote {len(lines)} events in run {args.run_id} to {folder}")
    else:
        send(events, args)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("Stopped.", file=sys.stderr)
        sys.exit(0)

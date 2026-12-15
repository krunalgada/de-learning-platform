"""SwiftShip GPS simulator: sends made-up van pings to a Fabric eventstream.

You run this script; you do not need to change it. It needs only Python.

    python gps_simulator.py --dry-run --max-events 5     # print 5 events, send nothing
    python gps_simulator.py --seed 4 --max-events 300    # send 300 events
    python gps_simulator.py --to-files out               # write files instead of sending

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

# ---------- the same depots and routes as the SwiftShip seed data ----------

# depot_id: (city, latitude, longitude); the position is the city centre
DEPOTS = {
    1: ('Leeds', 53.80, -1.55), 2: ('Bristol', 51.45, -2.59), 3: ('Birmingham', 52.48, -1.90),
    4: ('Manchester', 53.48, -2.24), 5: ('London', 51.51, -0.13), 6: ('Glasgow', 55.86, -4.25),
    7: ('Cardiff', 51.48, -3.18), 8: ('Newcastle', 54.98, -1.61), 9: ('Nottingham', 52.95, -1.15),
    10: ('Southampton', 50.90, -1.40), 11: ('Edinburgh', 55.95, -3.19), 12: ('Sheffield', 53.38, -1.47),
}
# route_id: (from_depot_id, to_depot_id, number of shipments in the seed data)
ROUTES = {
    1: (9, 3, 52), 2: (7, 11, 50), 3: (7, 8, 52), 4: (12, 3, 48), 5: (3, 10, 42),
    6: (11, 8, 51), 7: (6, 12, 67), 8: (9, 6, 41), 9: (5, 9, 62), 10: (6, 7, 61),
    11: (3, 1, 42), 12: (2, 7, 52), 13: (4, 7, 42), 14: (8, 9, 54), 15: (8, 10, 52),
    16: (7, 3, 51), 17: (7, 10, 44), 18: (11, 5, 55), 19: (7, 4, 43), 20: (2, 8, 49),
    21: (8, 2, 46), 22: (12, 7, 47), 23: (10, 8, 49), 24: (7, 6, 40), 25: (2, 12, 48),
    26: (11, 6, 53), 27: (8, 3, 43), 28: (9, 1, 57), 29: (9, 2, 56), 30: (11, 9, 51),
}
# Every run follows the same 40 shipments (ids 500001 to 500040, none in the seed data):
# one on each route, and a second one on the 10 busiest routes. A later run therefore
# gives each shipment a newer ping than an earlier run did.
FIRST_SHIPMENT_ID = 500001
SHIPMENT_ROUTES = list(ROUTES) + sorted(ROUTES, key=lambda r: (-ROUTES[r][2], r))[:10]
# --scenario late: these shipments were promised for yesterday and are not delivered
LATE_SHIPMENT_IDS = [500004, 500012, 500023]
# --scenario bad: every 50th ping (from the 25th) has its latitude as text, and every
# 100th (from the 50th) is a plain text line instead of JSON. Nothing random: same count, same places.
BAD_WRONG_TYPE_EVERY, BAD_WRONG_TYPE_FIRST = 50, 24
BAD_NOT_JSON_EVERY, BAD_NOT_JSON_FIRST = 100, 49
BAD_LAT_WORDS = ["north", "south", "unknown"]


# ---------- making the events ----------

def stamp(moment):
    return moment.strftime("%Y-%m-%dT%H:%M:%S.") + f"{moment.microsecond // 1000:03d}Z"


def make_events(count, seed, run_id, scenario):
    """The pings, without times. Each is (event, seconds late, days until promised)."""
    rng = random.Random(seed)
    ids = [FIRST_SHIPMENT_ID + n for n in range(len(SHIPMENT_ROUTES))]
    route_of = dict(zip(ids, SHIPMENT_ROUTES))
    weights = [ROUTES[r][2] / SHIPMENT_ROUTES.count(r) for r in SHIPMENT_ROUTES]
    picks = rng.choices(ids, weights, k=count)
    due = {i: rng.randint(1, 3) for i in ids}
    delivers = [i for i in ids if rng.random() < 0.6]
    if scenario == "late":
        picks[:len(LATE_SHIPMENT_IDS)] = LATE_SHIPMENT_IDS[:count]
        due.update({i: -1 for i in LATE_SHIPMENT_IDS})
        delivers = [i for i in delivers if i not in LATE_SHIPMENT_IDS]
    # "delivered" is always the shipment's last ping of the run, and is never late
    last = {shipment: n for n, shipment in enumerate(picks)}
    delivered = {last[i] for i in delivers if i in last}
    on_the_way = [n for n in range(count) if n not in delivered]
    late = set(rng.sample(on_the_way, min(len(on_the_way), round(count * LATE_SHARE))))
    events = []
    for n, shipment in enumerate(picks):
        route = route_of[shipment]
        start, end = DEPOTS[ROUTES[route][0]], DEPOTS[ROUTES[route][1]]
        done = rng.random()  # how far along the route the van is
        if n in delivered:
            status, done = "delivered", 1.0
        else:
            status = "failed_attempt" if rng.random() < 0.05 else "out_for_delivery"
        event = {
            "event_id": f"{run_id}-{n + 1:05d}",
            "run_id": run_id,
            "van_id": 100 + route,
            "route_id": route,
            "shipment_id": shipment,
            "status": status,
            "promised_date": "",
            "lat": round(start[1] + (end[1] - start[1]) * done, 4),
            "lon": round(start[2] + (end[2] - start[2]) * done, 4),
        }
        if scenario == "bad" and n % BAD_NOT_JSON_EVERY == BAD_NOT_JSON_FIRST:
            event = f"GPS ERROR: the ping {event['event_id']} could not be written as JSON"
        elif scenario == "bad" and n % BAD_WRONG_TYPE_EVERY == BAD_WRONG_TYPE_FIRST:
            event["lat"] = BAD_LAT_WORDS[n // BAD_WRONG_TYPE_EVERY % len(BAD_LAT_WORDS)]
        events.append((event, rng.randint(60, 240) if n in late else 0, due[shipment]))
    return events


def timed(item, sent, first_day):
    """The finished event: when it happened (ping_ts) and when it was sent (sent_ts)."""
    event, seconds_late, days = item
    if isinstance(event, str):  # a plain text line (--scenario bad): sent as it is
        return event
    return {**event, "promised_date": (first_day + timedelta(days=days)).isoformat(),
            "ping_ts": stamp(sent - timedelta(seconds=seconds_late)), "sent_ts": stamp(sent)}


def planned(events, per_second, start):
    return [timed(item, start + timedelta(seconds=i / per_second), start.date())
            for i, item in enumerate(events)]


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
            batch = [timed(item, now + timedelta(milliseconds=j), args.first_day)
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
    parser = argparse.ArgumentParser(description="Send SwiftShip van pings to an eventstream.")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--dry-run", action="store_true", help="print the events, send nothing")
    mode.add_argument("--to-files", metavar="DIR", help="write JSON-lines files instead of sending")
    parser.add_argument("--max-events", type=whole_number(MAX_EVENTS_CAP), default=MAX_EVENTS_DEFAULT)
    parser.add_argument("--per-second", type=whole_number(PER_SECOND_CAP), default=PER_SECOND_DEFAULT)
    parser.add_argument("--seed", type=int, help="same seed, same events")
    parser.add_argument("--run-id", help="a label to find this run's events again")
    parser.add_argument("--scenario", choices=["normal", "late", "bad"], default="normal")
    parser.add_argument("--auth", choices=["entra", "key"], default="entra")
    parser.add_argument("--env-file", default=str(Path(__file__).resolve().parent / ".env"))
    parser.add_argument("--start", type=utc_time, help="start time, with --dry-run only")
    args = parser.parse_args()
    if args.start and not args.dry_run:
        parser.error("--start works only with --dry-run")

    start = args.start or datetime.now(timezone.utc)
    args.run_id = args.run_id or "run-" + start.strftime("%Y%m%d-%H%M%S")
    args.first_day = start.date()
    events = make_events(args.max_events, args.seed, args.run_id, args.scenario)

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

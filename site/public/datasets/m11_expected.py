"""Work out every number the M11 (real-time) lessons quote, and write m11-expected.json.

How to run it (Python 3.10 or newer, nothing to install):

    python m11_expected.py                      # writes m11-expected.json next to this file
    python m11_expected.py --out other.json     # writes somewhere else

It runs the two simulators in ../streaming with --dry-run (nothing is sent) and reads
the FreshMart orders and order lines. Same files in, same JSON out. The numbers do not
depend on the start time, so they hold for the learner's live runs too.

The run id of a lesson run is the lesson id. The definitions below are the spec for
the reference KQL: the queries must compute the same numbers.
"""

import argparse
import csv
import json
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
STREAMING = HERE.parent / "streaming"
START = "2026-12-07T10:00:00Z"
# lesson: (seed, events)
RUNS = {"M11-L03": (3, 200), "M11-L04": (4, 300), "M11-L05": (5, 300), "M11-L06": (6, 300),
        "M11-L10": (10, 200)}
FRESHMART_KEYS = {
    "M11-L03": ["late_events", "stores", "items_store_7", "sales_amount"],
    "M11-L04": ["late_events", "stores", "items_store_7", "sales_amount"],
    "M11-L05": ["late_events", "items_total"],
    "M11-L06": ["sales_amount", "top_product_id"],
    "M11-L10": ["sales_amount"],
}
DRY_RUN_LESSON, DRY_RUN = "M11-L02", (4, 300)  # lesson: (seed, events), nothing is sent
R4_RUN = {"seed": 9, "per_second": 5, "minutes": 8}
R4_LESSON = "M11-L09"
WINDOW, LOOKBACK, MIN_ITEMS, SPIKE_STORE_ID = 5, 30, 10, 7  # minutes, minutes, items, store
CES = {"events": 3, "operations": ["INS", "UPD", "DEL"]}


def simulate(script, seed, count, run_id, *extra):
    result = subprocess.run(
        [sys.executable, "-B", str(STREAMING / script), "--dry-run", "--seed", str(seed),
         "--max-events", str(count), "--run-id", run_id, "--start", START, *extra],
        capture_output=True, text=True, check=True)
    return [json.loads(line) for line in result.stdout.splitlines()]


def moment(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def read_csv(path):
    with open(path, newline="", encoding="ascii") as f:
        return list(csv.DictReader(f))


def amount(event):
    return event["quantity"] * Decimal(str(event["unit_price"]))


def money(value):
    return str(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def dry_run_example(script, happened):
    """M11-L02: the late count of its dry run, and its first late event."""
    seed, count = DRY_RUN
    events = simulate(script, seed, count, DRY_RUN_LESSON)
    late = [e for e in events if e[happened] < e["sent_ts"]]
    # times and promised_date follow the start time, so they are left out
    example = {k: v for k, v in late[0].items() if k not in (happened, "sent_ts", "promised_date")}
    example["delay_seconds"] = int((moment(late[0]["sent_ts"]) - moment(late[0][happened])).total_seconds())
    return {"seed": seed, "max_events": count, "events": len(events),
            "late_events": len(late), "late_example": example}


# ---------- FreshMart ----------

def freshmart_run(lesson, seed, count):
    events = simulate("till_simulator.py", seed, count, lesson)
    by_product = defaultdict(Decimal)
    for e in events:
        by_product[e["product_id"]] += amount(e)
    numbers = {
        "late_events": sum(e["till_ts"] < e["sent_ts"] for e in events),
        "stores": len({e["store_id"] for e in events}),
        "items_store_7": sum(e["quantity"] for e in events if e["store_id"] == 7),
        "items_total": sum(e["quantity"] for e in events),
        "sales_amount": money(sum(amount(e) for e in events)),
        # the product with the highest sales amount (lowest id on a tie)
        "top_product_id": min(by_product, key=lambda p: (-by_product[p], p)),
    }
    return {"seed": seed, "max_events": count, "events": len(events),
            **{key: numbers[key] for key in FRESHMART_KEYS[lesson]}}


def spike_product_id():
    """The product with the most order lines in store 7 in the seed data (lowest id on a tie)."""
    stores = {o["order_id"]: o["store_id"] for o in read_csv(HERE / "freshmart" / "orders.csv")}
    lines = Counter(int(line["product_id"])
                    for line in read_csv(HERE / "freshmart" / "order_lines.csv")
                    if stores[line["order_id"]] == str(SPIKE_STORE_ID))
    return min(lines, key=lambda p: (-lines[p], p))


def stock_out_risk(events):
    """StockOutRisk(5m, 30m), asked at the time of the run's last event."""
    now = max(moment(e["till_ts"]) for e in events)
    window, lookback = timedelta(minutes=WINDOW), timedelta(minutes=LOOKBACK)
    windows_before = (lookback - window) / window
    recent, before = Counter(), Counter()
    for e in events:
        at, pair = moment(e["till_ts"]), (e["store_id"], e["product_id"])
        if at > now - window:
            recent[pair] += e["quantity"]
        elif at > now - lookback:
            before[pair] += e["quantity"]
    return sorted(list(pair) for pair, items in recent.items()
                  if items >= MIN_ITEMS and items >= 2 * before[pair] / windows_before)


# ---------- SwiftShip ----------

def swiftship_run(lesson, seed, count):
    events = simulate("gps_simulator.py", seed, count, lesson)
    return {
        "seed": seed,
        "max_events": count,
        "events": len(events),
        "late_events": sum(e["ping_ts"] < e["sent_ts"] for e in events),
        "routes": len({e["route_id"] for e in events}),
        "pings_route_4": sum(e["route_id"] == 4 for e in events),
        "delivered": sum(e["status"] == "delivered" for e in events),
    }


def late_shipments(events):
    """LateShipments(): the latest ping is not delivered and the promised date has passed."""
    today = max(e["ping_ts"] for e in events)[:10]
    latest = {}
    for e in sorted(events, key=lambda e: e["ping_ts"]):
        latest[e["shipment_id"]] = e
    return sorted(i for i, e in latest.items()
                  if e["status"] != "delivered" and e["promised_date"] < today)


# ---------- all of it ----------

def build():
    count = R4_RUN["per_second"] * 60 * R4_RUN["minutes"]
    spike = simulate("till_simulator.py", R4_RUN["seed"], count, R4_LESSON, "--scenario", "spike")
    late = simulate("gps_simulator.py", R4_RUN["seed"], count, R4_LESSON, "--scenario", "late")
    return {
        "freshmart": {
            "runs": {DRY_RUN_LESSON: dry_run_example("till_simulator.py", "till_ts"),
                     **{lesson: freshmart_run(lesson, *run) for lesson, run in RUNS.items()}},
            "r4": {
                "window": f"{WINDOW}m",
                "lookback": f"{LOOKBACK}m",
                "min_items": MIN_ITEMS,
                "spike_store_id": SPIKE_STORE_ID,
                "spike_product_id": spike_product_id(),
                "spike_run": {**R4_RUN, "events": len(spike)},
                "flagged": stock_out_risk(spike),
            },
            "ces": {"test_order_id": 900001, **CES},
        },
        "swiftship": {
            "runs": {DRY_RUN_LESSON: dry_run_example("gps_simulator.py", "ping_ts"),
                     **{lesson: swiftship_run(lesson, *run) for lesson, run in RUNS.items()}},
            "r4": {
                "late_run": {**R4_RUN, "events": len(late)},
                "late_shipment_ids": late_shipments(late),
            },
            "ces": {"test_shipment_id": 900001, **CES},
        },
    }


def main():
    parser = argparse.ArgumentParser(description="Write the numbers the M11 lessons quote.")
    parser.add_argument("--out", default=str(HERE / "m11-expected.json"))
    args = parser.parse_args()
    with open(args.out, "w", encoding="ascii", newline="\n") as f:
        f.write(json.dumps(build(), indent=2) + "\n")
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()

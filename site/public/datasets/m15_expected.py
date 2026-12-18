"""Work out every number the M15 (monitoring) lessons quote, and write m15-expected.json.

How to run it (Python 3.10 or newer, nothing to install):

    python m15_expected.py                      # writes m15-expected.json next to this file
    python m15_expected.py --out other.json     # writes somewhere else

It runs the two simulators in ../streaming with --dry-run --scenario bad (nothing is
sent) and counts the bad lines: a line that is not JSON, and a line whose number field
is text. Same files in, same JSON out.

The other values are fixed test inputs. This script stops with an error if one of them is
not in the seed data (a store in the North region, products, routes of the depot, and a
customer id that no seed customer uses).
"""

import argparse
import csv
import json
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
STREAMING = HERE.parent / "streaming"
START = "2026-12-15T10:00:00Z"
BAD_RUN = {"seed": 1515, "max_events": 300}


def read_csv(path):
    with open(path, newline="", encoding="ascii") as f:
        return list(csv.DictReader(f))


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def bad_events(script, number_field):
    """Run the simulator and count its two kinds of bad line."""
    result = subprocess.run(
        [sys.executable, "-B", str(STREAMING / script), "--dry-run", "--scenario", "bad",
         "--seed", str(BAD_RUN["seed"]), "--max-events", str(BAD_RUN["max_events"]),
         "--run-id", "M15", "--start", START],
        capture_output=True, text=True, check=True)
    lines = result.stdout.splitlines()
    wrong_type = not_json = 0
    for line in lines:
        try:
            event = json.loads(line)
        except ValueError:
            not_json += 1
            continue
        if isinstance(event[number_field], str):
            wrong_type += 1
    require(len(lines) == BAD_RUN["max_events"], f"{script}: expected {BAD_RUN['max_events']} lines")
    return {**BAD_RUN, "wrong_type": wrong_type, "not_json": not_json}


def freshmart():
    stores = {int(s["store_id"]): s["region"] for s in read_csv(HERE / "freshmart" / "stores.csv")}
    products = {int(p["product_id"]) for p in read_csv(HERE / "freshmart" / "products.csv")}
    customers = {int(c["customer_id"]) for c in read_csv(HERE / "freshmart" / "customers.csv")}
    concurrency = {"product_a": 1, "product_b": 2}
    top = {"region": "North", "top_n": 5}
    unit = {"customer_id": 900001, "store_id": 1,
            "lines": [{"product_id": 10, "quantity": 2}, {"product_id": 20, "quantity": 1}]}
    require({concurrency["product_a"], concurrency["product_b"]} <= products, "concurrency: product not in seed data")
    require(stores[unit["store_id"]] == top["region"], "unit_test: the store is not in the top_customers region")
    require(unit["customer_id"] not in customers, "unit_test: customer_id is used by the seed data")
    require({line["product_id"] for line in unit["lines"]} <= products, "unit_test: product not in seed data")
    return {"bad_events": bad_events("till_simulator.py", "quantity"), "concurrency": concurrency,
            "top_customers": top, "unit_test": unit}


def swiftship():
    depots = {int(d["depot_id"]) for d in read_csv(HERE / "swiftship" / "depots.csv")}
    routes = {int(r["route_id"]): int(r["from_depot_id"]) for r in read_csv(HERE / "swiftship" / "routes.csv")}
    customers = {int(c["customer_id"]) for c in read_csv(HERE / "swiftship" / "customers.csv")}
    concurrency = {"route_a": 1, "route_b": 2}
    late = {"depot_id": 9}
    unit = {"customer_id": 900001, "depot_id": 9,
            "shipments": [{"route_id": 1, "weight_kg": 2.0}, {"route_id": 28, "weight_kg": 3.0}]}
    require({concurrency["route_a"], concurrency["route_b"]} <= set(routes), "concurrency: route not in seed data")
    require(late["depot_id"] in depots, "late_shipments: depot not in seed data")
    require(unit["customer_id"] not in customers, "unit_test: customer_id is used by the seed data")
    require(all(routes[s["route_id"]] == unit["depot_id"] for s in unit["shipments"]),
            "unit_test: a route does not start at the depot")
    return {"bad_events": bad_events("gps_simulator.py", "lat"), "concurrency": concurrency,
            "late_shipments": late, "unit_test": unit}


def main():
    parser = argparse.ArgumentParser(description="Write m15-expected.json")
    parser.add_argument("--out", default=str(HERE / "m15-expected.json"))
    args = parser.parse_args()
    result = {"freshmart": freshmart(), "swiftship": swiftship()}
    with open(args.out, "w", encoding="ascii", newline="\n") as f:
        f.write(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()

"""Work out every number the M14 (CI/CD) lessons quote, and write m14-expected.json.

How to run it (Python 3.10 or newer, nothing to install):

    python m14_expected.py                      # writes m14-expected.json next to this file
    python m14_expected.py --out other.json     # writes somewhere else

It reads only the two M05 post-deployment scripts (Scripts/PostDeployment.sql in the
FreshMart and SwiftShip reference projects). Those scripts load the reference data after
every publish, so the counts are the same in the dev, test and prod databases.
Same files in, same JSON out.

The other values are the fixed inputs the database unit tests use. This script stops
with an error if one of them is not in the reference data.
"""

import argparse
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
REFERENCE = HERE.parent.parent.parent / "evaluation" / "reference"


def merge_rows(company, table):
    """The rows of one MERGE in a post-deployment script, as dicts keyed by its column list."""
    path = REFERENCE / company / "m05-source-db" / "Scripts" / "PostDeployment.sql"
    text = path.read_text(encoding="ascii")
    match = re.search(rf"^MERGE dbo\.{table} AS t\nUSING \(VALUES\n(.*?)\n\) AS s \(([^)]*)\)",
                      text, re.S | re.M)
    if not match:
        raise SystemExit(f"{path}: no MERGE for dbo.{table}")
    columns = match.group(2).split(", ")
    rows = []
    for line in match.group(1).split("\n"):
        cells = line.strip().rstrip(",")[1:-1].split(", ")
        if len(cells) != len(columns):
            raise SystemExit(f"{path}: cannot read this row of dbo.{table}: {line}")
        rows.append(dict(zip(columns, cells)))
    return rows


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def freshmart():
    stores = merge_rows("freshmart", "stores")
    products = merge_rows("freshmart", "products")
    active = {int(p["product_id"]) for p in products if p["is_active"] == "1"}
    store_ids = {int(s["store_id"]) for s in stores}

    place_order = {"store_id": 26, "product_id": 10, "quantity": 2}
    target = {"store_id": 1, "target_month": "2027-01-01", "sales_target": 50000.00}
    require(place_order["store_id"] in store_ids, "place_order: that store is not in the reference data")
    require(place_order["product_id"] in active, "place_order: that product is not an active product")
    require(target["store_id"] in store_ids, "target: that store is not in the reference data")

    return {
        "reference": {"stores": len(stores), "products": len(products), "active_products": len(active)},
        "place_order": place_order,
        "target": target,
    }


def swiftship():
    tables = ["depots", "routes", "network_areas", "route_groups", "route_group_members"]
    rows = {t: merge_rows("swiftship", t) for t in tables}

    # Customers are not reference data, so a test database has none: the unit test for
    # usp_book_shipment has to add customer_id inside its own transaction.
    book_shipment = {"customer_id": 1, "route_id": 4, "promised_date": "2027-01-05",
                     "weight_kg": 4.0, "length_cm": 30, "width_cm": 20, "height_cm": 10}
    target = {"depot_id": 1, "target_month": "2027-01-01", "parcels_target": 5000}
    require(book_shipment["route_id"] in {int(r["route_id"]) for r in rows["routes"]},
            "book_shipment: that route is not in the reference data")
    require(target["depot_id"] in {int(d["depot_id"]) for d in rows["depots"]},
            "target: that depot is not in the reference data")

    return {
        "reference": {t: len(rows[t]) for t in tables},
        "book_shipment": book_shipment,
        "target": target,
    }


def main():
    parser = argparse.ArgumentParser(description="Write m14-expected.json")
    parser.add_argument("--out", default=str(HERE / "m14-expected.json"))
    args = parser.parse_args()
    result = {"freshmart": freshmart(), "swiftship": swiftship()}
    with open(args.out, "w", encoding="ascii", newline="\n") as f:
        f.write(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()

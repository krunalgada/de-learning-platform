"""Work out every number the M13 (security) lessons quote, and write m13-expected.json.

How to run it (Python 3.10 or newer, nothing to install):

    python m13_expected.py                      # writes m13-expected.json next to this file
    python m13_expected.py --out other.json     # writes somewhere else

It reads only the files next to it: the seed CSVs, the November week-1 increment
scripts, the landing folders, the customer contact scripts (sql/m13), m10-expected.json,
and the reference M09 table script (to count the columns of the warehouse dimensions).
Same files in, same JSON out.

The test user is a manager of one region (FreshMart: North) or one area (SwiftShip:
the area of depot 1). The numbers are what that user must see, as the M09 star and the
M10 model leave them. Nothing here comes from a cloud service.
"""

import argparse
import csv
import json
import re
from decimal import Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
REFERENCE = HERE.parent.parent.parent / "evaluation" / "reference"
TEST_REGION = "North"


def read_csv(path):
    with open(path, newline="", encoding="ascii") as f:
        return list(csv.DictReader(f))


def read_sql_rows(path):
    """The value rows of a generated script, one tuple per line, as lists of strings (NULL -> '')."""
    rows = []
    with open(path, encoding="ascii") as f:
        for line in f.read().split("\n"):
            if not line.startswith("("):
                continue
            rows.append(["" if c == "NULL" else c[2:-1] if c.startswith("N'") else c
                         for c in line[1:-2].split(", ")])
    return rows


def table_columns(script, table):
    """Names of the columns in a CREATE TABLE of the reference M09 script."""
    text = (REFERENCE / script).read_text(encoding="ascii")
    body = re.search(rf"CREATE TABLE {re.escape(table)}\s*\((.*?)\n\);", text, re.S).group(1)
    return [m.group(1) for m in re.finditer(r"^\s+(\w+)\s+\w+", body, re.M)]


def added_columns(folder, table):
    """Columns that later reference scripts add to the table (ALTER TABLE ... ADD)."""
    names = []
    for path in sorted((REFERENCE / folder).glob("*.sql")):
        for m in re.finditer(rf"ALTER TABLE {re.escape(table)} ADD (?!CONSTRAINT)(\w+)", path.read_text(encoding="ascii")):
            names.append(m.group(1))
    return names


def contacts(company):
    rows = read_sql_rows(HERE / company / "sql" / "m13" / "customer_contacts.sql")
    first = rows[0]
    return {
        "rows": len(rows),
        "example": {
            "customer_id": int(first[0]),
            "email": first[1],
            "masked_email": first[1][0] + "XXX@XXXX.com",  # Learn's email() mask
            "phone": first[2],
            "masked_phone": "XXXXX XXX" + first[2][-3:],  # partial(0, "XXXXX XXX", 3)
        },
    }, len(rows)


def freshmart(m10):
    root = HERE / "freshmart"
    stores = read_csv(root / "stores.csv")
    in_region = {s["store_id"] for s in stores if s["region"] == TEST_REGION}
    orders = {o["order_id"]: o["store_id"] for o in read_csv(root / "orders.csv")}
    orders.update({r[0]: r[1] for r in read_sql_rows(root / "sql" / "increments" / "orders_2026-11-w1.sql")})
    lines = [(l["order_id"], int(l["quantity"]), Decimal(l["unit_price"])) for l in read_csv(root / "order_lines.csv")]
    lines += [(r[0], int(r[3]), Decimal(r[4]))
              for r in read_sql_rows(root / "sql" / "increments" / "order_lines_2026-11-w1.sql")]
    mine = [l for l in lines if orders[l[0]] in in_region]
    sales = sum((q * p for _, q, p in mine), Decimal("0"))
    assert str(sales.quantize(Decimal("0.01"))) == m10["freshmart"]["measures"]["sales_by_region"][TEST_REGION]
    assert len(lines) == m10["freshmart"]["measures"]["order_lines"]

    # dim.product after M09 (department, unit_cost added later); the test user sees all but unit_cost
    columns = table_columns("freshmart/m09-warehouse/02-tables.sql", "dim.product") \
        + added_columns("freshmart/m09-warehouse", "dim.product")
    visible = [c for c in columns if c != "unit_cost"]

    customer = next(c for c in read_csv(root / "customers.csv") if len(c["first_name"]) >= 2)
    contact, count = contacts("freshmart")
    return {
        "test_region": TEST_REGION,
        "stores_in_region": len(in_region),
        "warehouse": {
            "fact_rows_all": len(lines),
            "fact_rows_region": len(mine),
            "sales_region": str(sales.quantize(Decimal("0.01"))),
            "product_columns_visible": len(visible),
        },
        "mask_example": {
            "customer_id": int(customer["customer_id"]),
            "first_name": customer["first_name"],
            "masked": customer["first_name"][0] + "xxxx",  # partial(1, "xxxx", 0)
        },
        "onelake": {
            "table": "silver.sales_lines",  # carries a region column
            "rows_region": len(mine),
            "folder_shown": "promotions",
            "folder_hidden": "supplier_price_lists",
            "files_shown": len(list((root / "landing" / "promotions").iterdir())),
        },
        "model": {"sales_region": m10["freshmart"]["measures"]["sales_by_region"][TEST_REGION]},
        "contacts": contact,
        "encryption": {"member_numbers": count},
    }


def swiftship(m10):
    root = HERE / "swiftship"
    areas = read_csv(root / "network_areas.csv")
    area_by_id = {a["area_id"]: a for a in areas}
    area_by_name = {a["area_name"]: a for a in areas}

    def area_of_city(city):
        """The ancestor just under the root (what M09's 10-add-area.sql stores)."""
        node = area_by_name[city]
        while area_by_id[node["parent_area_id"]]["parent_area_id"] != "":
            node = area_by_id[node["parent_area_id"]]
        return node["area_name"]

    depots = read_csv(root / "depots.csv")
    area_of_depot = {d["depot_id"]: area_of_city(d["city"]) for d in depots}
    test_area = area_of_depot["1"]
    route_from = {r["route_id"]: r["from_depot_id"] for r in read_csv(root / "routes.csv")}
    route_of = {s["shipment_id"]: s["route_id"] for s in read_csv(root / "shipments.csv")}
    route_of.update({r[0]: r[2] for r in read_sql_rows(root / "sql" / "increments" / "shipments_2026-11-w1.sql")})
    parcels = [p["shipment_id"] for p in read_csv(root / "parcels.csv")]
    parcels += [r[1] for r in read_sql_rows(root / "sql" / "increments" / "parcels_2026-11-w1.sql")]
    mine = [s for s in parcels if area_of_depot[route_from[route_of[s]]] == test_area]
    assert len(parcels) == m10["swiftship"]["measures"]["parcel_count"]
    assert len(mine) == m10["swiftship"]["analysis"]["parcels_by_area"][test_area]

    # dim.customer after M09; the test user cannot read first_name
    columns = table_columns("swiftship/m09-warehouse/02-tables.sql", "dim.customer") \
        + added_columns("swiftship/m09-warehouse", "dim.customer")
    visible = [c for c in columns if c != "first_name"]

    customer = read_csv(root / "customers.csv")[0]
    contact, count = contacts("swiftship")
    return {
        "test_area": test_area,
        "depots_in_area": sum(1 for a in area_of_depot.values() if a == test_area),
        "warehouse": {
            "fact_rows_all": len(parcels),
            "fact_rows_area": len(mine),
            "parcels_area": len(mine),
            "customer_columns_visible": len(visible),
        },
        "mask_example": {
            "customer_id": int(customer["customer_id"]),
            "city": customer["city"],
            "masked": "xxxx",  # default() on a text column
        },
        "onelake": {
            "table": "silver.parcel_shipments",  # carries from_depot_id, not an area column
            "rows_area": len(mine),
            "folder_shown": "fuel_surcharges",
            "folder_hidden": "rate_cards",
            "files_shown": len(list((root / "landing" / "fuel_surcharges").iterdir())),
        },
        "model": {"parcels_area": m10["swiftship"]["analysis"]["parcels_by_area"][test_area]},
        "contacts": contact,
        "encryption": {"member_numbers": count},
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--out", type=Path, default=HERE / "m13-expected.json", help="file to write")
    args = parser.parse_args()
    with open(HERE / "m10-expected.json", encoding="ascii") as f:
        m10 = json.load(f)
    result = {"freshmart": freshmart(m10), "swiftship": swiftship(m10)}
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="ascii", newline="\n")


if __name__ == "__main__":
    main()

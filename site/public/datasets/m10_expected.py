"""Work out every number the M10 (semantic model) lessons quote, and write m10-expected.json.

How to run it (Python 3.10 or newer, nothing to install):

    python m10_expected.py                      # writes m10-expected.json next to this file
    python m10_expected.py --out other.json     # writes somewhere else

It reads only the files next to it: the seed CSVs, the landing price lists, the
November week-1 increment scripts, the December change scripts, the reference CSVs,
m08-expected.json and m09-expected.json. Same files in, same JSON out.

The definitions below are the spec for the reference DAX (M10 queries): the DAX
must compute the same numbers.

The semantic model reads the warehouse as M09 leaves it: store and depot names are
the ones after the December changes (Type 1), while each fact row keeps the customer
version that was true on its date (Type 2). Every order and shipment is older than
the December changes, so a customer's account type on a parcel is the original one.
"""

import argparse
import csv
import json
import re
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
ZERO = Decimal("0")
# W4 tables chosen when the model is created, and the relationships L03 and L05 add
MODEL = {"tables_at_creation": 7, "relationships": 6, "star_relationships": 4}
WHAT_IF = {"min": -10, "max": 10, "increment": 1, "default": 0}
RENAME = re.compile(r"^UPDATE dbo\.(stores|depots) SET (\w+_name) = N'([^']*)' WHERE (\w+) = (\d+);$")


# ---------- reading the files ----------

def read_csv(path):
    with open(path, newline="", encoding="ascii") as f:
        return list(csv.DictReader(f))


def read_landing_csvs(folder):
    rows = []
    for path in sorted(folder.iterdir()):
        rows.extend(read_csv(path))
    return rows


def read_json(path):
    with open(path, encoding="ascii") as f:
        return json.load(f)


def read_sql_rows(path):
    """The value rows of a generated INSERT script, as dicts of strings (NULL -> '')."""
    with open(path, encoding="ascii") as f:
        lines = f.read().split("\n")
    insert = next(line for line in lines if line.startswith("INSERT"))
    columns = insert[insert.index("(") + 1:insert.index(")")].split(", ")
    rows = []
    for line in lines:
        if not line.startswith("("):
            continue
        cells = []
        for cell in line[1:-2].split(", "):
            if cell == "NULL":
                cells.append("")
            elif cell.startswith("N'") and cell.endswith("'"):
                cells.append(cell[2:-1])
            else:
                cells.append(cell)
        rows.append(dict(zip(columns, cells)))
    return rows


def apply_renames(rows, path):
    """Copies of the stores or depots rows with the December renames applied."""
    renamed = [dict(r) for r in rows]
    found = 0
    with open(path, encoding="ascii") as f:
        for line in f.read().split("\n"):
            m = RENAME.match(line)
            if m is None:
                continue
            _, column, value, key_column, key = m.groups()
            for row in renamed:
                if row[key_column] == key:
                    row[column] = value
                    found += 1
    assert found == 1, f"expected one rename in {path}, found {found}"
    return renamed


# ---------- small helpers ----------

def money(amount):
    return str(amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def one_place(amount):
    return str(amount.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def percent(part, whole):
    return one_place(Decimal(part) * 100 / Decimal(whole)) + "%"


def total_by(items, key_of, value_of, start):
    """{key: sum of value}, keys in sorted order."""
    totals = {}
    for item in items:
        key = key_of(item)
        totals[key] = totals.get(key, start) + value_of(item)
    return dict(sorted(totals.items()))


def money_map(totals):
    return {k: money(v) for k, v in totals.items()}


def best_key(totals):
    """The key with the highest value; the lowest key on a tie."""
    return min(totals, key=lambda k: (-totals[k], k))


# ---------- FreshMart ----------

def freshmart(m08, m09):
    root = HERE / "freshmart"
    products = read_csv(root / "products.csv")
    stores = apply_renames(read_csv(root / "stores.csv"),
                           root / "sql" / "increments" / "customers_2026-12-changes.sql")
    orders = read_csv(root / "orders.csv") + read_sql_rows(root / "sql" / "increments" / "orders_2026-11-w1.sql")
    lines = read_csv(root / "order_lines.csv") + read_sql_rows(root / "sql" / "increments" / "order_lines_2026-11-w1.sql")
    price_lists = read_landing_csvs(root / "landing" / "supplier_price_lists")
    categories = read_csv(root / "product_categories.csv")
    ranges = read_csv(root / "product_ranges.csv")
    members = read_csv(root / "product_range_members.csv")

    order_by_id = {o["order_id"]: o for o in orders}
    store_by_id = {s["store_id"]: s for s in stores}
    product_by_id = {p["product_id"]: p for p in products}

    # cost (ruling P1): keep cost_price > 0 (as M08 does), then the lowest price over the suppliers
    # that list the product. Some products are on no list: they have no cost, and margin skips them.
    cost_of = {}
    for row in price_lists:
        price = Decimal(row["cost_price"])
        if price > 0:
            cost_of[row["product_id"]] = min(price, cost_of.get(row["product_id"], price))

    def sale(l):
        return int(l["quantity"]) * Decimal(l["unit_price"])

    def cost(l):
        return int(l["quantity"]) * cost_of[l["product_id"]]

    def margin(l):
        return sale(l) - cost(l)

    def order_of(l):
        return order_by_id[l["order_id"]]

    def day(l):
        return order_of(l)["order_ts"][:10]

    def store_of(l):
        return store_by_id[order_of(l)["store_id"]]

    def category_of(l):
        return product_by_id[l["product_id"]]["category"]

    def total(rows, value_of=sale):
        return sum((value_of(l) for l in rows), ZERO)

    sales_amount = total(lines)
    covered = [l for l in lines if l["product_id"] in cost_of]
    covered_sales = total(covered)
    cost_total = total(covered, cost)

    # M09 departments: a product's category -> its ancestor just under the root
    category_by_id = {c["category_id"]: c for c in categories}
    category_by_name = {c["category_name"]: c for c in categories}

    def department_of(l):
        node = category_by_name[category_of(l)]
        while category_by_id[node["parent_category_id"]]["parent_category_id"] != "":
            node = category_by_id[node["parent_category_id"]]
        return node["category_name"]

    by_region = total_by(lines, lambda l: store_of(l)["region"], sale, ZERO)
    by_department = total_by(lines, department_of, sale, ZERO)

    top_region = best_key(by_region)
    in_top = total_by((l for l in lines if store_of(l)["region"] == top_region),
                      lambda l: int(store_of(l)["store_id"]), sale, ZERO)
    top_store = best_key(in_top)

    by_range = {}
    any_range = set()
    for r in ranges:
        ids = {m["product_id"] for m in members if m["range_id"] == r["range_id"]}
        any_range |= ids
        by_range[r["range_name"]] = total(l for l in lines if l["product_id"] in ids)
    range_rows_sum = sum(by_range.values(), ZERO)
    range_total = total(l for l in lines if l["product_id"] in any_range)

    line_count = total_by(covered, lambda l: int(l["product_id"]), lambda l: 1, 0)
    example = best_key(line_count)
    example_lines = [l for l in covered if l["product_id"] == str(example)]

    aggregated = total_by(lines, lambda l: (day(l), order_of(l)["store_id"]), sale, ZERO)

    data = {
        "model": dict(MODEL),
        "measures": {
            "sales_amount": money(sales_amount),
            "order_lines": len(lines),
            "order_count": len({l["order_id"] for l in lines}),
            "store_7_2026_10_15_sales": money(total(l for l in lines if order_of(l)["store_id"] == "7"
                                                    and day(l) == "2026-10-15")),
            "all_stores_2026_10_15_sales": money(total(l for l in lines if day(l) == "2026-10-15")),
            "sales_by_region": money_map(by_region),
            "sales_by_category": money_map(total_by(lines, category_of, sale, ZERO)),
            "sales_by_month": money_map(total_by(lines, lambda l: day(l)[:7], sale, ZERO)),
        },
        "bridge": {
            "sales_by_range": money_map(dict(sorted(by_range.items()))),
            "range_rows_sum": money(range_rows_sum),
            "range_total": money(range_total),
        },
        "margin": {
            "products_with_cost": sum(1 for p in products if p["product_id"] in cost_of),
            "lines_with_cost": len(covered),
            "covered_sales": money(covered_sales),
            "cost_total": money(cost_total),
            "margin_total": money(covered_sales - cost_total),
            "margin_pct": percent(covered_sales - cost_total, covered_sales),
            "example_product_id": example,
            "example_product_name": product_by_id[str(example)]["product_name"],
            "example_sales": money(total(example_lines)),
            "example_cost": money(total(example_lines, cost)),
            "example_margin": money(total(example_lines, margin)),
            "margin_by_category": money_map(total_by(covered, category_of, margin, ZERO)),
        },
        "analysis": {
            "top_region": top_region,
            "top_store_in_top_region": {"store_id": top_store,
                                        "store_name": store_by_id[str(top_store)]["store_name"],
                                        "sales": money(in_top[top_store])},
            "sales_by_department": money_map(by_department),
        },
        "what_if": {**WHAT_IF, "sales_at_plus_5_pct": money(sales_amount * Decimal("1.05"))},
        "large": {
            "sales_rows": len(lines),
            "sales_agg_rows": len(aggregated),
            "sales_agg_total": money(sum(aggregated.values(), ZERO)),
        },
    }

    # one number, several layers
    warehouse = m09["freshmart"]["warehouse"]
    assert data["measures"]["sales_amount"] == warehouse["fact_sales_total"]
    assert data["measures"]["store_7_2026_10_15_sales"] == warehouse["store_7_2026_10_15_sales"]
    assert data["measures"]["all_stores_2026_10_15_sales"] == warehouse["all_stores_2026_10_15_sales"]
    assert data["analysis"]["sales_by_department"] == warehouse["sales_by_department"]
    assert data["bridge"]["range_rows_sum"] == warehouse["sum_of_range_sales"]
    assert data["bridge"]["range_total"] == warehouse["sales_in_any_range"]
    assert data["large"]["sales_agg_rows"] == m08["freshmart"]["gold"]["daily_store_sales"]
    return data


# ---------- SwiftShip ----------

def swiftship(m08, m09):
    root = HERE / "swiftship"
    depots = apply_renames(read_csv(root / "depots.csv"),
                           root / "sql" / "increments" / "customers_2026-12-changes.sql")
    routes = read_csv(root / "routes.csv")
    customers = read_csv(root / "customers.csv")
    shipments = read_csv(root / "shipments.csv") + read_sql_rows(root / "sql" / "increments" / "shipments_2026-11-w1.sql")
    parcels = read_csv(root / "parcels.csv") + read_sql_rows(root / "sql" / "increments" / "parcels_2026-11-w1.sql")
    areas = read_csv(root / "network_areas.csv")
    groups = read_csv(root / "route_groups.csv")
    members = read_csv(root / "route_group_members.csv")

    shipment_by_id = {s["shipment_id"]: s for s in shipments}
    route_by_id = {r["route_id"]: r for r in routes}
    depot_by_id = {d["depot_id"]: d for d in depots}
    customer_by_id = {c["customer_id"]: c for c in customers}

    def shipment_of(p):
        return shipment_by_id[p["shipment_id"]]

    def route_of(p):
        return shipment_of(p)["route_id"]

    def booked(s):
        return s["booked_ts"][:10]

    def from_depot(s):
        return depot_by_id[route_by_id[s["route_id"]]["from_depot_id"]]

    def count_by(items, key_of):
        return total_by(items, key_of, lambda item: 1, 0)

    # M09 areas: a depot's city -> its ancestor just under the root
    area_by_id = {a["area_id"]: a for a in areas}
    area_by_name = {a["area_name"]: a for a in areas}

    def area_of(p):
        node = area_by_name[from_depot(shipment_of(p))["city"]]
        while area_by_id[node["parent_area_id"]]["parent_area_id"] != "":
            node = area_by_id[node["parent_area_id"]]
        return node["area_name"]

    # distinct shipments that have parcels (what DISTINCTCOUNT over the fact sees)
    in_fact = [shipment_by_id[i] for i in sorted({p["shipment_id"] for p in parcels}, key=int)]
    delivered = [s for s in in_fact if s["delivered_ts"] != ""]

    def on_time(s):
        return s["delivered_ts"][:10] <= s["promised_date"]

    def rate(rows):
        return percent(sum(1 for s in rows if on_time(s)), len(rows))

    by_depot_name = {}
    for s in delivered:
        by_depot_name.setdefault(from_depot(s)["depot_name"], []).append(s)

    by_area = count_by(parcels, area_of)
    top_area = best_key(by_area)
    in_top = count_by((p for p in parcels if area_of(p) == top_area),
                      lambda p: int(from_depot(shipment_of(p))["depot_id"]))
    top_depot = best_key(in_top)

    by_group = {}
    any_group = set()
    for g in groups:
        ids = {m["route_id"] for m in members if m["group_id"] == g["group_id"]}
        any_group |= ids
        by_group[g["group_name"]] = sum(1 for p in parcels if route_of(p) in ids)

    aggregated = count_by(parcels, lambda p: (booked(shipment_of(p)), route_of(p)))

    data = {
        "model": dict(MODEL),
        "measures": {
            "parcel_count": len(parcels),
            "shipment_count": len(in_fact),
            "total_weight_kg": one_place(sum((Decimal(p["weight_kg"]) for p in parcels), ZERO)),
            "route_4_2026_09_01_shipments": sum(1 for s in in_fact
                                                if s["route_id"] == "4" and booked(s) == "2026-09-01"),
            "all_routes_2026_09_01_shipments": sum(1 for s in in_fact if booked(s) == "2026-09-01"),
            "parcels_by_account_type": count_by(
                parcels, lambda p: customer_by_id[shipment_of(p)["customer_id"]]["account_type"]),
            "parcels_by_month": count_by(parcels, lambda p: booked(shipment_of(p))[:7]),
        },
        "bridge": {
            "parcels_by_group": dict(sorted(by_group.items())),
            "group_rows_sum": sum(by_group.values()),
            "group_total": sum(1 for p in parcels if route_of(p) in any_group),
        },
        "on_time": {
            "parcels_with_flag": sum(1 for p in parcels if shipment_of(p)["delivered_ts"] != ""),
            "delivered_shipments": len(delivered),
            "on_time_shipments": sum(1 for s in delivered if on_time(s)),
            "on_time_rate": rate(delivered),
            "route_4_on_time_rate": rate([s for s in delivered if s["route_id"] == "4"]),
            "on_time_rate_by_from_depot": {name: rate(rows) for name, rows in sorted(by_depot_name.items())},
        },
        "analysis": {
            "top_area": top_area,
            "top_depot_in_top_area": {"depot_id": top_depot,
                                      "depot_name": depot_by_id[str(top_depot)]["depot_name"],
                                      "parcels": in_top[top_depot]},
            "parcels_by_area": by_area,
        },
        "what_if": {**WHAT_IF, "parcels_at_plus_10_pct": one_place(len(parcels) * Decimal("1.10"))},
        "large": {
            "parcels_rows": len(parcels),
            "parcels_agg_rows": len(aggregated),
            "parcels_agg_count": sum(aggregated.values()),
        },
    }

    # one number, several layers
    warehouse = m09["swiftship"]["warehouse"]
    measures = data["measures"]
    assert measures["parcel_count"] == warehouse["fact_parcels"]
    assert measures["route_4_2026_09_01_shipments"] == warehouse["route_4_2026_09_01_shipments"]
    assert measures["all_routes_2026_09_01_shipments"] == warehouse["all_routes_2026_09_01_shipments"]
    assert data["analysis"]["parcels_by_area"] == warehouse["parcels_by_area"]
    assert data["bridge"]["group_rows_sum"] == warehouse["sum_of_group_parcels"]
    assert data["bridge"]["group_total"] == warehouse["parcels_in_any_group"]
    assert data["large"]["parcels_agg_rows"] == m08["swiftship"]["gold"]["daily_route_shipments"]
    return data


def main():
    parser = argparse.ArgumentParser(description="Write the expected M10 numbers as JSON.")
    parser.add_argument("--out", default=str(HERE / "m10-expected.json"))
    args = parser.parse_args()
    m08 = read_json(HERE / "m08-expected.json")
    m09 = read_json(HERE / "m09-expected.json")
    data = {"freshmart": freshmart(m08, m09), "swiftship": swiftship(m08, m09)}
    with open(args.out, "w", newline="\n", encoding="ascii") as f:
        f.write(json.dumps(data, indent=2) + "\n")
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()

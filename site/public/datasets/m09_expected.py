"""Work out every number the M09 (warehouse) lessons quote, and write m09-expected.json.

How to run it (Python 3.10 or newer, nothing to install):

    python m09_expected.py                      # writes m09-expected.json next to this file
    python m09_expected.py --out other.json     # writes somewhere else

It reads only the files next to it: the seed CSVs, the November week-1 increment
scripts, the December change scripts, the six reference CSVs and m08-expected.json.
Same files in, same JSON out.

The definitions below are the spec for the reference T-SQL (M09 warehouse scripts):
the SQL must compute the same numbers.
"""

import argparse
import csv
import json
import re
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
CALENDAR_DAYS = 365  # dim.calendar: one row per day of 2026
UPDATE = re.compile(r"^UPDATE dbo\.(\w+) SET (\w+) = (N'[^']*'|\d+) WHERE (\w+) = (\d+);$")


# ---------- reading the files ----------

def read_csv(path):
    with open(path, newline="", encoding="ascii") as f:
        return list(csv.DictReader(f))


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


def read_changes(path):
    """The December script as (table, column, value, key_column, key) tuples. Anything that is
    not a comment, a blank line or an UPDATE of that shape is an error."""
    changes = []
    with open(path, encoding="ascii") as f:
        for line in f.read().split("\n"):
            if line == "" or line.startswith("--"):
                continue
            m = UPDATE.match(line)
            if m is None:
                raise ValueError(f"not a plain UPDATE: {line}")
            table, column, value, key_column, key = m.groups()
            if value.startswith("N'"):
                value = value[2:-1]
            changes.append((table, column, value, key_column, key))
    return changes


def apply_changes(tables, changes):
    """Apply the changes to copies of the tables (dicts of rows keyed by the key column)."""
    changed = {name: [dict(r) for r in rows] for name, rows in tables.items()}
    for table, column, value, key_column, key in changes:
        for row in changed[table]:
            if row[key_column] == key:
                row[column] = value
    return changed


# ---------- small helpers ----------

def money(amount):
    return str(amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def depth_of(node_id, parent_of):
    depth = 0
    while parent_of[node_id] != "":
        node_id = parent_of[node_id]
        depth += 1
    return depth


def tree_facts(rows, id_col, name_col, parent_col):
    """Leaf count, deepest level (the root is depth 0), and a descendants-by-name lookup."""
    parent_of = {r[id_col]: r[parent_col] for r in rows}
    children = {}
    for node, parent in parent_of.items():
        children.setdefault(parent, []).append(node)
    leaves = [n for n in parent_of if n not in children]

    def descendants(node):
        found = []
        for child in children.get(node, []):
            found.append(child)
            found.extend(descendants(child))
        return found

    names = {r[id_col]: r[name_col] for r in rows}
    by_name = {r[name_col]: r[id_col] for r in rows}
    max_depth = max(depth_of(n, parent_of) for n in parent_of)

    def department(node):
        """The depth-1 ancestor's name (a node at depth 1 is its own department)."""
        while depth_of(node, parent_of) > 1:
            node = parent_of[node]
        return names[node]

    return {"parent_of": parent_of, "leaves": leaves, "max_depth": max_depth, "names": names,
            "by_name": by_name, "descendants": descendants, "department": department}


def rank_one(items, value_of):
    """All items whose value equals the maximum (RANK = 1 lists ties)."""
    best = max(value_of(i) for i in items)
    return [i for i in items if value_of(i) == best]


# ---------- FreshMart ----------

def freshmart(m08):
    root = HERE / "freshmart"
    stores = read_csv(root / "stores.csv")
    products = read_csv(root / "products.csv")
    customers = read_csv(root / "customers.csv")
    orders = read_csv(root / "orders.csv") + read_sql_rows(root / "sql" / "increments" / "orders_2026-11-w1.sql")
    lines = read_csv(root / "order_lines.csv") + read_sql_rows(root / "sql" / "increments" / "order_lines_2026-11-w1.sql")
    categories = read_csv(root / "product_categories.csv")
    ranges = read_csv(root / "product_ranges.csv")
    members = read_csv(root / "product_range_members.csv")
    changes = read_changes(root / "sql" / "increments" / "customers_2026-12-changes.sql")
    after = apply_changes({"customers": customers, "stores": stores}, changes)

    tree = tree_facts(categories, "category_id", "category_name", "parent_category_id")
    # product -> department through its category (the six leaves equal products.category)
    department_of = {p["product_id"]: tree["department"](tree["by_name"][p["category"]]) for p in products}

    old = {c["customer_id"]: c for c in customers}
    new = {c["customer_id"]: c for c in after["customers"]}
    tier_changed = sorted(i for i in old if old[i]["loyalty_tier"] != new[i]["loyalty_tier"])
    city_moved = sorted(i for i in old if old[i]["city"] != new[i]["city"])
    name_fixed = sorted(i for i in old if old[i]["first_name"] != new[i]["first_name"])
    expired = sorted(set(tier_changed) | set(city_moved))  # Type 2 columns: loyalty_tier, city
    example = name_fixed[0]
    renamed = [s for s, t in zip(stores, after["stores"]) if s["store_name"] != t["store_name"]]
    renamed_new = {t["store_id"]: t["store_name"] for t in after["stores"]}[renamed[0]["store_id"]]

    ranges_of = {}
    for m in members:
        ranges_of.setdefault(m["product_id"], set()).add(m["range_id"])

    order_by_id = {o["order_id"]: o for o in orders}
    store_ids = {s["store_id"] for s in stores}
    product_ids = {p["product_id"] for p in products}

    def line_money(l):
        return int(l["quantity"]) * Decimal(l["unit_price"])

    def customer_of(l):
        return order_by_id[l["order_id"]]["customer_id"]

    def sales(predicate):
        return money(sum((line_money(l) for l in lines if predicate(l)), Decimal("0")))

    # the three-layer check: the same questions as m08-expected.json, asked of the lines
    store_7_day = sales(lambda l: order_by_id[l["order_id"]]["store_id"] == "7"
                        and order_by_id[l["order_id"]]["order_ts"][:10] == "2026-10-15")
    all_day = sales(lambda l: order_by_id[l["order_id"]]["order_ts"][:10] == "2026-10-15")
    assert store_7_day == m08["freshmart"]["gold"]["store_7_2026_10_15_sales"]
    assert all_day == m08["freshmart"]["gold"]["all_stores_2026_10_15_sales"]

    # October 2026 sales per store; RANK 1 per region (ties list both). Names as first loaded.
    october = {}
    for l in lines:
        o = order_by_id[l["order_id"]]
        if o["order_ts"][:7] == "2026-10":
            october[o["store_id"]] = october.get(o["store_id"], Decimal("0")) + line_money(l)
    top_store = {}
    for region in sorted({s["region"] for s in stores}):
        in_region = [s for s in stores if s["region"] == region and s["store_id"] in october]
        top_store[region] = [{"store_id": int(s["store_id"]), "store_name": s["store_name"],
                              "sales": money(october[s["store_id"]])}
                             for s in rank_one(in_region, lambda s: october[s["store_id"]])]

    running = sales(lambda l: order_by_id[l["order_id"]]["store_id"] == "7"
                    and "2026-10-01" <= order_by_id[l["order_id"]]["order_ts"][:10] <= "2026-10-15")

    by_department = {}
    for l in lines:
        d = department_of[l["product_id"]]
        by_department[d] = by_department.get(d, Decimal("0")) + line_money(l)

    in_range_sum = Decimal("0")
    for r in ranges:
        ids = {m["product_id"] for m in members if m["range_id"] == r["range_id"]}
        in_range_sum += sum((line_money(l) for l in lines if l["product_id"] in ids), Decimal("0"))
    in_any = sum((line_money(l) for l in lines if l["product_id"] in ranges_of), Decimal("0"))

    first_load = len(customers) + 1  # plus the unknown member
    return {
        "source": {
            "product_categories": len(categories),
            "category_leaves": len(tree["leaves"]),
            "category_max_depth": tree["max_depth"],
            "fresh_food_descendants": len(tree["descendants"](tree["by_name"]["Fresh food"])),
            "product_ranges": len(ranges),
            "product_range_members": len(members),
            "products_in_two_ranges": sum(1 for r in ranges_of.values() if len(r) >= 2),
            "december_tier_changes": len(tier_changed),
            "december_city_moves": len(city_moved),
            "december_name_fixes": len(name_fixed),
            "december_store_renames": len(renamed),
            "scd2_example_customer_id": int(example),
            "scd2_example_old_tier": old[example]["loyalty_tier"],
            "scd2_example_new_tier": new[example]["loyalty_tier"],
            "scd2_example_old_first_name": old[example]["first_name"],
            "scd2_example_new_first_name": new[example]["first_name"],
            "renamed_store_id": int(renamed[0]["store_id"]),
            "renamed_store_new_name": renamed_new,
        },
        "warehouse": {
            "calendar": CALENDAR_DAYS,
            "dim_store": len(stores) + 1,
            "dim_product": len(products) + 1,
            "dim_customer_first_load": first_load,
            "dim_customer_after_december": first_load + len(expired),
            "dim_customer_current": first_load,
            "dim_customer_expired": len(expired),
            "fact_sales": len(lines),
            "fact_sales_unknown_customer": sum(1 for l in lines if customer_of(l) == ""),
            "fact_sales_null_keys": sum(1 for l in lines
                                        if l["order_id"] not in order_by_id
                                        or order_by_id[l["order_id"]]["store_id"] not in store_ids
                                        or l["product_id"] not in product_ids),
            "fact_sales_on_expired_versions": sum(1 for l in lines if customer_of(l) in set(expired)),
            "fact_sales_total": sales(lambda l: True),
            "store_7_2026_10_15_sales": store_7_day,
            "all_stores_2026_10_15_sales": all_day,
            "top_store_per_region_2026_10": top_store,
            "store_7_running_total_to_2026_10_15": running,
            "products_with_department": len(department_of),
            "sales_by_department": {d: money(v) for d, v in sorted(by_department.items())},
            "dim_product_range": len(ranges) + 1,
            "product_range_bridge": len(members),
            "sum_of_range_sales": money(in_range_sum),
            "sales_in_any_range": money(in_any),
        },
    }


# ---------- SwiftShip ----------

def swiftship(m08):
    root = HERE / "swiftship"
    depots = read_csv(root / "depots.csv")
    routes = read_csv(root / "routes.csv")
    customers = read_csv(root / "customers.csv")
    shipments = read_csv(root / "shipments.csv") + read_sql_rows(root / "sql" / "increments" / "shipments_2026-11-w1.sql")
    parcels = read_csv(root / "parcels.csv") + read_sql_rows(root / "sql" / "increments" / "parcels_2026-11-w1.sql")
    areas = read_csv(root / "network_areas.csv")
    groups = read_csv(root / "route_groups.csv")
    members = read_csv(root / "route_group_members.csv")
    changes = read_changes(root / "sql" / "increments" / "customers_2026-12-changes.sql")
    after = apply_changes({"customers": customers, "depots": depots}, changes)

    tree = tree_facts(areas, "area_id", "area_name", "parent_area_id")
    depot_city = {d["depot_id"]: d["city"] for d in depots}
    area_of_depot = {d["depot_id"]: tree["department"](tree["by_name"][d["city"]]) for d in depots}

    old = {c["customer_id"]: c for c in customers}
    new = {c["customer_id"]: c for c in after["customers"]}
    type_changed = sorted(i for i in old if old[i]["account_type"] != new[i]["account_type"])
    city_moved = sorted(i for i in old if old[i]["city"] != new[i]["city"])
    name_fixed = sorted(i for i in old if old[i]["first_name"] != new[i]["first_name"])
    expired = sorted(set(type_changed) | set(city_moved))  # Type 2 columns: account_type, city
    example = name_fixed[0]
    renamed = [d for d, t in zip(depots, after["depots"]) if d["depot_name"] != t["depot_name"]]
    renamed_new = {t["depot_id"]: t["depot_name"] for t in after["depots"]}[renamed[0]["depot_id"]]

    groups_of = {}
    for m in members:
        groups_of.setdefault(m["route_id"], set()).add(m["group_id"])

    shipment_by_id = {s["shipment_id"]: s for s in shipments}
    route_by_id = {r["route_id"]: r for r in routes}

    def booked(s):
        return s["booked_ts"][:10]

    def parcel_shipment(p):
        return shipment_by_id[p["shipment_id"]]

    route_4_day = sum(1 for s in shipments if s["route_id"] == "4" and booked(s) == "2026-09-01")
    all_day = sum(1 for s in shipments if booked(s) == "2026-09-01")
    assert route_4_day == m08["swiftship"]["gold"]["route_4_2026_09_01_shipments"]
    assert all_day == m08["swiftship"]["gold"]["all_routes_2026_09_01_shipments"]

    # September 2026 shipments per route; RANK 1 per from depot (ties list both)
    september = {}
    for s in shipments:
        if booked(s)[:7] == "2026-09":
            september[s["route_id"]] = september.get(s["route_id"], 0) + 1
    top_route = {}
    for depot in sorted({r["from_depot_id"] for r in routes}, key=int):
        in_depot = [r for r in routes if r["from_depot_id"] == depot and r["route_id"] in september]
        if in_depot:
            top_route[depot] = [{"route_id": int(r["route_id"]), "shipments": september[r["route_id"]]}
                                for r in rank_one(in_depot, lambda r: september[r["route_id"]])]

    by_area = {}
    for p in parcels:
        a = area_of_depot[route_by_id[parcel_shipment(p)["route_id"]]["from_depot_id"]]
        by_area[a] = by_area.get(a, 0) + 1

    def parcels_on(route_ids):
        return sum(1 for p in parcels if parcel_shipment(p)["route_id"] in route_ids)

    sum_of_group = sum(parcels_on({m["route_id"] for m in members if m["group_id"] == g["group_id"]})
                       for g in groups)

    first_load = len(customers) + 1
    return {
        "source": {
            "network_areas": len(areas),
            "area_leaves": len(tree["leaves"]),
            "area_max_depth": tree["max_depth"],
            "england_descendants": len(tree["descendants"](tree["by_name"]["England"])),
            "route_groups": len(groups),
            "route_group_members": len(members),
            "routes_in_two_groups": sum(1 for g in groups_of.values() if len(g) >= 2),
            "december_account_type_changes": len(type_changed),
            "december_city_moves": len(city_moved),
            "december_name_fixes": len(name_fixed),
            "december_depot_renames": len(renamed),
            "scd2_example_customer_id": int(example),
            "scd2_example_old_type": old[example]["account_type"],
            "scd2_example_new_type": new[example]["account_type"],
            "scd2_example_old_first_name": old[example]["first_name"],
            "scd2_example_new_first_name": new[example]["first_name"],
            "renamed_depot_id": int(renamed[0]["depot_id"]),
            "renamed_depot_new_name": renamed_new,
        },
        "warehouse": {
            "calendar": CALENDAR_DAYS,
            "dim_depot": len(depots) + 1,
            "dim_route": len(routes) + 1,
            "dim_customer_first_load": first_load,
            "dim_customer_after_december": first_load + len(expired),
            "dim_customer_current": first_load,
            "dim_customer_expired": len(expired),
            "fact_parcels": len(parcels),
            "fact_parcels_unknown_customer": sum(1 for p in parcels if parcel_shipment(p)["customer_id"] == ""),
            "fact_parcels_null_keys": sum(1 for p in parcels
                                          if p["shipment_id"] not in shipment_by_id
                                          or parcel_shipment(p)["route_id"] not in route_by_id
                                          or route_by_id[parcel_shipment(p)["route_id"]]["from_depot_id"] not in depot_city),
            "fact_parcels_on_expired_versions": sum(1 for p in parcels
                                                    if parcel_shipment(p)["customer_id"] in set(expired)),
            "route_4_2026_09_01_shipments": route_4_day,
            "all_routes_2026_09_01_shipments": all_day,
            "top_route_per_from_depot_2026_09": top_route,
            "route_4_running_shipments_to_2026_09_15": sum(
                1 for s in shipments if s["route_id"] == "4" and "2026-09-01" <= booked(s) <= "2026-09-15"),
            "depots_with_area": len(area_of_depot),
            "parcels_by_area": dict(sorted(by_area.items())),
            "dim_route_group": len(groups) + 1,
            "route_group_bridge": len(members),
            "sum_of_group_parcels": sum_of_group,
            "parcels_in_any_group": sum(1 for p in parcels if parcel_shipment(p)["route_id"] in groups_of),
        },
    }


def main():
    parser = argparse.ArgumentParser(description="Write the expected M09 numbers as JSON.")
    parser.add_argument("--out", default=str(HERE / "m09-expected.json"))
    args = parser.parse_args()
    m08 = read_json(HERE / "m08-expected.json")
    data = {"freshmart": freshmart(m08), "swiftship": swiftship(m08)}
    with open(args.out, "w", newline="\n", encoding="ascii") as f:
        f.write(json.dumps(data, indent=2) + "\n")
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()

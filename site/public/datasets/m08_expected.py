"""Work out every number the M08 (transform) lessons quote, and write m08-expected.json.

How to run it (Python 3.10 or newer, nothing to install):

    python m08_expected.py                      # writes m08-expected.json next to this file
    python m08_expected.py --out other.json     # writes somewhere else

It reads only the files next to it: the seed CSVs, the landing files and the
November week-1 increment .sql scripts. Same files in, same JSON out.

The definitions below are the spec for the SQL / PySpark reference cells:
they must compute the same numbers.
"""

import argparse
import csv
import json
from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

HERE = Path(__file__).resolve().parent
NOVEMBER = "2026-11-01"  # silver "as it stood on 31 October" keeps rows before this
LOOKBACK_DAYS = 7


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


# ---------- small helpers ----------

def duplicate_rows(rows):
    """Rows minus distinct rows (exact duplicates over every column)."""
    return len(rows) - len({tuple(r.values()) for r in rows})


def distinct_rows(rows):
    seen, kept = set(), []
    for r in rows:
        key = tuple(r.values())
        if key not in seen:
            seen.add(key)
            kept.append(r)
    return kept


def parse_date(text):
    """yyyy-MM-dd first, then dd/MM/yyyy; None if neither fits."""
    for fmt in ("%Y-%m-%d", "%d/%m/%Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            pass
    return None


def ddmm_dates(rows):
    return sum(1 for r in rows if "/" in r["valid_from"])


def money(amount):
    return str(amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def merge_counts(silver, bronze, key, ts_column, children=None, child_key=None, parent_column=None):
    """T6 MERGE: window = bronze rows with ts >= newest silver ts - 7 days.

    Returns (inserted, updated, child_inserted). A matched row counts as updated
    only if some value differs. Children (order lines / parcels) are merged for
    the parents in the window, matching on child_key.
    """
    newest = max(datetime.fromisoformat(r[ts_column]) for r in silver)
    start = newest - timedelta(days=LOOKBACK_DAYS)
    window = [r for r in bronze if datetime.fromisoformat(r[ts_column]) >= start]
    by_key = {key(r): r for r in silver}
    inserted = sum(1 for r in window if key(r) not in by_key)
    updated = sum(1 for r in window if key(r) in by_key and by_key[key(r)] != r)
    child_inserted = 0
    if children is not None:
        silver_children, bronze_children = children
        window_ids = {r[parent_column] for r in window}
        known = {child_key(c) for c in silver_children}
        child_inserted = sum(1 for c in bronze_children
                             if c[parent_column] in window_ids and child_key(c) not in known)
    return inserted, updated, child_inserted


# ---------- FreshMart ----------

def freshmart():
    root = HERE / "freshmart"
    stores = read_csv(root / "stores.csv")
    products = read_csv(root / "products.csv")
    customers = read_csv(root / "customers.csv")
    orders_oct = read_csv(root / "orders.csv")
    lines_oct = read_csv(root / "order_lines.csv")
    orders = orders_oct + read_sql_rows(root / "sql" / "increments" / "orders_2026-11-w1.sql")
    lines = lines_oct + read_sql_rows(root / "sql" / "increments" / "order_lines_2026-11-w1.sql")
    prices = read_landing_csvs(root / "landing" / "supplier_price_lists")
    promos = read_json(root / "landing" / "promotions" / "promotions_2026-11.json")

    # silver as of 31 October
    silver_orders = [o for o in orders if o["order_ts"] < NOVEMBER]
    silver_order_ids = {o["order_id"] for o in silver_orders}
    silver_lines = [l for l in lines if l["order_id"] in silver_order_ids]
    ins_orders, upd_orders, ins_lines = merge_counts(
        silver_orders, orders, key=lambda o: o["order_id"], ts_column="order_ts",
        children=(silver_lines, lines), child_key=lambda l: (l["order_id"], l["line_no"]),
        parent_column="order_id")

    # silver.supplier_prices: distinct, parse dates, keep cost_price > 0
    clean_prices = [p for p in distinct_rows(prices) if Decimal(p["cost_price"]) > 0]

    # silver.sales_lines: lines join orders, products, stores; left join customers
    # (a left join keeps every line, so customers never change the count)
    order_by_id = {o["order_id"]: o for o in orders}
    product_ids = {p["product_id"] for p in products}
    store_ids = {s["store_id"] for s in stores}
    customer_ids = {c["customer_id"] for c in customers}
    sales_lines = [l for l in lines
                   if l["order_id"] in order_by_id
                   and l["product_id"] in product_ids
                   and order_by_id[l["order_id"]]["store_id"] in store_ids]

    def order_date(o):
        return o["order_ts"][:10]

    def sales_on(day, store_id=None):
        total = Decimal("0")
        for l in sales_lines:
            o = order_by_id[l["order_id"]]
            if order_date(o) == day and (store_id is None or o["store_id"] == store_id):
                total += int(l["quantity"]) * Decimal(l["unit_price"])
        return money(total)

    promos_by_product = {}
    for p in promos:
        promos_by_product.setdefault(str(p["product_id"]), []).append(
            (date.fromisoformat(p["starts_on"]), date.fromisoformat(p["ends_on"])))
    promo_sales = {(l["product_id"], order_date(order_by_id[l["order_id"]]))
                   for l in sales_lines if l["product_id"] in promos_by_product}
    on_promotion = sum(1 for product_id, day in promo_sales
                       if any(s <= date.fromisoformat(day) <= e for s, e in promos_by_product[product_id]))

    return {
        "bronze": {
            "orders": len(orders),
            "order_lines": len(lines),
            "order_lines_without_november": len(lines_oct),
            "products": len(products),
            "stores": len(stores),
            "customers": len(customers),
            "supplier_price_lists": len(prices),
            "promotions": len(promos),
        },
        "profile": {
            "price_list_duplicate_rows": duplicate_rows(prices),
            "price_list_ddmm_dates": ddmm_dates(prices),
            "walk_in_orders_to_oct": sum(1 for o in silver_orders if o["customer_id"] == ""),
            "walk_in_orders": sum(1 for o in orders if o["customer_id"] == ""),
        },
        "silver": {
            "supplier_prices": len(clean_prices),
            "supplier_prices_null_dates": sum(1 for p in clean_prices if parse_date(p["valid_from"]) is None),
            "orders_to_oct": len(silver_orders),
            "order_lines_to_oct": len(silver_lines),
            "merge_orders_inserted": ins_orders,
            "merge_orders_updated": upd_orders,
            "merge_order_lines_inserted": ins_lines,
            "orders": len(orders),
            "order_lines": len(lines),
            "sales_lines": len(sales_lines),
            # M08-L11 check cell: lines per customer_type, and how many of them got a first_name
            "sales_lines_walk_in": sum(1 for l in sales_lines if order_by_id[l["order_id"]]["customer_id"] == ""),
            "sales_lines_walk_in_with_name": sum(1 for l in sales_lines
                                                 if order_by_id[l["order_id"]]["customer_id"] == ""
                                                 and order_by_id[l["order_id"]]["customer_id"] in customer_ids),
            "sales_lines_member": sum(1 for l in sales_lines if order_by_id[l["order_id"]]["customer_id"] != ""),
            "sales_lines_member_with_name": sum(1 for l in sales_lines
                                                if order_by_id[l["order_id"]]["customer_id"] in customer_ids),
            "promotions": len(promos),
            "promotions_with_product_name": sum(1 for p in promos if str(p["product_id"]) in {r["product_id"] for r in products}),
            "promotion_days": sum((date.fromisoformat(p["ends_on"]) - date.fromisoformat(p["starts_on"])).days + 1
                                  for p in promos),
        },
        "gold": {
            "daily_store_sales": len({(o["store_id"], order_date(o)) for o in orders}),
            "daily_store_sales_partitions": len({o["order_ts"][:7] for o in orders}),
            "store_7_2026_10_15_sales": sales_on("2026-10-15", store_id="7"),
            "all_stores_2026_10_15_sales": sales_on("2026-10-15"),
            "product_promo_sales": len(promo_sales),
            "product_promo_sales_on_promotion": on_promotion,
        },
    }


# ---------- SwiftShip ----------

def swiftship():
    root = HERE / "swiftship"
    depots = read_csv(root / "depots.csv")
    routes = read_csv(root / "routes.csv")
    customers = read_csv(root / "customers.csv")
    shipments_oct = read_csv(root / "shipments.csv")
    parcels_oct = read_csv(root / "parcels.csv")
    shipments = shipments_oct + read_sql_rows(root / "sql" / "increments" / "shipments_2026-11-w1.sql")
    parcels = parcels_oct + read_sql_rows(root / "sql" / "increments" / "parcels_2026-11-w1.sql")
    cards = read_landing_csvs(root / "landing" / "rate_cards")
    fuel = read_json(root / "landing" / "fuel_surcharges" / "fuel_surcharges_2026-11.json")

    silver_shipments = [s for s in shipments if s["booked_ts"] < NOVEMBER]
    silver_ids = {s["shipment_id"] for s in silver_shipments}
    silver_parcels = [p for p in parcels if p["shipment_id"] in silver_ids]
    ins_ship, upd_ship, ins_parcels = merge_counts(
        silver_shipments, shipments, key=lambda s: s["shipment_id"], ts_column="booked_ts",
        children=(silver_parcels, parcels), child_key=lambda p: p["parcel_id"],
        parent_column="shipment_id")

    clean_cards = [c for c in distinct_rows(cards) if Decimal(c["price_gbp"]) > 0]

    # silver.parcel_shipments: parcels join shipments, routes, depots (from depot); left join customers
    shipment_by_id = {s["shipment_id"]: s for s in shipments}
    route_by_id = {r["route_id"]: r for r in routes}
    depot_ids = {d["depot_id"] for d in depots}
    customer_ids = {c["customer_id"] for c in customers}
    parcel_shipments = []
    for p in parcels:
        s = shipment_by_id.get(p["shipment_id"])
        if s is None:
            continue
        r = route_by_id.get(s["route_id"])
        if r is None or r["from_depot_id"] not in depot_ids:
            continue
        parcel_shipments.append(p)

    def booked_date(s):
        return s["booked_ts"][:10]

    first_week = min(f["week_starting"] for f in fuel)
    return {
        "bronze": {
            "shipments": len(shipments),
            "parcels": len(parcels),
            "parcels_without_november": len(parcels_oct),
            "routes": len(routes),
            "depots": len(depots),
            "customers": len(customers),
            "rate_cards": len(cards),
            "fuel_surcharges": len(fuel),
        },
        "profile": {
            "rate_card_duplicate_rows": duplicate_rows(cards),
            "rate_card_ddmm_dates": ddmm_dates(cards),
            "not_delivered": sum(1 for s in shipments if s["delivered_ts"] == ""),
        },
        "silver": {
            "rate_cards": len(clean_cards),
            "rate_cards_null_dates": sum(1 for c in clean_cards if parse_date(c["valid_from"]) is None),
            "shipments_to_oct": len(silver_shipments),
            "parcels_to_oct": len(silver_parcels),
            "merge_shipments_inserted": ins_ship,
            "merge_shipments_updated": upd_ship,
            "merge_parcels_inserted": ins_parcels,
            "parcel_shipments": len(parcel_shipments),
            # M08-L11 check cell: parcels whose customer is missing from customers (left join gives no name)
            "parcel_shipments_without_name": sum(
                1 for p in parcel_shipments
                if shipment_by_id[p["shipment_id"]]["customer_id"] not in customer_ids),
            "fuel_surcharges": len(fuel),
            "fuel_surcharges_distinct_weeks": len({f["week_starting"] for f in fuel}),
            "surcharge_days": len(fuel) * 7,
        },
        "gold": {
            "daily_route_shipments": len({(s["route_id"], booked_date(s)) for s in shipments}),
            "daily_route_shipments_partitions": len({s["booked_ts"][:7] for s in shipments}),
            "route_4_2026_09_01_shipments": sum(1 for s in shipments
                                                if s["route_id"] == "4" and booked_date(s) == "2026-09-01"),
            "all_routes_2026_09_01_shipments": sum(1 for s in shipments if booked_date(s) == "2026-09-01"),
            "parcel_surcharges": len(parcel_shipments),
            "parcels_without_surcharge": sum(1 for p in parcel_shipments
                                             if booked_date(shipment_by_id[p["shipment_id"]]) < first_week),
        },
    }


def main():
    parser = argparse.ArgumentParser(description="Write the expected M08 numbers as JSON.")
    parser.add_argument("--out", default=str(HERE / "m08-expected.json"))
    args = parser.parse_args()
    data = {"freshmart": freshmart(), "swiftship": swiftship()}
    with open(args.out, "w", newline="\n", encoding="ascii") as f:
        f.write(json.dumps(data, indent=2) + "\n")
    print(f"Wrote {args.out}")


if __name__ == "__main__":
    main()

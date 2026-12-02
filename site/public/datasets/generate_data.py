"""Make the fictional seed data for FreshMart (grocery) and SwiftShip (parcels).

EVERYTHING HERE IS MADE UP. The companies, people, stores, prices and orders
are fictional and are not real data about anybody.

How to run it (Python 3.10 or newer, nothing to install):

    python generate_data.py                 # writes next to this file
    python generate_data.py --out my_folder # writes somewhere else

The same command always produces exactly the same files, because the random
numbers start from a fixed seed (20261116) and all dates are fixed in
2026-09-01 .. 2026-10-31. Nothing depends on today's date.

Rules for every file: plain ASCII text, one header row, no commas or quotes
inside a value, lines end with LF, an empty value means "none".

PLANTED QUIRKS (only in the landing files, on purpose, for the Silver cleaning
lessons). The data dictionaries copy this list:

  1. Every supplier price list (price_list_SUP-x_2026-11.csv) and every carrier
     rate card (rate_card_CAR-x_2026-11.csv) contains exactly 2 rows that are
     exact duplicates of other rows in the same file.
  2. In the same files, some valid_from values are written DD/MM/YYYY
     (for example 01/11/2026) while the rest are YYYY-MM-DD (2026-11-01).
     Both formats appear in every file.
"""

import argparse
import csv
import json
import random
from datetime import date, datetime, timedelta
from pathlib import Path

SEED = 20261116
PERIOD_START = date(2026, 9, 1)  # all orders and shipments are booked in this window
PERIOD_END = date(2026, 10, 31)

# Plain-English copy of the quirks above, so other tools can print it.
PLANTED_QUIRKS = [
    "Each supplier price list and carrier rate card has 2 exact duplicate rows.",
    "Some valid_from values are DD/MM/YYYY instead of YYYY-MM-DD in those files.",
]

FIRST_NAMES = [
    "Aisha", "Ben", "Chloe", "Dev", "Ella", "Farid", "Grace", "Hamza", "Isla", "Jack",
    "Kavya", "Liam", "Maya", "Noah", "Olivia", "Priya", "Quinn", "Ravi", "Sofia", "Tom",
    "Uma", "Victor", "Wendy", "Yusuf", "Zara", "Aaron", "Bella", "Callum", "Dana", "Evan",
]

# city -> region (FreshMart uses six regions)
FM_CITIES = {
    "Leeds": "North", "Manchester": "North", "Newcastle": "North", "Sheffield": "North",
    "Birmingham": "Midlands", "Nottingham": "Midlands", "Leicester": "Midlands",
    "Bristol": "South", "Southampton": "South", "Brighton": "South", "Exeter": "South",
    "London": "London", "Croydon": "London", "Ealing": "London",
    "Edinburgh": "Scotland", "Glasgow": "Scotland", "Aberdeen": "Scotland",
    "Cardiff": "Wales", "Swansea": "Wales", "Newport": "Wales",
}  # 20 cities x 2 stores each = 40 stores, covering all six regions
STORE_SUFFIXES = ["Central", "Market"]

# category -> (product names, low price, high price)
CATEGORIES = {
    "Fruit": (["Apples", "Bananas", "Grapes", "Oranges", "Pears", "Strawberries", "Blueberries", "Mango", "Pineapple", "Plums"], 0.8, 4.5),
    "Vegetables": (["Carrots", "Potatoes", "Onions", "Broccoli", "Spinach", "Peppers", "Tomatoes", "Cucumber", "Leeks", "Mushrooms"], 0.6, 3.2),
    "Dairy": (["Milk", "Butter", "Cheddar", "Yoghurt", "Cream", "Eggs", "Mozzarella", "Feta", "Cottage Cheese", "Kefir"], 0.9, 5.5),
    "Bakery": (["White Loaf", "Brown Loaf", "Bagels", "Croissants", "Baguette", "Muffins", "Rolls", "Sourdough", "Flatbread", "Scones"], 0.7, 4.0),
    "Drinks": (["Orange Juice", "Sparkling Water", "Cola", "Green Tea", "Coffee Beans", "Apple Juice", "Lemonade", "Oat Drink", "Ginger Beer", "Cold Brew"], 0.7, 6.5),
    "Household": (["Dish Soap", "Bin Bags", "Kitchen Roll", "Laundry Liquid", "Sponges", "Foil", "Bleach", "Light Bulbs", "Batteries", "Floor Cleaner"], 1.0, 8.5),
}
PRODUCT_SIZES = ["Small", "Large"]  # 6 categories x 10 names x 2 sizes = 120 products

SUPPLIERS = ["SUP-A", "SUP-B", "SUP-C"]
CARRIERS = ["CAR-A", "CAR-B", "CAR-C"]

# SwiftShip depots, one per city
SS_CITIES = ["Leeds", "Bristol", "Birmingham", "Manchester", "London", "Glasgow",
             "Cardiff", "Newcastle", "Nottingham", "Southampton", "Edinburgh", "Sheffield"]

SS_STATUS_WEIGHTS = {"delivered": 70, "in_transit": 12, "booked": 8, "failed": 10}


# ---------- small helpers ----------

def money(value):
    """Format a number as money with exactly 2 decimals."""
    return f"{value:.2f}"


def random_date(rng, first, last):
    """A random date between first and last (both included)."""
    return first + timedelta(days=rng.randint(0, (last - first).days))


def random_timestamp(rng, day, first_hour=7, last_hour=21):
    """A random time on the given day, as YYYY-MM-DDTHH:MM:SS."""
    moment = datetime(day.year, day.month, day.day, rng.randint(first_hour, last_hour),
                      rng.randint(0, 59), rng.randint(0, 59))
    return moment.isoformat(timespec="seconds")


def write_csv(path, header, rows):
    """Write a CSV with a header row and LF line endings."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="ascii") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(rows)


# Which columns hold numbers (written unquoted in the SQL). Everything else is text,
# dates or timestamps (written as N'...'). Decided per column, never per cell.
NUMERIC_COLUMNS = {
    "stores": {"store_id"},
    "products": {"product_id", "unit_price", "is_active"},
    "customers": {"customer_id"},
    "orders": {"order_id", "store_id", "customer_id"},
    "order_lines": {"order_id", "line_no", "product_id", "quantity", "unit_price"},
    "depots": {"depot_id"},
    "routes": {"route_id", "from_depot_id", "to_depot_id", "distance_km"},
    "shipments": {"shipment_id", "customer_id", "route_id"},
    "parcels": {"parcel_id", "shipment_id", "weight_kg", "length_cm", "width_cm", "height_cm"},
}
SQL_ROWS_PER_INSERT = 1000  # SQL Server allows at most 1,000 row values per INSERT


def sql_value(value, numeric):
    """One SQL literal: NULL for an empty value, bare number, or N'text' with ' doubled."""
    text = str(value)
    if text == "":
        return "NULL"
    if numeric:
        return text
    return "N'" + text.replace("'", "''") + "'"


def write_sql(path, table, header, rows):
    """Write dbo.<table> as INSERT statements (max 1,000 rows each), from the same rows as the CSV."""
    numeric = NUMERIC_COLUMNS[table]
    flags = [column in numeric for column in header]
    lines = [f"-- Generated by generate_data.py from {table}.csv. Do not edit by hand.", "SET NOCOUNT ON;", ""]
    for start in range(0, len(rows), SQL_ROWS_PER_INSERT):
        chunk = rows[start:start + SQL_ROWS_PER_INSERT]
        lines.append(f"INSERT INTO dbo.{table} ({', '.join(header)}) VALUES")
        for i, row in enumerate(chunk):
            values = ", ".join(sql_value(v, n) for v, n in zip(row, flags))
            lines.append(f"({values})" + ("," if i < len(chunk) - 1 else ";"))
        lines.append("")
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="ascii") as f:
        f.write("\n".join(lines))


def write_table(root, table, header, rows):
    """Write <table>.csv and sql/<table>.sql from the same rows."""
    write_csv(root / f"{table}.csv", header, rows)
    write_sql(root / "sql" / f"{table}.sql", table, header, rows)


def write_json(path, data):
    """Write JSON with 2-space indent and a final newline."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", newline="", encoding="ascii") as f:
        f.write(json.dumps(data, indent=2) + "\n")


def add_quirks(rng, rows, date_column):
    """Plant the two landing-file quirks (see the top of this file).

    rows are lists. Rows at every 4th position get their date rewritten as
    DD/MM/YYYY. Then 2 randomly chosen rows are copied (exact duplicates) and
    inserted at random places.
    """
    for i, row in enumerate(rows):
        if i % 4 == 3:
            y, m, d = row[date_column].split("-")
            row[date_column] = f"{d}/{m}/{y}"
    for source in rng.sample(range(len(rows)), 2):
        rows.insert(rng.randint(0, len(rows)), list(rows[source]))
    return rows


# ---------- FreshMart ----------

def make_stores(rng):
    """Two stores in each of the 20 cities = exactly 40 stores."""
    rows = []
    for city, region in FM_CITIES.items():
        for suffix in STORE_SUFFIXES:
            opened = random_date(rng, date(2012, 1, 1), date(2025, 12, 31))
            rows.append([len(rows) + 1, f"FreshMart {city} {suffix}", city, region, opened.isoformat()])
    return rows


def make_products(rng):
    rows = []
    product_id = 1
    for category, (names, low, high) in CATEGORIES.items():
        for name in names:
            for size in PRODUCT_SIZES:
                price = round(rng.uniform(low, high) * (1.0 if size == "Small" else 1.6), 2)
                is_active = 0 if rng.random() < 0.06 else 1  # a few discontinued products
                rows.append([product_id, f"{name} {size}", category, money(price), is_active])
                product_id += 1
    return rows


def make_fm_customers(rng):
    cities = list(FM_CITIES)
    tiers = ["None", "Silver", "Gold"]
    rows = []
    for customer_id in range(1, 501):
        tier = rng.choices(tiers, weights=[60, 28, 12])[0]
        joined = random_date(rng, date(2022, 1, 1), date(2026, 8, 31))
        rows.append([customer_id, rng.choice(FIRST_NAMES), rng.choice(cities), tier, joined.isoformat()])
    return rows


def make_orders_and_lines(rng, stores, products, customers):
    """Return (orders, order_lines). Orders are numbered in time order."""
    moments = []
    for _ in range(2000):
        day = random_date(rng, PERIOD_START, PERIOD_END)
        moments.append(random_timestamp(rng, day))
    moments.sort()

    orders, lines = [], []
    for order_id, moment in enumerate(moments, start=1):
        walk_in = rng.random() < 0.30  # 30% of shoppers have no customer record
        customer_id = "" if walk_in else rng.choice(customers)[0]
        payment = rng.choices(["card", "cash", "mobile"], weights=[55, 20, 25])[0]
        orders.append([order_id, rng.choice(stores)[0], customer_id, moment, payment])
        how_many = rng.choices([1, 2, 3, 4, 5], weights=[2, 3, 3, 1, 1])[0]
        for line_no, product in enumerate(rng.sample(products, how_many), start=1):
            quantity = rng.choices([1, 2, 3, 4], weights=[6, 3, 2, 1])[0]
            lines.append([order_id, line_no, product[0], quantity, product[3]])
    return orders, lines


def make_price_lists(rng, products):
    """One price list per supplier: 40 products each, then the quirks."""
    files = {}
    for supplier in SUPPLIERS:
        rows = []
        for product in rng.sample(products, 40):
            cost = round(float(product[3]) * rng.uniform(0.55, 0.8), 2)
            rows.append([supplier, product[0], money(cost), "2026-11-01"])
        files[f"price_list_{supplier}_2026-11.csv"] = add_quirks(rng, rows, 3)
    return files


def make_promotions(rng, products):
    promos = []
    for promotion_id, product in enumerate(rng.sample(products, 30), start=1):
        start = random_date(rng, date(2026, 11, 1), date(2026, 11, 20))
        end = start + timedelta(days=rng.randint(3, 10))
        promos.append({
            "promotion_id": promotion_id,
            "product_id": product[0],
            "discount_pct": rng.choice([5, 10, 15, 20, 25]),
            "starts_on": start.isoformat(),
            "ends_on": end.isoformat(),
        })
    return promos


def generate_freshmart(out):
    rng = random.Random(SEED)
    root = out / "freshmart"
    stores = make_stores(rng)
    products = make_products(rng)
    customers = make_fm_customers(rng)
    orders, lines = make_orders_and_lines(rng, stores, products, customers)

    write_table(root, "stores", ["store_id", "store_name", "city", "region", "opened_on"], stores)
    write_table(root, "products", ["product_id", "product_name", "category", "unit_price", "is_active"], products)
    write_table(root, "customers", ["customer_id", "first_name", "city", "loyalty_tier", "joined_on"], customers)
    write_table(root, "orders", ["order_id", "store_id", "customer_id", "order_ts", "payment_method"], orders)
    write_table(root, "order_lines", ["order_id", "line_no", "product_id", "quantity", "unit_price"], lines)

    for name, rows in make_price_lists(rng, products).items():
        write_csv(root / "landing" / "supplier_price_lists" / name,
                  ["supplier_code", "product_id", "cost_price", "valid_from"], rows)
    write_json(root / "landing" / "promotions" / "promotions_2026-11.json", make_promotions(rng, products))
    return stores, products, customers


# ---------- SwiftShip ----------

def make_depots(rng):
    rows = []
    for depot_id, city in enumerate(SS_CITIES, start=1):
        opened = random_date(rng, date(2010, 1, 1), date(2025, 12, 31))
        rows.append([depot_id, f"SwiftShip {city} Depot", city, opened.isoformat()])
    return rows


def make_routes(rng, depots):
    """30 different (from, to) pairs. A route never starts and ends at the same depot."""
    ids = [d[0] for d in depots]
    pairs = [(a, b) for a in ids for b in ids if a != b]
    rows = []
    for route_id, (a, b) in enumerate(rng.sample(pairs, 30), start=1):
        rows.append([route_id, a, b, rng.randint(40, 700)])
    return rows


def make_ss_customers(rng):
    rows = []
    for customer_id in range(1, 401):
        account = rng.choices(["personal", "business"], weights=[70, 30])[0]
        joined = random_date(rng, date(2022, 1, 1), date(2026, 8, 31))
        rows.append([customer_id, rng.choice(FIRST_NAMES), rng.choice(SS_CITIES), account, joined.isoformat()])
    return rows


def make_shipments_and_parcels(rng, customers, routes):
    statuses = list(SS_STATUS_WEIGHTS)
    weights = list(SS_STATUS_WEIGHTS.values())
    booked_times = sorted(random_timestamp(rng, random_date(rng, PERIOD_START, PERIOD_END), 8, 18)
                          for _ in range(1500))
    shipments, parcels = [], []
    parcel_id = 1
    for shipment_id, booked in enumerate(booked_times, start=1):
        booked_at = datetime.fromisoformat(booked)
        promised = booked_at.date() + timedelta(days=rng.randint(2, 5))
        status = rng.choices(statuses, weights=weights)[0]
        delivered = ""
        if status == "delivered":
            # usually on time, sometimes 1-3 days late
            late_days = rng.choices([0, 1, 2, 3], weights=[75, 14, 8, 3])[0]
            arrival = promised - timedelta(days=rng.randint(0, 1)) + timedelta(days=late_days)
            delivered = random_timestamp(rng, max(arrival, booked_at.date() + timedelta(days=1)), 8, 19)
        shipments.append([shipment_id, rng.choice(customers)[0], rng.choice(routes)[0],
                          booked, promised.isoformat(), delivered, status])
        for _ in range(rng.choices([1, 2, 3], weights=[4, 4, 1])[0]):
            weight = round(rng.uniform(0.2, 25.0), 1)
            parcels.append([parcel_id, shipment_id, f"{weight:.1f}", rng.randint(10, 80),
                            rng.randint(10, 60), rng.randint(5, 50)])
            parcel_id += 1
    return shipments, parcels


def make_rate_cards(rng):
    """One rate card per carrier: 12 weight bands, then the quirks."""
    bands = [1, 2, 3, 5, 7, 10, 15, 20, 25, 30, 40, 50]
    files = {}
    for carrier in CARRIERS:
        base = rng.uniform(3.0, 4.5)
        rows = []
        for i, max_weight in enumerate(bands):
            price = round(base + max_weight * rng.uniform(0.35, 0.55), 2)
            valid_from = "2026-11-01" if i < 8 else "2026-11-15"
            rows.append([carrier, max_weight, money(price), valid_from])
        files[f"rate_card_{carrier}_2026-11.csv"] = add_quirks(rng, rows, 3)
    return files


def make_fuel_surcharges(rng):
    """Nine weekly surcharges, each week starting on a Monday."""
    monday = PERIOD_START + timedelta(days=(7 - PERIOD_START.weekday()) % 7)
    return [{"week_starting": (monday + timedelta(weeks=i)).isoformat(),
             "surcharge_pct": round(rng.uniform(3.0, 9.0), 1)} for i in range(9)]


def generate_swiftship(out):
    rng = random.Random(SEED + 1)  # a different stream, so FreshMart changes never move SwiftShip
    root = out / "swiftship"
    depots = make_depots(rng)
    routes = make_routes(rng, depots)
    customers = make_ss_customers(rng)
    shipments, parcels = make_shipments_and_parcels(rng, customers, routes)

    write_table(root, "depots", ["depot_id", "depot_name", "city", "opened_on"], depots)
    write_table(root, "routes", ["route_id", "from_depot_id", "to_depot_id", "distance_km"], routes)
    write_table(root, "customers", ["customer_id", "first_name", "city", "account_type", "joined_on"], customers)
    write_table(root, "shipments", ["shipment_id", "customer_id", "route_id", "booked_ts",
                                       "promised_date", "delivered_ts", "status"], shipments)
    write_table(root, "parcels", ["parcel_id", "shipment_id", "weight_kg", "length_cm",
                                     "width_cm", "height_cm"], parcels)

    for name, rows in make_rate_cards(rng).items():
        write_csv(root / "landing" / "rate_cards" / name,
                  ["carrier_code", "max_weight_kg", "price_gbp", "valid_from"], rows)
    write_json(root / "landing" / "fuel_surcharges" / "fuel_surcharges_2026-11.json", make_fuel_surcharges(rng))
    return customers, routes, parcels, depots


# ---------- November week-1 increment (for the M07 incremental load) ----------

INC_START = date(2026, 11, 1)
INC_END = date(2026, 11, 7)
INC_SUFFIX = "2026-11-w1"
INC_ORDERS = 200
INC_SHIPMENTS = 150
INC_STATUS_WEIGHTS = {"booked": 35, "in_transit": 40, "delivered": 20, "failed": 5}


def make_fm_increment(rng, stores, products, customers):
    """New orders 2001.. and their lines, all in 2026-11-01 .. 2026-11-07."""
    moments = sorted(random_timestamp(rng, random_date(rng, INC_START, INC_END)) for _ in range(INC_ORDERS))
    orders, lines = [], []
    for order_id, moment in enumerate(moments, start=2001):
        walk_in = rng.random() < 0.30
        customer_id = "" if walk_in else rng.choice(customers)[0]
        payment = rng.choices(["card", "cash", "mobile"], weights=[55, 20, 25])[0]
        orders.append([order_id, rng.choice(stores)[0], customer_id, moment, payment])
        how_many = rng.choices([1, 2, 3, 4, 5], weights=[2, 3, 3, 1, 1])[0]
        for line_no, product in enumerate(rng.sample(products, how_many), start=1):
            quantity = rng.choices([1, 2, 3, 4], weights=[6, 3, 2, 1])[0]
            lines.append([order_id, line_no, product[0], quantity, product[3]])
    return orders, lines


def make_ss_increment(rng, customers, routes):
    """New shipments 1501.. and their parcels. Booked and delivered inside the same week."""
    statuses = list(INC_STATUS_WEIGHTS)
    weights = list(INC_STATUS_WEIGHTS.values())
    booked_times = sorted(random_timestamp(rng, random_date(rng, INC_START, INC_END), 8, 18)
                          for _ in range(INC_SHIPMENTS))
    shipments, parcels = [], []
    parcel_id = 1  # the caller shifts these to continue after the existing parcel ids
    for shipment_id, booked in enumerate(booked_times, start=1501):
        booked_at = datetime.fromisoformat(booked)
        promised = booked_at.date() + timedelta(days=rng.randint(2, 5))
        status = rng.choices(statuses, weights=weights)[0]
        delivered = ""
        if status == "delivered":
            if booked_at.date() >= INC_END:
                status = "in_transit"  # booked on the last day: cannot be delivered inside the week
            else:
                day = random_date(rng, booked_at.date() + timedelta(days=1), INC_END)
                delivered = random_timestamp(rng, day, 8, 19)
        shipments.append([shipment_id, rng.choice(customers)[0], rng.choice(routes)[0],
                          booked, promised.isoformat(), delivered, status])
        for _ in range(rng.choices([1, 2, 3], weights=[4, 4, 1])[0]):
            weight = round(rng.uniform(0.2, 25.0), 1)
            parcels.append([parcel_id, shipment_id, f"{weight:.1f}", rng.randint(10, 80),
                            rng.randint(10, 60), rng.randint(5, 50)])
            parcel_id += 1
    return shipments, parcels


def generate_increments(out, fm, ss, existing_parcels):
    """Write the week-1 increment scripts and increments.json. Own random stream, so
    no existing file changes."""
    rng = random.Random(SEED + 2)
    fm_orders, fm_lines = make_fm_increment(rng, *fm)
    ss_shipments, ss_parcels = make_ss_increment(rng, *ss)
    offset = len(existing_parcels)
    for row in ss_parcels:
        row[0] += offset  # parcel ids continue after the existing ones
    fm_header = {"orders": ["order_id", "store_id", "customer_id", "order_ts", "payment_method"],
                 "order_lines": ["order_id", "line_no", "product_id", "quantity", "unit_price"]}
    ss_header = {"shipments": ["shipment_id", "customer_id", "route_id", "booked_ts",
                                "promised_date", "delivered_ts", "status"],
                 "parcels": ["parcel_id", "shipment_id", "weight_kg", "length_cm", "width_cm", "height_cm"]}
    for company, header, data in (
        ("freshmart", fm_header, {"orders": fm_orders, "order_lines": fm_lines}),
        ("swiftship", ss_header, {"shipments": ss_shipments, "parcels": ss_parcels}),
    ):
        for table, rows in data.items():
            write_sql(out / company / "sql" / "increments" / f"{table}_{INC_SUFFIX}.sql", table, header[table], rows)
    write_json(out / "increments.json", {
        "freshmart": {"orders": len(fm_orders), "order_lines": len(fm_lines)},
        "swiftship": {"shipments": len(ss_shipments), "parcels": len(ss_parcels)},
    })


# ---------- M09 reference data (hierarchies and many-to-many bridges) ----------

# W8: exactly these rows. The parent of the root is empty (NULL).
PRODUCT_CATEGORIES = [
    (1, "All products", ""), (2, "Fresh food", 1), (3, "Cupboard", 1), (4, "Home", 1),
    (5, "Produce", 2), (6, "Chilled", 2), (7, "Fruit", 5), (8, "Vegetables", 5),
    (9, "Dairy", 6), (10, "Bakery", 2), (11, "Drinks", 3), (12, "Household", 4),
]

NETWORK_AREAS = [
    (1, "UK network", ""), (2, "England", 1), (3, "Scotland", 1), (4, "Wales", 1),
    (5, "North England", 2), (6, "Midlands", 2), (7, "South England", 2),
    (8, "Leeds", 5), (9, "Manchester", 5), (10, "Newcastle", 5), (11, "Sheffield", 5),
    (12, "Birmingham", 6), (13, "Nottingham", 6),
    (14, "Bristol", 7), (15, "London", 7), (16, "Southampton", 7),
    (17, "Glasgow", 3), (18, "Edinburgh", 3), (19, "Cardiff", 4),
]

# A range is a themed set of products (the Small size of each named product).
# Six products sit in two ranges on purpose: Bananas, Orange Juice, Apples,
# Yoghurt, Eggs and Milk. That is what makes a bridge table necessary.
PRODUCT_RANGES = [
    (1, "Breakfast", ["Milk", "Eggs", "Yoghurt", "Bagels", "Croissants", "Bananas", "Orange Juice"]),
    (2, "Lunchbox", ["Apples", "Bananas", "Rolls", "Cheddar", "Cucumber", "Apple Juice", "Orange Juice"]),
    (3, "Healthy choice", ["Apples", "Spinach", "Broccoli", "Yoghurt", "Blueberries", "Oat Drink", "Carrots"]),
    (4, "Baking", ["Butter", "Eggs", "Milk", "Cream", "Foil", "Muffins"]),
    (5, "Cleaning", ["Dish Soap", "Bin Bags", "Kitchen Roll", "Laundry Liquid", "Sponges", "Bleach", "Floor Cleaner"]),
]

ROUTE_GROUPS = [(1, "Night trunk"), (2, "Scotland link"), (3, "Coastal"), (4, "Express corridor")]


def route_group_members(depots, routes):
    """Deterministic rules (no random numbers), so the groups follow the routes.

    Night trunk: 350 km or more. Scotland link: starts or ends in Glasgow or Edinburgh.
    Coastal: starts or ends in Bristol or Southampton.
    Express corridor: starts or ends in London, or is under 120 km.
    """
    city = {d[0]: d[2] for d in depots}
    members = []
    for route_id, a, b, km in routes:
        ends = {city[a], city[b]}
        if km >= 350:
            members.append([1, route_id])
        if ends & {"Glasgow", "Edinburgh"}:
            members.append([2, route_id])
        if ends & {"Bristol", "Southampton"}:
            members.append([3, route_id])
        if "London" in ends or km < 120:
            members.append([4, route_id])
    return sorted(members)


def generate_reference(out, products, depots, routes):
    """Six small reference tables, written as CSV only (the lessons load them through the
    source database project, not through generated INSERT scripts)."""
    fm, ss = out / "freshmart", out / "swiftship"
    write_csv(fm / "product_categories.csv", ["category_id", "category_name", "parent_category_id"],
              [list(r) for r in PRODUCT_CATEGORIES])
    write_csv(fm / "product_ranges.csv", ["range_id", "range_name"], [[r[0], r[1]] for r in PRODUCT_RANGES])
    by_name = {p[1]: p[0] for p in products}
    members = [[r[0], by_name[f"{base} Small"]] for r in PRODUCT_RANGES for base in r[2]]
    write_csv(fm / "product_range_members.csv", ["range_id", "product_id"], sorted(members))
    write_csv(ss / "network_areas.csv", ["area_id", "area_name", "parent_area_id"], [list(r) for r in NETWORK_AREAS])
    write_csv(ss / "route_groups.csv", ["group_id", "group_name"], [list(r) for r in ROUTE_GROUPS])
    write_csv(ss / "route_group_members.csv", ["group_id", "route_id"], route_group_members(depots, routes))


# ---------- December changes (M09 slowly changing dimensions) ----------

# Spelling fixes: the one customer who also gets a first_name correction has a name from this list.
NAME_FIXES = {"Aisha": "Aaisha", "Kavya": "Kavia", "Sofia": "Sophia", "Quinn": "Quin", "Wendy": "Wendi",
              "Zara": "Zarah", "Yusuf": "Yousuf", "Hamza": "Hamzah", "Farid": "Fareed", "Dana": "Daina"}
DEC_SUFFIX = "2026-12-changes"


def update_line(table, column, value, key_column, key):
    return f"UPDATE dbo.{table} SET {column} = N'{value}' WHERE {key_column} = {key};"


def december_script(rng, customers, type2_column, type2_values, cities, rename):
    """6 customers change type2_column (the first one also gets a name fix), 2 other customers
    move city, and one row of another table is renamed. Every statement sets a fixed value for
    one key, so running the script twice changes nothing more."""
    type2_index = 3  # loyalty_tier / account_type is the 4th column in both customers tables
    example = rng.choice([c for c in customers if c[1] in NAME_FIXES])
    others = rng.sample([c for c in customers if c[0] != example[0]], 7)
    lines = ["-- December changes (made by generate_data.py). Safe to run twice: every statement sets a fixed value.", ""]
    for c in [example] + others[:5]:
        new = rng.choice([v for v in type2_values if v != c[type2_index]])
        lines.append(update_line("customers", type2_column, new, "customer_id", c[0]))
    lines.append("")
    for c in others[5:]:
        new = rng.choice([x for x in cities if x != c[2]])
        lines.append(update_line("customers", "city", new, "customer_id", c[0]))
    lines.append("")
    lines.append(update_line("customers", "first_name", NAME_FIXES[example[1]], "customer_id", example[0]))
    lines.append("")
    table, column, key_column, key, new_name = rename
    lines.append(update_line(table, column, new_name, key_column, key))
    return "\n".join(lines) + "\n"


def generate_december_changes(out, fm, ss):
    """fm = (stores, products, customers), ss = (customers, depots). Own random stream."""
    rng = random.Random(SEED + 3)
    stores, _, fm_customers = fm
    ss_customers, depots = ss
    store = rng.choice(stores)
    fm_text = december_script(rng, fm_customers, "loyalty_tier", ["None", "Silver", "Gold"], list(FM_CITIES),
                              ("stores", "store_name", "store_id", store[0], store[1] + " Plus"))
    depot = rng.choice(depots)
    ss_text = december_script(rng, ss_customers, "account_type", ["personal", "business"], SS_CITIES,
                              ("depots", "depot_name", "depot_id", depot[0], depot[1].replace(" Depot", " Hub")))
    for company, text in (("freshmart", fm_text), ("swiftship", ss_text)):
        path = out / company / "sql" / "increments" / f"customers_{DEC_SUFFIX}.sql"
        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, "w", newline="", encoding="ascii") as f:
            f.write(text)


def main():
    parser = argparse.ArgumentParser(description="Generate the fictional FreshMart and SwiftShip data.")
    parser.add_argument("--out", default=str(Path(__file__).resolve().parent),
                        help="folder to write into (default: the folder this script is in)")
    out = Path(parser.parse_args().out)
    fm = generate_freshmart(out)
    customers, routes, parcels, depots = generate_swiftship(out)
    generate_increments(out, fm, (customers, routes), parcels)
    generate_reference(out, fm[1], depots, routes)
    generate_december_changes(out, fm, (customers, depots))
    print(f"Wrote FreshMart and SwiftShip data into {out}")


if __name__ == "__main__":
    main()

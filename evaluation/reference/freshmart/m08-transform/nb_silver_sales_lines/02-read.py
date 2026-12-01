# Read the five silver tables we join
lines = spark.read.table("silver.order_lines")
orders = spark.read.table("silver.orders")
products = spark.read.table("silver.products")
stores = spark.read.table("silver.stores")
customers = spark.read.table("silver.customers")
lines.count()

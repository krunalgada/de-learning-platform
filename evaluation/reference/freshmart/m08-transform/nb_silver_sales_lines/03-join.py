# Inner joins: every line has an order, a product and a store.
# Left join for customers: walk-in orders have no customer, and we keep them.
sales_lines = (
    lines.alias("l")
    .join(orders.alias("o"), F.col("l.order_id") == F.col("o.order_id"), "inner")
    .join(products.alias("p"), F.col("l.product_id") == F.col("p.product_id"), "inner")
    .join(stores.alias("s"), F.col("o.store_id") == F.col("s.store_id"), "inner")
    .join(customers.alias("c"), F.col("o.customer_id") == F.col("c.customer_id"), "left")
    .select(
        F.col("l.order_id").cast("int").alias("order_id"),
        F.col("l.line_no").cast("int").alias("line_no"),
        F.col("o.order_ts").cast("timestamp").alias("order_ts"),
        F.to_date(F.col("o.order_ts").cast("timestamp")).alias("order_date"),
        F.col("o.store_id").cast("int").alias("store_id"),
        F.col("s.store_name").cast("string").alias("store_name"),
        F.col("s.region").cast("string").alias("region"),
        F.col("o.customer_id").cast("int").alias("customer_id"),
        F.col("o.customer_type").cast("string").alias("customer_type"),
        F.col("c.first_name").cast("string").alias("first_name"),
        F.col("c.loyalty_tier").cast("string").alias("loyalty_tier"),
        F.col("l.product_id").cast("int").alias("product_id"),
        F.col("p.product_name").cast("string").alias("product_name"),
        F.col("p.category").cast("string").alias("category"),
        F.col("l.quantity").cast("int").alias("quantity"),
        F.col("l.unit_price").cast("decimal(10,2)").alias("unit_price"),
    )
    # Enrich: the money for each line
    .withColumn("line_amount", (F.col("quantity") * F.col("unit_price")).cast("decimal(10,2)"))
)

# Give every column its real type, then add the money for the line
sales = raw.select(
    F.col("event_id").cast("string").alias("event_id"),
    F.col("run_id").cast("string").alias("run_id"),
    F.col("basket_id").cast("string").alias("basket_id"),
    F.col("store_id").cast("int").alias("store_id"),
    F.col("product_id").cast("int").alias("product_id"),
    F.col("quantity").cast("int").alias("quantity"),
    F.col("unit_price").cast("decimal(10,2)").alias("unit_price"),
    F.col("till_ts").cast("timestamp").alias("till_ts"),
    F.col("sent_ts").cast("timestamp").alias("sent_ts"),
).withColumn("line_amount", (F.col("quantity") * F.col("unit_price")).cast("decimal(12,2)"))

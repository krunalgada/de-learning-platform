# One row per store per day: total sales and number of orders
sales = spark.read.table("silver.sales_lines")
daily = (
    sales.groupBy("store_id", "store_name", "region", "order_date")
    .agg(
        F.sum("line_amount").cast("decimal(12,2)").alias("sales_amount"),
        F.countDistinct("order_id").alias("orders"),
    )
    # The month, for example 2026-10, decides the folder each row is stored in
    .withColumn("order_month", F.date_format("order_date", "yyyy-MM"))
)

# Daily sales of every product that has a promotion
sales = spark.read.table("silver.sales_lines")
promo_products = promotion_days.select("product_id").distinct()
daily_product_sales = (
    sales.join(promo_products, "product_id", "inner")
    .groupBy("product_id", "product_name", "order_date")
    .agg(
        F.sum("quantity").cast("int").alias("quantity"),
        F.sum("line_amount").cast("decimal(12,2)").alias("sales_amount"),
    )
)

# Left join the promotion days: a sale on a promotion day is on_promotion
on_promotion_days = (
    promotion_days.select("product_id", F.col("promo_date").alias("order_date"))
    .distinct()
    .withColumn("on_promotion", F.lit(True))
)
product_promo_sales = (
    daily_product_sales.join(on_promotion_days, ["product_id", "order_date"], "left")
    .withColumn("on_promotion", F.coalesce(F.col("on_promotion"), F.lit(False)))
)

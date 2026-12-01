# Turn each promotion into one row per day it runs, from starts_on to ends_on
promotions = spark.read.table("silver.promotions")
promotion_days = promotions.select(
    F.col("promotion_id").cast("int").alias("promotion_id"),
    F.col("product_id").cast("int").alias("product_id"),
    F.col("discount_pct").cast("int").alias("discount_pct"),
    F.explode(
        F.sequence(F.col("starts_on").cast("date"), F.col("ends_on").cast("date"))
    ).alias("promo_date"),
)

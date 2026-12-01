# Overwrite, then count the days
promotion_days.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable("silver.promotion_days")
display(spark.sql("SELECT COUNT(*) AS promotion_days FROM silver.promotion_days"))

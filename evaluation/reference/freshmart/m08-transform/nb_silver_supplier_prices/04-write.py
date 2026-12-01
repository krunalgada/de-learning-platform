# Overwrite the silver table, so a rerun gives the same rows, then count them
prices.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable("silver.supplier_prices")
display(spark.sql("SELECT COUNT(*) AS supplier_prices FROM silver.supplier_prices"))

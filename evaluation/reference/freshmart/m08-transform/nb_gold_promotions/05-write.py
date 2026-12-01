# Overwrite, then count the rows
product_promo_sales.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable("gold.product_promo_sales")
display(spark.sql("SELECT COUNT(*) AS product_promo_sales FROM gold.product_promo_sales"))

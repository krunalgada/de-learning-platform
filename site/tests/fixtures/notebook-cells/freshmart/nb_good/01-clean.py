from pyspark.sql import functions as F

# Read bronze, keep one copy of each row, write silver
prices = spark.read.table("bronze.supplier_price_lists").dropDuplicates()
prices.write.mode("overwrite").saveAsTable("silver.supplier_prices")
display(spark.sql("SELECT COUNT(*) AS supplier_prices FROM silver.supplier_prices"))

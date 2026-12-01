# Overwrite, so a rerun gives the same rows, then count them
sales_lines.write.mode("overwrite").option("overwriteSchema", "true").saveAsTable("silver.sales_lines")
display(spark.sql("SELECT COUNT(*) AS sales_lines FROM silver.sales_lines"))

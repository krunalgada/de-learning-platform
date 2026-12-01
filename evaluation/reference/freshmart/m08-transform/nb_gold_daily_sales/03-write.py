# Overwrite, one folder per order_month, then count the rows
(
    daily.write.mode("overwrite")
    .option("overwriteSchema", "true")
    .partitionBy("order_month")
    .saveAsTable("gold.daily_store_sales")
)
display(spark.sql("SELECT COUNT(*) AS daily_rows FROM gold.daily_store_sales"))

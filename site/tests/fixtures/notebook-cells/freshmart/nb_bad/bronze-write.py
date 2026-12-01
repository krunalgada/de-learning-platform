df = spark.read.table("silver.orders")
df.write.mode("overwrite").saveAsTable("bronze.orders")

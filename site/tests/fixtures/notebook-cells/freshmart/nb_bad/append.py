df = spark.read.table("bronze.orders")
df.write.mode("append").saveAsTable("silver.orders")

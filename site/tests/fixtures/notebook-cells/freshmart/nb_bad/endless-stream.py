q = (sales.writeStream
    .outputMode("append")
    .option("checkpointLocation", "Files/checkpoints/till_sales_live")
    .toTable("silver.till_sales_live"))
q.awaitTermination()

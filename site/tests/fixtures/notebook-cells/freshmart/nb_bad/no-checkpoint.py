q = (sales.writeStream
    .outputMode("append")
    .trigger(availableNow=True)
    .toTable("silver.till_sales_live"))
q.awaitTermination()

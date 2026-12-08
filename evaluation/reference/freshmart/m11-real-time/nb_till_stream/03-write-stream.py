# Add the new rows to silver, remember how far we got, then stop
query = (
    sales.writeStream
    .outputMode("append")
    .option("checkpointLocation", "Files/checkpoints/till_sales_live")
    .trigger(availableNow=True)
    .toTable("silver.till_sales_live")
)
query.awaitTermination()

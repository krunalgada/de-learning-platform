# Count the order lines the same way
spark.read.table("bronze.order_lines").count()

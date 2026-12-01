from datetime import timedelta

from pyspark.sql import functions as F

# Newest order already in silver (1900-01-01 when silver is still empty)
newest = spark.sql(
    "SELECT COALESCE(MAX(order_ts), TIMESTAMP '1900-01-01') AS newest FROM silver.orders"
).first()["newest"]

# The window starts lookback_days before it
window_start = newest - timedelta(days=lookback_days)
print("Window starts at", window_start)

# Bronze orders inside the window, as a view the next %%sql cells can read
orders_window = spark.read.table("bronze.orders").filter(
    F.col("order_ts").cast("timestamp") >= F.lit(window_start)
)
orders_window.createOrReplaceTempView("orders_window")
orders_window.count()

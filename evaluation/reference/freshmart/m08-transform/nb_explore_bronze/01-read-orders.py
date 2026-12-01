from pyspark.sql import functions as F

# Read the bronze orders table into a DataFrame, then count its rows
df = spark.read.table("bronze.orders")
df.count()

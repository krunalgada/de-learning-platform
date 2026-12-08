from pyspark.sql import functions as F

# Read the bronze table as a stream: only rows not processed before
raw = spark.readStream.table("bronze.till_events")

# Read the raw price lists from bronze (bronze is never changed)
raw = spark.read.table("bronze.supplier_price_lists")
raw.count()

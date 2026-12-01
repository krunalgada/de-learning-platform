# Rows that are exact copies of another row: all rows minus distinct rows
prices = spark.read.table("bronze.supplier_price_lists")
prices.count() - prices.dropDuplicates().count()

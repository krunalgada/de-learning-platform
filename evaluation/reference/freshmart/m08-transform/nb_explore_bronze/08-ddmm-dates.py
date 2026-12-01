# Dates written as DD/MM/YYYY contain a "/"; yyyy-MM-dd dates do not
prices.filter(F.col("valid_from").cast("string").contains("/")).count()

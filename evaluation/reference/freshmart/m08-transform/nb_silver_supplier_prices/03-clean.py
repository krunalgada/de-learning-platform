# 1. Drop exact duplicate rows
# 2. Read valid_from in either date format (yyyy-MM-dd or dd/MM/yyyy)
# 3. Give every column its real type
# 4. Keep only prices above zero
valid_from = F.col("valid_from").cast("string")
prices = (
    raw.dropDuplicates()
    .select(
        F.col("supplier_code").cast("string").alias("supplier_code"),
        F.col("product_id").cast("int").alias("product_id"),
        F.col("cost_price").cast("decimal(10,2)").alias("cost_price"),
        F.coalesce(
            F.to_date(valid_from, "yyyy-MM-dd"),
            F.to_date(valid_from, "dd/MM/yyyy"),
        ).alias("valid_from"),
    )
    .filter(F.col("cost_price") > 0)
)

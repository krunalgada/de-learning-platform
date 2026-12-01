%%sql
-- Every date was read: this must be 0
SELECT COUNT(*) AS null_valid_from FROM silver.supplier_prices WHERE valid_from IS NULL;

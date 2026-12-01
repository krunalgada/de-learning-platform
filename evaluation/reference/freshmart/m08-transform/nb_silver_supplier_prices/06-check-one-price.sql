%%sql
-- Each supplier and product appears once: this must return no rows
SELECT supplier_code, product_id, COUNT(*) AS copies
FROM silver.supplier_prices
GROUP BY supplier_code, product_id
HAVING COUNT(*) > 1;

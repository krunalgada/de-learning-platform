%%sql
SELECT COUNT(*) AS events, SUM(line_amount) AS sales_amount
FROM silver.till_sales_live
WHERE run_id = 'M11-L10'

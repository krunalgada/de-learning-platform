-- M13-L08 checks. Read only. Run each one as the account named above it.
-- Work user: all the rows (the number matches the silver table).
-- Test user (private window): only the stores of the test region.
SELECT COUNT(*) AS fact_rows_i_can_see
FROM fact.sales;

SELECT st.region, COUNT(*) AS fact_rows
FROM fact.sales AS f
INNER JOIN dim.store AS st ON st.store_key = f.store_key
GROUP BY st.region
ORDER BY st.region;

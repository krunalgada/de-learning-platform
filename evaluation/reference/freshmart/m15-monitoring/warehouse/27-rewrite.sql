-- 27-rewrite.sql: the same answer (sales per store in the North region) written two ways.
-- The labels let you compare the two runs in query insights. Run each query on its own.

-- Wider: goes through the whole report view, which joins five tables, then filters
SELECT v.store_name, SUM(v.line_amount) AS sales_amount
FROM rpt.v_sales AS v
WHERE v.region = 'North'
GROUP BY v.store_name
OPTION (LABEL = 'm15-27-wide');

-- Narrower: keeps only the North stores first, then joins just the fact table to them
SELECT st.store_name, SUM(f.line_amount) AS sales_amount
FROM (SELECT store_key, store_name FROM dim.store WHERE region = 'North') AS st
INNER JOIN fact.sales AS f ON f.store_key = st.store_key
GROUP BY st.store_name
OPTION (LABEL = 'm15-27-narrow');

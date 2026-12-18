-- 26-labelled-queries.sql: two report queries, each with a label so you can find them later in query insights.
-- Run each one on its own.
SELECT region, SUM(line_amount) AS sales_amount
FROM rpt.v_sales
GROUP BY region
OPTION (LABEL = 'm15-sales-by-region');

SELECT category, SUM(line_amount) AS sales_amount
FROM rpt.v_sales
GROUP BY category
OPTION (LABEL = 'm15-sales-by-category');

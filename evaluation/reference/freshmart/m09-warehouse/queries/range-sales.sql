-- Sales by range, through the bridge. A product in two ranges is counted once in each range.
SELECT
    r.range_name,
    SUM(f.line_amount) AS sales_amount
FROM fact.sales AS f
INNER JOIN dim.product_range_bridge AS b ON b.product_key = f.product_key
INNER JOIN dim.product_range AS r ON r.range_key = b.range_key
GROUP BY r.range_name
ORDER BY r.range_name;

-- The double count: adding the range totals gives more than the real sales of those products.
WITH by_range AS
(
    SELECT
        r.range_name,
        SUM(f.line_amount) AS sales_amount
    FROM fact.sales AS f
    INNER JOIN dim.product_range_bridge AS b ON b.product_key = f.product_key
    INNER JOIN dim.product_range AS r ON r.range_key = b.range_key
    GROUP BY r.range_name
)
SELECT
    SUM(sales_amount) AS sum_of_range_sales,
    (
        SELECT SUM(f.line_amount)
        FROM fact.sales AS f
        WHERE EXISTS (SELECT 1 FROM dim.product_range_bridge AS b WHERE b.product_key = f.product_key)
    ) AS sales_in_any_range
FROM by_range;

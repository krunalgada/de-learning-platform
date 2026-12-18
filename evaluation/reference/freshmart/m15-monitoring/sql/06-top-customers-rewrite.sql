-- 06-top-customers-rewrite.sql: the same report as dbo.usp_top_customers_by_region, written with one JOIN and one GROUP BY.
-- It runs as a plain query, so nothing in the database changes. The two DECLARE lines stand in for the procedure's parameters.
DECLARE @region nvarchar(20) = N'North';
DECLARE @top_n  int = 5;

SELECT TOP (@top_n)
    c.customer_id,
    c.first_name,
    SUM(dbo.fn_line_total(l.quantity, l.unit_price)) AS total_spent
FROM dbo.customers AS c
JOIN dbo.orders AS o ON o.customer_id = c.customer_id
JOIN dbo.order_lines AS l ON l.order_id = o.order_id
JOIN dbo.stores AS s ON s.store_id = o.store_id
WHERE s.region = @region
GROUP BY c.customer_id, c.first_name
ORDER BY total_spent DESC, c.customer_id;

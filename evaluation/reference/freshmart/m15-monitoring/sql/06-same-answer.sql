-- 06-same-answer.sql: prove the rewrite returns the same rows as the procedure.
-- Both results go into table variables (they vanish when the query ends), then EXCEPT shows rows that are in one and not the other.
-- You want 0 rows from each of the two last SELECTs.
DECLARE @region nvarchar(20) = N'North';
DECLARE @top_n  int = 5;

DECLARE @old TABLE (customer_id int, first_name nvarchar(50), total_spent decimal(12, 2));
DECLARE @new TABLE (customer_id int, first_name nvarchar(50), total_spent decimal(12, 2));

-- The procedure as it stands today
INSERT INTO @old
EXEC dbo.usp_top_customers_by_region @region = @region, @top_n = @top_n;

-- The rewrite, as a plain query
INSERT INTO @new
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

SELECT COUNT(*) AS rows_in_old FROM @old;
SELECT COUNT(*) AS rows_in_new FROM @new;

-- Rows only the procedure returns (want 0)
SELECT customer_id, first_name, total_spent FROM @old
EXCEPT
SELECT customer_id, first_name, total_spent FROM @new;

-- Rows only the rewrite returns (want 0)
SELECT customer_id, first_name, total_spent FROM @new
EXCEPT
SELECT customer_id, first_name, total_spent FROM @old;

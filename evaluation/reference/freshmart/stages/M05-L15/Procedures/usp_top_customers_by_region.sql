-- usp_top_customers_by_region: the biggest-spending loyalty customers in one region.
-- Example:  EXEC dbo.usp_top_customers_by_region @region = N'North', @top_n = 5;
-- The inner SELECT in brackets is a correlated subquery: it runs once per customer,
-- using that customer's customer_id from the outer query.
CREATE PROCEDURE dbo.usp_top_customers_by_region
    @region nvarchar(20),
    @top_n  int = 5
AS
BEGIN
    SET NOCOUNT ON;

    SELECT TOP (@top_n) spend.customer_id, spend.first_name, spend.total_spent
    FROM
    (
        SELECT
            c.customer_id,
            c.first_name,
            (
                SELECT SUM(dbo.fn_line_total(l.quantity, l.unit_price))
                FROM dbo.orders AS o
                JOIN dbo.order_lines AS l ON l.order_id = o.order_id
                JOIN dbo.stores AS s ON s.store_id = o.store_id
                WHERE o.customer_id = c.customer_id
                  AND s.region = @region
            ) AS total_spent
        FROM dbo.customers AS c
    ) AS spend
    WHERE spend.total_spent IS NOT NULL
    ORDER BY spend.total_spent DESC, spend.customer_id;
END;

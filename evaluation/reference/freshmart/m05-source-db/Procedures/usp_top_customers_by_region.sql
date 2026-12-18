-- usp_top_customers_by_region: the biggest-spending loyalty customers in one region.
-- Example:  EXEC dbo.usp_top_customers_by_region @region = N'North', @top_n = 5;
-- One JOIN and one GROUP BY: the database reads the orders and lines once and adds up
-- every customer in a single pass. (M15 rewrote the version that ran a subquery per customer.)
-- dbo.fn_line_total stays, so the money rule (quantity x price) lives in one place.
CREATE PROCEDURE dbo.usp_top_customers_by_region
    @region nvarchar(20),
    @top_n  int = 5
AS
BEGIN
    SET NOCOUNT ON;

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
END;

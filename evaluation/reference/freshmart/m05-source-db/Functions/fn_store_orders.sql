-- fn_store_orders: a table-valued function (returns rows). All orders of one store
-- with their basket total. Use it like a table:  SELECT * FROM dbo.fn_store_orders(26);
CREATE FUNCTION dbo.fn_store_orders (@store_id int)
RETURNS TABLE
AS
RETURN
(
    SELECT
        o.order_id,
        o.order_ts,
        o.payment_method,
        SUM(dbo.fn_line_total(l.quantity, l.unit_price)) AS order_total
    FROM dbo.orders AS o
    JOIN dbo.order_lines AS l ON l.order_id = o.order_id
    WHERE o.store_id = @store_id
    GROUP BY o.order_id, o.order_ts, o.payment_method
);

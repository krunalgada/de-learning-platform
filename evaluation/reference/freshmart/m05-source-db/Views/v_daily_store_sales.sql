-- v_daily_store_sales: a saved query. One row per store per day: how many orders and how much money.
-- The reporting layers later in the course read this instead of repeating the join.
CREATE VIEW dbo.v_daily_store_sales
AS
SELECT
    s.store_id,
    s.store_name,
    s.region,
    CAST(o.order_ts AS date)                         AS sales_date,
    COUNT(DISTINCT o.order_id)                       AS order_count,
    SUM(dbo.fn_line_total(l.quantity, l.unit_price)) AS revenue
FROM dbo.orders AS o
JOIN dbo.order_lines AS l ON l.order_id = o.order_id
JOIN dbo.stores AS s ON s.store_id = o.store_id
GROUP BY s.store_id, s.store_name, s.region, CAST(o.order_ts AS date);

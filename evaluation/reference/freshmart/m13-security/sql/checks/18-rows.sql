-- M13-L18 checks. Read only. Run as the test user. Counts change as you load more data,
-- so the lesson checks two facts, not a total: nothing outside North, and something in North.
SELECT
    COUNT(CASE WHEN s.region <> N'North' THEN 1 END) AS orders_outside_north,
    COUNT(CASE WHEN s.region = N'North' THEN 1 END) AS orders_in_north
FROM dbo.orders AS o
INNER JOIN dbo.stores AS s ON s.store_id = o.store_id;

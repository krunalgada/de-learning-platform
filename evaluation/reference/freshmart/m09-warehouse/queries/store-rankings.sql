-- October 2026 sales per store, then three kinds of rank inside each region.
-- RANK leaves a gap after a tie, DENSE_RANK does not, ROW_NUMBER never ties.
WITH store_month AS
(
    SELECT
        st.region,
        st.store_id,
        st.store_name,
        SUM(f.line_amount) AS sales_amount
    FROM fact.sales AS f
    INNER JOIN dim.store AS st ON st.store_key = f.store_key
    INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
    WHERE cal.year = 2026
      AND cal.month_number = 10
    GROUP BY st.region, st.store_id, st.store_name
)
SELECT
    region,
    store_id,
    store_name,
    sales_amount,
    RANK() OVER (PARTITION BY region ORDER BY sales_amount DESC) AS sales_rank,
    DENSE_RANK() OVER (PARTITION BY region ORDER BY sales_amount DESC) AS sales_dense_rank,
    ROW_NUMBER() OVER (PARTITION BY region ORDER BY sales_amount DESC) AS sales_row_number
FROM store_month
ORDER BY region, sales_rank, store_id;

-- The top store in each region: rank first, then keep rank 1.
WITH store_month AS
(
    SELECT
        st.region,
        st.store_id,
        st.store_name,
        SUM(f.line_amount) AS sales_amount
    FROM fact.sales AS f
    INNER JOIN dim.store AS st ON st.store_key = f.store_key
    INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
    WHERE cal.year = 2026
      AND cal.month_number = 10
    GROUP BY st.region, st.store_id, st.store_name
),
ranked AS
(
    SELECT
        region,
        store_id,
        store_name,
        sales_amount,
        RANK() OVER (PARTITION BY region ORDER BY sales_amount DESC) AS sales_rank
    FROM store_month
)
SELECT region, store_id, store_name, sales_amount
FROM ranked
WHERE sales_rank = 1
ORDER BY region;

-- Store 7: sales per day from 2026-10-01 to 2026-10-15, with a running total.
WITH store_day AS
(
    SELECT
        cal.calendar_date,
        SUM(f.line_amount) AS sales_amount
    FROM fact.sales AS f
    INNER JOIN dim.store AS st ON st.store_key = f.store_key
    INNER JOIN dim.calendar AS cal ON cal.date_key = f.date_key
    WHERE st.store_id = 7
      AND cal.calendar_date BETWEEN '2026-10-01' AND '2026-10-15'
    GROUP BY cal.calendar_date
)
SELECT
    calendar_date,
    sales_amount,
    SUM(sales_amount) OVER (ORDER BY calendar_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS running_total
FROM store_day
ORDER BY calendar_date;

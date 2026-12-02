-- One row per day of 2026 (365 rows). Safe to run twice: it only adds days that are missing.
-- digits has 0 to 9; three digits side by side make 0 to 999, and we keep 0 to 364.
WITH digits AS
(
    SELECT n FROM (VALUES (0), (1), (2), (3), (4), (5), (6), (7), (8), (9)) AS v (n)
),
day_list AS
(
    SELECT DATEADD(day, h.n * 100 + t.n * 10 + u.n, CAST('2026-01-01' AS date)) AS d
    FROM digits AS h
    CROSS JOIN digits AS t
    CROSS JOIN digits AS u
    WHERE h.n * 100 + t.n * 10 + u.n < 365
)
INSERT INTO dim.calendar (date_key, calendar_date, year, month_number, month_name, day_name, is_weekend)
SELECT
    YEAR(d) * 10000 + MONTH(d) * 100 + DAY(d),
    d,
    YEAR(d),
    MONTH(d),
    CAST(DATENAME(month, d) AS varchar(10)),
    CAST(DATENAME(weekday, d) AS varchar(10)),
    CASE WHEN DATENAME(weekday, d) IN ('Saturday', 'Sunday') THEN 1 ELSE 0 END
FROM day_list
WHERE NOT EXISTS (SELECT 1 FROM dim.calendar AS c WHERE c.calendar_date = day_list.d);

SELECT COUNT(*) AS calendar_rows FROM dim.calendar;

-- 03-plan.sql: run FreshMart's slowest report and count the work it does.
-- Before you run it, turn on the actual execution plan (the plan button in the query editor toolbar).
-- STATISTICS IO adds a line per table to the Messages tab: how many data pages the query read.
-- A page read from memory is a "logical read". The lower the number, the less work.
SET STATISTICS IO, TIME ON;

EXEC dbo.usp_top_customers_by_region @region = N'North', @top_n = 5;

SET STATISTICS IO, TIME OFF;

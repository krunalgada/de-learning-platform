-- 03-plan.sql: run SwiftShip's slowest report and count the work it does.
-- Before you run it, turn on the actual execution plan (the plan button in the query editor toolbar).
-- STATISTICS IO adds a line per table to the Messages tab: how many data pages the query read.
-- A page read from memory is a "logical read". The lower the number, the less work.
SET STATISTICS IO, TIME ON;

EXEC dbo.usp_late_shipments_by_depot @depot_id = 9;

SET STATISTICS IO, TIME OFF;

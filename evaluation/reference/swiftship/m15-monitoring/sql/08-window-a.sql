-- 08-window-a.sql: WINDOW A. Run one numbered part at a time (select its lines, then Run).
-- Every change here is undone in part 3. This is the only file in M15 that changes a value: by 1, and only until part 3.

-- Part 1: start a transaction and raise the distance of route 1 by 1 km. Leave the transaction OPEN.
BEGIN TRAN;
UPDATE dbo.routes SET distance_km = distance_km + 1 WHERE route_id = 1;
SELECT route_id, distance_km AS distance_inside_window_a FROM dbo.routes WHERE route_id = 1;

-- Part 2: go to Window B and run its parts 1 and 2. Come back here when Window B is waiting.

-- Part 3: undo the change. Then check that nothing is left open.
IF @@TRANCOUNT > 0 ROLLBACK TRAN;
SELECT @@TRANCOUNT AS open_transactions_in_window_a; -- must be 0

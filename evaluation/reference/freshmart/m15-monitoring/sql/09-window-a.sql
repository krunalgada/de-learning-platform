-- 09-window-a.sql: WINDOW A, the blocker. Run one numbered part at a time.
-- The update changes nothing (a column set to itself), but it still takes a lock on the row.

-- Part 1: start a transaction, touch product 1 and leave the transaction OPEN.
BEGIN TRAN;
UPDATE dbo.products SET unit_price = unit_price WHERE product_id = 1;
SELECT @@SPID AS window_a_session_id;

-- Part 2: go to Window B and run its part 1. It will wait. Open a third window and run 09-find-blocking.sql.

-- Part 3: end the block. This is how you end it; there is no KILL in this course.
IF @@TRANCOUNT > 0 ROLLBACK TRAN;
SELECT @@TRANCOUNT AS open_transactions_in_window_a; -- must be 0

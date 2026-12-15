-- 08-window-b-snapshot.sql: WINDOW B again, with SNAPSHOT isolation (the whole transaction reads one frozen picture).
-- The order is: Window B part 1, then Window A part 1, then Window B parts 2 and 3, then Window A part 3.

-- Part 1: start a snapshot transaction and take the picture by reading the row.
SET TRANSACTION ISOLATION LEVEL SNAPSHOT;
BEGIN TRAN;
SELECT product_id, unit_price AS price_in_my_picture FROM dbo.products WHERE product_id = 1;

-- Now go to Window A and run its part 1 (the +0.01 change, still open). Come back here.

-- Part 2: read again. The picture has not changed, and nothing waits.
SELECT product_id, unit_price AS price_in_my_picture_again FROM dbo.products WHERE product_id = 1;

-- Part 3: end this transaction, then go to Window A and run its part 3. Check nothing is left open.
IF @@TRANCOUNT > 0 ROLLBACK TRAN;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
SELECT @@TRANCOUNT AS open_transactions_in_window_b; -- must be 0

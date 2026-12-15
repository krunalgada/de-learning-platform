-- 09-window-b.sql: WINDOW B, the one that waits. Run one numbered part at a time.

-- Part 1: try to change the same row. It waits for Window A.
-- LOCK_TIMEOUT 120000 means "give up after 2 minutes" (error 1222), so the wait can never last for ever.
SET LOCK_TIMEOUT 120000;
BEGIN TRAN;
UPDATE dbo.products SET unit_price = unit_price WHERE product_id = 1;

-- Part 2: after Window A has run its part 3, this update finishes by itself. Then end this transaction too.
IF @@TRANCOUNT > 0 ROLLBACK TRAN;
SET LOCK_TIMEOUT -1;
SELECT @@TRANCOUNT AS open_transactions_in_window_b; -- must be 0

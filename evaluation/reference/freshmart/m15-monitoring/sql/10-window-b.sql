-- 10-window-b.sql: WINDOW B. Run one numbered part at a time, in the order the lesson says.

-- Part 1 (after Window A part 1): touch product 2 and leave the transaction OPEN.
-- LOCK_TIMEOUT 120000 means "give up waiting after 2 minutes" (error 1222), so a wait can never last for ever.
SET LOCK_TIMEOUT 120000;
BEGIN TRAN;
UPDATE dbo.products SET unit_price = unit_price WHERE product_id = 2;

-- Part 2 (after Window A part 2): touch product 1. Now each window waits for the other.
UPDATE dbo.products SET unit_price = unit_price WHERE product_id = 1;

-- Part 3: end the transaction. After a deadlock the victim has none left, so the check is safe either way.
IF @@TRANCOUNT > 0 ROLLBACK TRAN;
SET LOCK_TIMEOUT -1;
SELECT @@TRANCOUNT AS open_transactions_in_window_b; -- must be 0

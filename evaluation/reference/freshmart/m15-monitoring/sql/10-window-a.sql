-- 10-window-a.sql: WINDOW A. Run one numbered part at a time, in the order the lesson says.
-- Both windows touch the same two products, in opposite order. Every update changes nothing.

-- Part 1: touch product 1 and leave the transaction OPEN.
-- LOCK_TIMEOUT 120000 means "give up waiting after 2 minutes" (error 1222), so a wait can never last for ever.
SET LOCK_TIMEOUT 120000;
BEGIN TRAN;
UPDATE dbo.products SET unit_price = unit_price WHERE product_id = 1;

-- Part 2 (only after Window B part 1): touch product 2. It waits for Window B, and Window B soon waits for you: a deadlock.
UPDATE dbo.products SET unit_price = unit_price WHERE product_id = 2;

-- Part 3: one window is told "error 1205" and is rolled back by the database. Window B has the same part 3. It is safe either way.
IF @@TRANCOUNT > 0 ROLLBACK TRAN;
SET LOCK_TIMEOUT -1;
SELECT @@TRANCOUNT AS open_transactions_in_window_a; -- must be 0

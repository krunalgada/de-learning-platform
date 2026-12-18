-- 08-window-b.sql: WINDOW B. Run one numbered part at a time.
-- Run these after Window A part 1, with Window A's transaction still open.

-- Part 1: a normal read. With RCSI it does not wait: it shows the OLD price, from the last committed version.
SELECT product_id, unit_price AS price_seen_by_window_b FROM dbo.products WHERE product_id = 1;

-- Part 2: ask for the old waiting behaviour. This read waits for Window A, because Window A's open transaction holds a lock that covers this changed row.
-- LOCK_TIMEOUT 60000 means "give up after 60 seconds" (error 1222), so it can never wait for ever.
-- While it waits, go to Window A and run part 3. Then this read finishes and shows the old price again.
SET LOCK_TIMEOUT 60000;
SELECT product_id, unit_price AS price_after_window_a_rolled_back FROM dbo.products WITH (READCOMMITTEDLOCK) WHERE product_id = 1;
SET LOCK_TIMEOUT -1;

-- Part 3: check that nothing is left open.
IF @@TRANCOUNT > 0 ROLLBACK TRAN;
SELECT @@TRANCOUNT AS open_transactions_in_window_b; -- must be 0

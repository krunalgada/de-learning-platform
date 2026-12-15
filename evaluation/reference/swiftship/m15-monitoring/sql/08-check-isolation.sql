-- 08-check-isolation.sql: which isolation settings does your database have? Read only.
-- is_read_committed_snapshot_on = 1 means RCSI is on: a plain read never waits for a writer.
SELECT
    name,
    is_read_committed_snapshot_on,
    snapshot_isolation_state_desc,
    DATABASEPROPERTYEX(DB_NAME(), 'IsOptimizedLockingOn') AS optimized_locking_on
FROM sys.databases
WHERE name = DB_NAME();

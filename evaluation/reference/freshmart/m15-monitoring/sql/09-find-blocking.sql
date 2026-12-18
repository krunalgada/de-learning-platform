-- 09-find-blocking.sql: WINDOW C (a third query window). Read only. Run it while Window B is waiting.

-- 1. Who is waiting, for whom, and for what?
SELECT
    r.session_id AS waiting_session,
    r.blocking_session_id AS blocked_by_session,
    r.wait_type,
    r.wait_time AS waited_ms,
    r.wait_resource
FROM sys.dm_exec_requests AS r
WHERE r.blocking_session_id <> 0;

-- 2. What did each blocker last run? (It is idle now: it ran a statement and is waiting for you.)
SELECT
    s.session_id,
    s.status,
    s.open_transaction_count,
    ib.event_info AS last_statement
FROM sys.dm_exec_sessions AS s
CROSS APPLY sys.dm_exec_input_buffer(s.session_id, NULL) AS ib
WHERE s.session_id IN (SELECT blocking_session_id FROM sys.dm_exec_requests WHERE blocking_session_id <> 0);

-- 3. The locks involved: the blocker holds one, the waiter asks for one.
SELECT
    l.request_session_id,
    l.resource_type,
    l.request_mode,
    l.request_status
FROM sys.dm_tran_locks AS l
WHERE l.resource_database_id = DB_ID()
  AND l.resource_type <> 'DATABASE'
  AND l.request_session_id IN (
        SELECT session_id FROM sys.dm_exec_requests WHERE blocking_session_id <> 0
        UNION
        SELECT blocking_session_id FROM sys.dm_exec_requests WHERE blocking_session_id <> 0)
ORDER BY l.request_session_id, l.request_status;

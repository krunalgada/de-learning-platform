-- 26-live-activity.sql: who is connected to the warehouse and what is running right now. Read only.
SELECT
    c.session_id,
    s.login_name,
    s.status AS session_status,
    c.connect_time,
    r.status AS request_status,
    r.command,
    r.start_time,
    r.total_elapsed_time AS elapsed_ms
FROM sys.dm_exec_connections AS c
INNER JOIN sys.dm_exec_sessions AS s ON s.session_id = c.session_id
LEFT JOIN sys.dm_exec_requests AS r ON r.session_id = c.session_id
ORDER BY c.connect_time DESC;

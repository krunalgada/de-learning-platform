-- 10-deadlock-session.sql: an Extended Events session called deadlocks. It records the report of every deadlock
-- in a small block of memory (a ring buffer). It starts only when you start it, and 10-drop-session.sql removes it.
-- Safe to run twice: each part checks first.
IF NOT EXISTS (SELECT 1 FROM sys.database_event_sessions WHERE name = N'deadlocks')
    CREATE EVENT SESSION deadlocks ON DATABASE
    ADD EVENT sqlserver.database_xml_deadlock_report
    ADD TARGET package0.ring_buffer (SET max_memory = 4096)
    WITH (STARTUP_STATE = OFF);

IF NOT EXISTS (SELECT 1 FROM sys.dm_xe_database_sessions WHERE name = N'deadlocks')
    ALTER EVENT SESSION deadlocks ON DATABASE STATE = START;

SELECT name AS running_session FROM sys.dm_xe_database_sessions WHERE name = N'deadlocks';

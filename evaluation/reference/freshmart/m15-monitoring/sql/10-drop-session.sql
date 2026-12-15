-- 10-drop-session.sql: stop and remove the deadlocks session. Safe to run twice.
IF EXISTS (SELECT 1 FROM sys.dm_xe_database_sessions WHERE name = N'deadlocks')
    ALTER EVENT SESSION deadlocks ON DATABASE STATE = STOP;

IF EXISTS (SELECT 1 FROM sys.database_event_sessions WHERE name = N'deadlocks')
    DROP EVENT SESSION deadlocks ON DATABASE;

SELECT COUNT(*) AS sessions_left FROM sys.database_event_sessions WHERE name = N'deadlocks'; -- must be 0

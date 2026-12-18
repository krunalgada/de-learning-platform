-- 10-read-deadlocks.sql: read the deadlock report the session kept. Read only.

-- 1. The whole report, as XML you can click open in the results grid.
SELECT
    CAST(t.target_data AS xml) AS ring_buffer
FROM sys.dm_xe_database_session_targets AS t
JOIN sys.dm_xe_database_sessions AS s ON s.address = t.event_session_address
WHERE s.name = N'deadlocks' AND t.target_name = N'ring_buffer';

-- 2. One row per statement in each deadlock: who was the victim (the one that got error 1205) and who survived.
WITH ring AS
(
    SELECT CAST(t.target_data AS xml) AS data
    FROM sys.dm_xe_database_session_targets AS t
    JOIN sys.dm_xe_database_sessions AS s ON s.address = t.event_session_address
    WHERE s.name = N'deadlocks' AND t.target_name = N'ring_buffer'
)
SELECT
    e.x.value('@timestamp', 'datetime2') AS deadlock_time,
    p.x.value('@spid', 'int') AS session_id,
    CASE WHEN p.x.value('@id', 'nvarchar(100)')
              = e.x.value('(data[@name="xml_report"]/value/deadlock/victim-list/victimProcess/@id)[1]', 'nvarchar(100)')
         THEN 'victim' ELSE 'survivor' END AS process_role,
    p.x.value('(inputbuf)[1]', 'nvarchar(400)') AS statement_text
FROM ring
CROSS APPLY data.nodes('RingBufferTarget/event[@name="database_xml_deadlock_report"]') AS e(x)
CROSS APPLY e.x.nodes('data[@name="xml_report"]/value/deadlock/process-list/process') AS p(x)
ORDER BY deadlock_time DESC, process_role;

-- 3. The two things they fought over.
WITH ring AS
(
    SELECT CAST(t.target_data AS xml) AS data
    FROM sys.dm_xe_database_session_targets AS t
    JOIN sys.dm_xe_database_sessions AS s ON s.address = t.event_session_address
    WHERE s.name = N'deadlocks' AND t.target_name = N'ring_buffer'
)
SELECT
    e.x.value('@timestamp', 'datetime2') AS deadlock_time,
    r.x.value('local-name(.)', 'nvarchar(50)') AS resource_kind,
    -- With optimized locking the lock is an xactlock, and the table name sits one level down, under it.
    COALESCE(r.x.value('@objectname', 'nvarchar(200)'),
             r.x.value('(UnderlyingResource/*/@objectname)[1]', 'nvarchar(200)')) AS object_name,
    r.x.value('@mode', 'nvarchar(10)') AS lock_mode
FROM ring
CROSS APPLY data.nodes('RingBufferTarget/event[@name="database_xml_deadlock_report"]') AS e(x)
CROSS APPLY e.x.nodes('data[@name="xml_report"]/value/deadlock/resource-list/*') AS r(x)
ORDER BY deadlock_time DESC;

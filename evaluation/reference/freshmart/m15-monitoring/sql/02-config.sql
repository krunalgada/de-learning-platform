-- 02-config.sql: read the size of your database and how busy it was. It only reads; it changes nothing.
-- Run each SELECT on its own (select the lines, then Run).

-- 1. Which service tier and compute size is this database on?
SELECT
    DB_NAME() AS database_name,
    DATABASEPROPERTYEX(DB_NAME(), 'Edition') AS edition,
    DATABASEPROPERTYEX(DB_NAME(), 'ServiceObjective') AS service_objective;

-- 2. The limits that size gives it (CPU, memory, workers, log speed, maximum size).
SELECT * FROM sys.dm_user_db_resource_governance;

-- 3. Database settings, such as MAXDOP (how many CPU cores one query may use).
SELECT name, value, value_for_secondary
FROM sys.database_scoped_configurations
ORDER BY name;

-- 4. How much of the limits the last hour used. Each row of the source covers 15 seconds.
SELECT
    COUNT(*) AS samples,
    AVG(avg_cpu_percent) AS avg_cpu_percent,
    MAX(avg_cpu_percent) AS max_cpu_percent,
    AVG(avg_data_io_percent) AS avg_data_io_percent,
    AVG(avg_log_write_percent) AS avg_log_write_percent,
    MAX(max_worker_percent) AS max_worker_percent
FROM sys.dm_db_resource_stats
WHERE end_time > DATEADD(HOUR, -1, GETUTCDATE());

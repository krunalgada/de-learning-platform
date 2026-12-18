-- 05-query-store.sql: Query Store keeps the history of every query and plan. This file only reads it.

-- 1. Is it on, and how full is it?
SELECT actual_state_desc, desired_state_desc, readonly_reason, query_capture_mode_desc,
       current_storage_size_mb, max_storage_size_mb
FROM sys.database_query_store_options;

-- 2. The runs of FreshMart's report procedure: one row per plan per time interval.
SELECT
    q.query_id,
    p.plan_id,
    LEFT(t.query_sql_text, 60) AS query_start,
    rs.count_executions,
    rs.avg_duration,
    rs.avg_logical_io_reads,
    rs.last_execution_time
FROM sys.query_store_query AS q
JOIN sys.query_store_query_text AS t ON t.query_text_id = q.query_text_id
JOIN sys.query_store_plan AS p ON p.query_id = q.query_id
JOIN sys.query_store_runtime_stats AS rs ON rs.plan_id = p.plan_id
WHERE q.object_id = OBJECT_ID(N'dbo.usp_top_customers_by_region')
ORDER BY rs.last_execution_time DESC;
